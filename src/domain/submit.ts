// submit_plugin の処理。検証を通ったリポジトリを検査待ちで登録し、検査は Cron で進める。
import { Budget } from '../budget';
import type { Env } from '../env';
import {
  type GitHubAsset,
  GitHubClient,
  GitHubError,
  type GitHubRelease,
  type GitHubRepo,
  TARBALL_COST,
} from '../github';
import { scanDocsForCheck } from '../review/check-docs';
import { CRITERIA_BY_ID, referenceOf } from '../review/criteria';
import type { Finding } from '../review/llm';
import { type ReviewSummary, reviewView } from './author';
import { resetAttestationStatement, resetScanStatements } from './cron';
import { CONFIG_FIX, NOTICE_TEXT, type StoredDeclarations } from './declarations';
import { judgeLicense, LICENSE_FIX, licenseAtCommit } from './license';
import {
  type Category,
  cmakeReferencesLibobs,
  hasNativeSource,
  inferCategory,
  inferOs,
  isDebugAsset,
  OS_VALUES,
  summarizeReadme,
} from './metadata';
import {
  collectReviewFiles,
  MAX_CONFIG_BYTES,
  parseConfig,
  quotaRetryAt,
  REVIEW_FILES_COST,
  type ReviewOutcome,
  reviewRepository,
} from './release-checks';
import { releaseNotesStatement } from './release-notes';
import type { LicenseState } from './status';

// 作者向けの最重要の文 (ADR 0018、依頼者 2026-11-19)。作者が登録するかを決める前提のため、submit_plugin の説明と確认のモードの結果の先頭に置く。音のプラグイン倉庫くんと同じ文にそろえる。
export const AUTHOR_IMPORTANT =
  'When your plugin is listed on this platform, anyone can download its files from GitHub for free, and anyone can use and redistribute its code commercially under the conditions of its license. Income from sales is limited to selling or support outside this platform on that basis. If you want to earn only by selling the files, or to restrict commercial use, your plugin is not eligible for listing. If bundled assets restrict commercial use, declare restrictedAssets in .soko-kun/config.json. If your plugin has paid features or needs paid services the user subscribes to separately, declare paidFeatures and paidServices in .soko-kun/config.json. Missing declarations are shown as unknown. A free download does not establish free use or unrestricted rights to bundled assets.';

export const SUBMITS_PER_DAY = 10;

// submit_plugin が返す理由のコード。作者向けの案内 (/submit) の 7 言語の一覧にすべて載せる (test/web.test.ts)。
export const SUBMIT_ERROR_CODES = [
  'invalid_url',
  'rate_limited',
  'not_found',
  'not_admin',
  'private_repository',
  'archived_repository',
  'not_obs_plugin',
  'no_release',
  'no_verifiable_asset',
  'unsupported_tag',
  'no_license',
  'license_unrecognized',
  'license_not_open',
  'not_immutable',
  'installer_not_allowed',
  'no_attestation',
  'duplicate',
  'name_reserved',
  'github_unavailable',
] as const;

export type SubmitErrorCode = (typeof SUBMIT_ERROR_CODES)[number];

export type SubmitResult =
  | { ok: true; pluginId: string; status: 'pending'; detailUrl: string; assetsToScan: number; note: string }
  | { ok: false; code: SubmitErrorCode; message: string; fix: string; resumesAt?: string };

export interface Submitter {
  githubUserId: number;
  githubToken: string;
}

const REPO_URL = /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]{1,100})\/?$/;
const TAG = /^[A-Za-z0-9._-]{1,100}$/;

export function parseRepositoryUrl(input: string): { owner: string; repo: string } | null {
  const match = REPO_URL.exec(input.trim());
  if (!match) return null;
  const owner = match[1] as string;
  const repo = (match[2] as string).replace(/\.git$/, '');
  if (repo === '.' || repo === '..' || repo.length === 0) return null;
  return { owner, repo };
}

const fail = (code: SubmitErrorCode, message: string, fix: string): SubmitResult => ({ ok: false, code, message, fix });

function now(): string {
  return new Date().toISOString();
}

async function logAttempt(env: Env, userId: number, outcome: string): Promise<void> {
  await env.DB.prepare('INSERT INTO submit_log (github_user_id, created_at, outcome) VALUES (?, ?, ?)')
    .bind(userId, now(), outcome)
    .run();
}

// category は作者が選んだカテゴリ。選ばなかった場合は、リポジトリ名と概要から推定する。
export async function submitPlugin(
  env: Env,
  submitter: Submitter,
  repositoryUrl: string,
  category?: Category,
): Promise<SubmitResult> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const count = await env.DB.prepare('SELECT count(*) AS n FROM submit_log WHERE github_user_id = ? AND created_at > ?')
    .bind(submitter.githubUserId, since)
    .first<{ n: number }>();
  if ((count?.n ?? 0) >= SUBMITS_PER_DAY) {
    return fail(
      'rate_limited',
      `You can submit up to ${SUBMITS_PER_DAY} repositories per 24 hours.`,
      'Wait and try again later.',
    );
  }

  const result = await validateAndStore(env, submitter, repositoryUrl, category);
  await logAttempt(env, submitter.githubUserId, result.ok ? 'accepted' : result.code);
  return result;
}

export type ConditionCode =
  | 'not_admin'
  | 'private_repository'
  | 'archived_repository'
  | 'not_obs_plugin'
  | 'no_release'
  | 'no_verifiable_asset'
  | 'unsupported_tag'
  | 'no_license'
  | 'license_unrecognized'
  | 'license_not_open'
  | 'not_immutable'
  | 'installer_not_allowed'
  | 'no_attestation';

export interface Condition {
  code: ConditionCode;
  result: 'passed' | 'failed' | 'unchecked';
  message?: string;
  fix?: string;
}

interface Evaluated {
  conditions: Condition[];
  repo: GitHubRepo;
  release: GitHubRelease | null;
  assets: GitHubAsset[];
  etag: string | null;
  // タグのコミットと、その時点のライセンスの判定。リリースがあり、タグの形を満たしたときだけ値を持つ。
  commitSha?: string;
  license?: { state: Exclude<LicenseState, 'pending'>; spdx: string | null };
}

// 1 回の登録で証明の有無を確かめる配布物の上限。外部呼び出しの予算に収めるため。
export const MAX_SUBMIT_ASSETS = 30;
const INSTALLER = /\.(exe|msi)$/i;

const MESSAGES: Record<ConditionCode, { message: string; fix: string }> = {
  not_admin: {
    message: 'You do not have admin permission on this repository.',
    fix: 'Ask an administrator of the repository to submit it.',
  },
  private_repository: { message: 'The repository is private.', fix: 'Make the repository public, then submit again.' },
  archived_repository: { message: 'The repository is archived.', fix: 'Unarchive the repository, then submit again.' },
  no_license: {
    message: 'GitHub finds no license file at the commit of the latest release tag.',
    fix: LICENSE_FIX,
  },
  license_unrecognized: {
    message: 'GitHub cannot identify the license file at the commit of the latest release tag.',
    fix: 'Keep only the standard license text in LICENSE. Move copyright notes, third-party notices, and asset licenses to NOTICE or the README. Then publish a new release.',
  },
  license_not_open: {
    message:
      'The license is not approved by the OSI and not certified as free by the FSF. This platform lists only plugins under such licenses.',
    fix: LICENSE_FIX,
  },
  not_obs_plugin: {
    message: 'The repository does not look like an OBS Studio plugin.',
    fix: 'The root CMakeLists.txt must reference libobs (for example find_package(libobs)), and the repository must contain C or C++ sources.',
  },
  no_release: {
    message:
      'No published GitHub Latest release was found. Check the target tag and its draft, prerelease and Latest status.',
    fix: 'Check GitHub Latest first. For a first release, attach all files to the draft before publishing.',
  },
  no_verifiable_asset: {
    message: `The latest release has no files with a SHA-256 digest from GitHub, or more than ${MAX_SUBMIT_ASSETS} files.`,
    fix: `Attach the plugin files (up to ${MAX_SUBMIT_ASSETS}) to the release. GitHub records a digest for uploaded files.`,
  },
  unsupported_tag: {
    message: 'The release tag contains unsupported characters.',
    fix: 'Use a tag made of letters, digits, dot, hyphen, and underscore.',
  },
  not_immutable: {
    message: 'The latest release is not immutable.',
    fix: `${criterionFix('immutable-release')} See ${referenceOf('immutable-release')}`,
  },
  installer_not_allowed: {
    message: 'The latest release includes an exe or msi installer.',
    fix: `${criterionFix('distribution-format')} See ${referenceOf('distribution-format')}`,
  },
  no_attestation: {
    message: 'Some release files have no build provenance attestation.',
    fix: `${criterionFix('attestation')} See ${referenceOf('attestation')}`,
  },
};

function criterionFix(id: string): string {
  return CRITERIA_BY_ID.get(id)?.fix ?? '';
}

// ライセンスの判定の結果を条件にする。合格は no_license の passed として返す。
function licenseCondition(state: Exclude<LicenseState, 'pending'>): Condition {
  return state === 'passed' ? { code: 'no_license', result: 'passed' } : condition(state, false);
}

// 確認のモードでリリースが無いときは、既定のブランチのライセンスで判定し、そのことを明記する。
function licenseBeforeRelease(spdx: string | null): Condition {
  const result = licenseCondition(judgeLicense(spdx));
  const note =
    'No published GitHub Latest release was available, so the license on the default branch was checked. The license at the release tag is checked after you publish.';
  return { ...result, message: result.message ? `${result.message} ${note}` : note };
}

function condition(code: ConditionCode, passed: boolean): Condition {
  return passed ? { code, result: 'passed' } : { code, result: 'failed', ...MESSAGES[code] };
}

// リリースが無いと判定できない条件。確認のモードで、リリースの前に直し方を示す。
const RELEASE_CONDITIONS: ConditionCode[] = [
  'not_immutable',
  'no_verifiable_asset',
  'unsupported_tag',
  'installer_not_allowed',
  'no_attestation',
];

// リリースの前の確認で、未判定の条件に付ける説明。不変のリリースは公開の後に直せないため、公開の前の確かめ方を書く。
// リポジトリの設定を読む API は管理者の読み取りの権限を求め、本サービスのサインインはスコープを求めないため使わない。
function beforeRelease(code: ConditionCode): Condition {
  if (code === 'not_immutable') {
    return {
      code,
      result: 'unchecked',
      message:
        'No published GitHub Latest release was available. A listed release must be an immutable release, which cannot be changed after it is published.',
      fix: 'Before you publish, turn on immutable releases in the repository settings. You can confirm it with: gh api repos/<owner>/<repository>/immutable-releases (it should show "enabled": true). Attach all files to a draft release first, then publish it, because files cannot be added after publishing.',
    };
  }
  return {
    code,
    result: 'unchecked',
    message: 'No published GitHub Latest release was available, so this condition was not checked.',
    fix: MESSAGES[code].fix,
  };
}

// 掲載の条件を順に判定する。リポジトリを取得できない、または管理者でないときは、そこで止める。
// stopOnFailure のときは、最初に満たさなかった条件で止める (登録)。そうでなければ、判定できる条件をすべて判定する (確認のモード)。
async function evaluateConditions(
  asUser: GitHubClient,
  asApp: GitHubClient,
  parsed: { owner: string; repo: string },
  stopOnFailure: boolean,
): Promise<Evaluated> {
  const conditions: Condition[] = [];
  const done = () => stopOnFailure && conditions.some((item) => item.result === 'failed');
  // 管理権限は利用者のトークンで確かめる。permissions は認証した利用者から見た権限を表す。
  const repo = await asUser.getRepo(parsed.owner, parsed.repo);
  const evaluated: Evaluated = { conditions, repo, release: null, assets: [], etag: null };
  conditions.push(condition('not_admin', repo.permissions?.admin === true));
  if (done() || repo.permissions?.admin !== true) return evaluated;
  conditions.push(condition('private_repository', !repo.private));
  if (done()) return evaluated;
  conditions.push(condition('archived_repository', !repo.archived));
  if (done()) return evaluated;

  const owner = repo.owner.login;
  const name = repo.name;
  const languages = await asApp.getLanguages(owner, name);
  const cmake = await asApp.getRootFile(owner, name, 'CMakeLists.txt');
  conditions.push(
    condition('not_obs_plugin', hasNativeSource(languages) && cmake !== null && cmakeReferencesLibobs(cmake)),
  );
  if (done()) return evaluated;

  const latest = await asApp.getLatestRelease(owner, name);
  const release = latest?.release ?? null;
  const published = release !== null && !release.draft && Boolean(release.published_at);
  conditions.push(condition('no_release', published));
  if (!published || !release) {
    // 確認のモードでは、リリースを要る残りの条件を未判定として直し方とともに返す。
    // 不変のリリースは公開の後に直せないため、作者が公開の前に条件を知れるようにする。
    if (!stopOnFailure) {
      conditions.push(licenseBeforeRelease(repo.license?.spdx_id ?? null));
      conditions.push(...RELEASE_CONDITIONS.map(beforeRelease));
    }
    return evaluated;
  }
  evaluated.release = release;
  evaluated.etag = latest?.etag ?? null;
  const assets = release.assets.filter((asset) => asset.digest?.startsWith('sha256:'));
  evaluated.assets = assets;
  conditions.push(condition('no_verifiable_asset', assets.length > 0 && assets.length <= MAX_SUBMIT_ASSETS));
  if (done()) return evaluated;
  conditions.push(condition('unsupported_tag', TAG.test(release.tag_name)));
  if (done()) return evaluated;
  // ライセンスは、版の検査と同じく、タグのコミットの時点で判定する (ADR 0018)。
  evaluated.commitSha = await asApp.getCommitSha(owner, name, release.tag_name);
  const license = await licenseAtCommit(asApp, owner, name, evaluated.commitSha);
  evaluated.license = license;
  conditions.push(licenseCondition(license.state));
  if (done()) return evaluated;
  conditions.push(condition('not_immutable', release.immutable === true));
  if (done()) return evaluated;
  conditions.push(condition('installer_not_allowed', !release.assets.some((asset) => INSTALLER.test(asset.name))));
  if (done()) return evaluated;
  if (assets.length === 0 || assets.length > MAX_SUBMIT_ASSETS) {
    conditions.push({ code: 'no_attestation', result: 'unchecked' });
    return evaluated;
  }
  let attested = true;
  for (const asset of assets) {
    if (!(await asApp.hasAttestation(owner, name, asset.digest as string))) {
      attested = false;
      break;
    }
  }
  conditions.push(condition('no_attestation', attested));
  return evaluated;
}

function githubFailure(error: unknown): SubmitResult {
  if (error instanceof GitHubError) {
    if (error.kind === 'not_found') {
      return fail(
        'not_found',
        'The repository was not found on GitHub.',
        'Check the URL and that the repository is public.',
      );
    }
    return fail('github_unavailable', 'GitHub is not available right now.', 'Try again in a few minutes.');
  }
  throw error;
}

function clients(env: Env, submitter: Submitter, budget: Budget) {
  return {
    asUser: new GitHubClient(budget, { kind: 'user', token: submitter.githubToken }),
    asApp: new GitHubClient(budget, {
      kind: 'app',
      clientId: env.GITHUB_CLIENT_ID,
      clientSecret: env.GITHUB_CLIENT_SECRET,
    }),
  };
}

const INVALID_URL = (): SubmitResult =>
  fail(
    'invalid_url',
    'The repository URL is not a GitHub repository URL.',
    'Use the form https://github.com/<owner>/<repository>.',
  );

async function validateAndStore(
  env: Env,
  submitter: Submitter,
  repositoryUrl: string,
  category?: Category,
): Promise<SubmitResult> {
  const parsed = parseRepositoryUrl(repositoryUrl);
  if (!parsed) return INVALID_URL();
  const budget = new Budget();
  const { asUser, asApp } = clients(env, submitter, budget);
  try {
    const evaluated = await evaluateConditions(asUser, asApp, parsed, true);
    const failed = evaluated.conditions.find((item) => item.result === 'failed');
    if (failed) return fail(failed.code, failed.message ?? '', failed.fix ?? '');
    const { repo, release, assets } = evaluated;
    if (!release) return fail('no_release', MESSAGES.no_release.message, MESSAGES.no_release.fix);

    const duplicate = await env.DB.prepare('SELECT id FROM plugins WHERE github_repo_id = ?')
      .bind(repo.id)
      .first<{ id: string }>();
    if (duplicate) {
      return fail('duplicate', 'The repository is already registered.', `See the existing entry: ${duplicate.id}`);
    }
    // 名前を変えたプラグインの旧い名前を、別のリポジトリに使わせない。旧い URL の行き先を変えないため (ADR 0015)。
    const slug = `${repo.owner.login}/${repo.name}`.toLowerCase();
    const reserved = await env.DB.prepare(
      'SELECT 1 FROM plugins WHERE id = ? UNION ALL SELECT 1 FROM plugin_aliases WHERE alias = ? LIMIT 1',
    )
      .bind(slug, slug)
      .first();
    if (reserved) {
      return fail(
        'name_reserved',
        'Another listed plugin used this repository name before it was renamed, so this name cannot be registered.',
        'Rename the repository to a name that no listed plugin has used, then submit it again.',
      );
    }

    const owner = repo.owner.login;
    const name = repo.name;
    const commitSha = evaluated.commitSha ?? (await asApp.getCommitSha(owner, name, release.tag_name));
    const license = evaluated.license?.spdx ?? (repo.license?.spdx_id as string);
    const summary = repo.description?.trim() || summarizeReadme((await asApp.getReadme(owner, name)) ?? '');

    const pluginId = `${owner}/${name}`.toLowerCase();
    const timestamp = now();
    const statements: D1PreparedStatement[] = [
      env.DB.prepare(
        `INSERT INTO plugins (id, github_repo_id, owner, repo, summary, license_spdx, category, submitter_github_id,
           releases_etag, created_at, updated_at, last_synced_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        pluginId,
        repo.id,
        owner,
        name,
        summary,
        license,
        category ?? inferCategory(name, summary),
        submitter.githubUserId,
        evaluated.etag,
        timestamp,
        timestamp,
        timestamp,
      ),
      env.DB.prepare(
        'INSERT INTO releases (github_release_id, plugin_id, tag, name, commit_sha, published_at, html_url) VALUES (?, ?, ?, ?, ?, ?, ?)',
      ).bind(release.id, pluginId, release.tag_name, release.name, commitSha, release.published_at, release.html_url),
      // 登録の時点で判定したライセンスを書く。条件を満たさない版は登録の前に止めているため、ここでは passed になる。
      env.DB.prepare(
        'INSERT INTO release_checks (github_release_id, immutable, license_state, license_spdx) VALUES (?, ?, ?, ?)',
      ).bind(release.id, release.immutable === true ? 1 : 0, evaluated.license?.state ?? 'pending', license),
      // 登録の時点の版のリリースノートも照合する。結果は新しい版の検査のレビューで使う。
      await releaseNotesStatement(env.DB, release.id, release.body),
    ];
    for (const asset of assets) {
      statements.push(
        env.DB.prepare(
          'INSERT INTO assets (github_asset_id, release_id, name, size, digest, download_url, os) VALUES (?, ?, ?, ?, ?, ?, ?)',
        ).bind(
          asset.id,
          release.id,
          asset.name,
          asset.size,
          asset.digest,
          asset.browser_download_url,
          inferOs(asset.name),
        ),
      );
      statements.push(...resetScanStatements(env, asset.digest as string));
      statements.push(resetAttestationStatement(env, asset.id));
    }
    // 1 回の batch は D1 のクエリ 1 件として数えられ、途中で失敗しても部分的な書き込みが残らない。
    await env.DB.batch(statements);

    return {
      ok: true,
      pluginId,
      status: 'pending',
      detailUrl: `${env.ORIGIN}/plugins/${pluginId}`,
      assetsToScan: assets.length,
      note: 'The plugin page at detailUrl is published after the checks pass, usually within a few hours. Until then it returns 404. Call list_my_plugins to see the progress.',
    };
  } catch (error) {
    return githubFailure(error);
  }
}

export const CHECKS_PER_DAY = 5;

// 確認のモードで返す .soko-kun/config.json の判定。宣言は任意のため、無いこと (missing) は誤りではない。
export interface ConfigCheck {
  result: 'ok' | 'missing' | 'invalid' | 'no_declared_assets' | 'unchecked';
  message?: string;
  fix?: string;
  // 申告の項目の誤り。掲載は止めない。固定のコードと文言だけを返す。
  notices?: Array<{ code: string; message: string }>;
  // レビューに渡す申告の値。応答には含めない。
  declarations?: StoredDeclarations | null;
}

// 既定のブランチの宣言ファイルの形を確かめる。宣言した OS の配布物の有無は、最新のリリースがあるときだけ確かめる。
async function checkConfig(
  github: GitHubClient,
  owner: string,
  repo: string,
  ref: string,
  assets: GitHubAsset[],
): Promise<ConfigCheck> {
  let text: string | 'too_large' | null;
  try {
    text = await github.getTextFile(owner, repo, '.soko-kun', 'config.json', ref, MAX_CONFIG_BYTES);
  } catch (error) {
    if (error instanceof GitHubError && error.kind !== 'rate_limited' && error.kind !== 'unavailable') {
      return { result: 'unchecked' };
    }
    throw error;
  }
  // デバッグ用のシンボルの配布物は、対応 OS の表示と同じく、宣言した OS の配布物に数えない。
  const assetOs =
    assets.length > 0
      ? assets.filter((asset) => !isDebugAsset(asset.name)).map((asset) => inferOs(asset.name))
      : [...OS_VALUES];
  const parsed = parseConfig(text, assetOs);
  if (parsed.state === 'ok') {
    const notices = parsed.declarations.notices.map((code) => ({ code, message: NOTICE_TEXT[code] }));
    return {
      result: 'ok',
      ...(notices.length > 0 ? { notices, fix: CONFIG_FIX } : {}),
      declarations: parsed.declarations,
    };
  }
  if (parsed.state === 'missing') {
    return {
      result: 'missing',
      message: 'The default branch has no .soko-kun/config.json. The catalog guesses the OS from the file names.',
    };
  }
  if (parsed.state === 'no_declared_assets') {
    return {
      result: 'no_declared_assets',
      message: 'The latest release has no files for the OS declared in .soko-kun/config.json.',
      fix: 'Attach files for the declared OS, or change "os" in .soko-kun/config.json before the next release.',
    };
  }
  return { result: 'invalid', message: '.soko-kun/config.json on the default branch is not valid.', fix: CONFIG_FIX };
}

export type CheckResult =
  | SubmitResult
  | {
      ok: boolean;
      mode: 'check';
      // 作者に必ず伝える文。conditions の前に置く。
      important: string;
      scope: {
        latestTag: string | null;
        releaseCommit: string | null;
        reviewRef: 'HEAD' | null;
        draftChecked: false;
        networkScanned: false;
        guidance: string;
      };
      conditions: Condition[];
      config: ConfigCheck;
      review: { status: 'done' | 'failed' | 'unavailable'; message?: string; resumesAt?: string } & ReviewSummary;
    };

// 確認のモード。登録せず、掲載の条件と、既定のブランチの最新のコミットのレビューを返す (docs/design/author-feedback.md)。
export async function checkPlugin(env: Env, submitter: Submitter, repositoryUrl: string): Promise<CheckResult> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const count = await env.DB.prepare('SELECT count(*) AS n FROM check_log WHERE github_user_id = ? AND created_at > ?')
    .bind(submitter.githubUserId, since)
    .first<{ n: number }>();
  if ((count?.n ?? 0) >= CHECKS_PER_DAY) {
    // 次に使える時刻は、枠の中の利用を新しい順に並べた CHECKS_PER_DAY 番目の 24 時間後。
    // 同時の要求で枠に上限を超える件数が入っても、その時刻には件数が上限を下回る。
    const nth = await env.DB.prepare(
      'SELECT created_at FROM check_log WHERE github_user_id = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1 OFFSET ?',
    )
      .bind(submitter.githubUserId, since, CHECKS_PER_DAY - 1)
      .first<{ created_at: string }>();
    const resumesAt = nth ? new Date(Date.parse(nth.created_at) + 24 * 60 * 60 * 1000).toISOString() : undefined;
    return {
      ok: false,
      code: 'rate_limited',
      message: `You can use the check mode up to ${CHECKS_PER_DAY} times per 24 hours for each GitHub account.`,
      fix: 'Try again after resumesAt.',
      ...(resumesAt ? { resumesAt } : {}),
    };
  }
  const loggedAt = now();
  await env.DB.prepare('INSERT INTO check_log (github_user_id, created_at) VALUES (?, ?)')
    .bind(submitter.githubUserId, loggedAt)
    .run();
  const parsed = parseRepositoryUrl(repositoryUrl);
  if (!parsed) return INVALID_URL();
  const budget = new Budget();
  const { asUser, asApp } = clients(env, submitter, budget);
  try {
    const evaluated = await evaluateConditions(asUser, asApp, parsed, false);
    const { repo } = evaluated;
    const admin = evaluated.conditions.find((item) => item.code === 'not_admin')?.result === 'passed';
    // ファイルの取得では、既定のブランチを名前でなく HEAD で指す。名前は release/1.x のように / などを含み、API のパスの
    // 区切りの検査を通らない。既定のブランチの規則の取得は、名前を / で区切って検査するため、名前を渡す。
    const ref = 'HEAD';
    // 宣言ファイルは版の検査でだけ読んでいたため、誤りが不変のリリースの公開の後に分かった。公開の前に形を確かめる。
    let config: ConfigCheck = { result: 'unchecked' };
    if (admin && budget.canFetch(1 + REVIEW_FILES_COST + TARBALL_COST + 1)) {
      config = await checkConfig(asApp, repo.owner.login, repo.name, ref, evaluated.assets);
    }
    let review: { findings: Finding[]; unreadFiles: string[] } | null = null;
    let unavailable: ReviewOutcome['kind'] | null = null;
    if (admin && budget.canFetch(REVIEW_FILES_COST + 1)) {
      const collected = await collectReviewFiles(asApp, repo.owner.login, repo.name, ref, repo.default_branch);
      // README 以外の文書も、本審査と同じ選び方で照合する。照合できなかったときも重大にし、作者が公開の前に知れるようにする。
      collected.docScan = budget.canFetch(TARBALL_COST + 1)
        ? await scanDocsForCheck(asApp, repo.owner.login, repo.name, ref, collected.paths, collected.truncated)
        : {
            missing:
              'Checked by rules: the documents other than the README could not be checked in the check mode because this request ran out of its budget of GitHub API calls (the latest release has many files). The check after a release checks them.',
          };
      // 宣言ファイルで解析した申告を、本審査と同じくレビューに渡す。
      collected.declarations = config.result === 'unchecked' ? undefined : (config.declarations ?? null);
      const outcome = await reviewRepository(env, budget, `${repo.owner.login}/${repo.name}`, collected, null);
      if (outcome.kind === 'done') review = { findings: outcome.findings, unreadFiles: collected.unreadFiles };
      else unavailable = outcome.kind;
    }
    // 本サービスの側の都合 (AI Gateway の支出の上限、無料枠の不足、混雑) でレビューできなかった回は、回数に数えない。
    if (unavailable === 'quota' || unavailable === 'busy') {
      await env.DB.prepare('DELETE FROM check_log WHERE github_user_id = ? AND created_at = ?')
        .bind(submitter.githubUserId, loggedAt)
        .run();
    }
    const view = reviewView(review, 'check');
    return {
      ok: evaluated.conditions.every((item) => item.result === 'passed'),
      mode: 'check',
      important: AUTHOR_IMPORTANT,
      scope: {
        latestTag: evaluated.release && TAG.test(evaluated.release.tag_name) ? evaluated.release.tag_name : null,
        releaseCommit: evaluated.commitSha ?? null,
        reviewRef: admin && (review || unavailable) ? ref : null,
        draftChecked: false,
        networkScanned: false,
        guidance:
          'Release checks use GitHub Latest. Config uses default-branch HEAD and compares declared OS with available Latest files, not the draft. A null tag does not prove there are no releases. Review targets default-branch HEAD. Its SHA is not recorded. Never infer a match to the release. Inspect draft files before publishing. Release checks including the network scan run after publication. Check conditions, config and review status separately. Unchecked or failed checks are not passes.',
      },
      conditions: evaluated.conditions,
      // 申告の値はレビューに渡すためのもので、応答には含めない。
      config: (({ declarations: _declarations, ...rest }) => rest)(config),
      review: {
        status: review ? 'done' : unavailable === 'quota' || unavailable === 'busy' ? 'unavailable' : 'failed',
        ...(unavailable === 'quota'
          ? {
              message:
                'The daily review capacity of this service is used up. This check was not counted. Try again after resumesAt.',
              resumesAt: quotaRetryAt(),
            }
          : {}),
        ...(unavailable === 'busy'
          ? { message: 'The review service is busy. This check was not counted. Try again in a few minutes.' }
          : {}),
        ...view,
      },
    };
  } catch (error) {
    return githubFailure(error);
  }
}
