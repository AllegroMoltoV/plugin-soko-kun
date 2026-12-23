// 15 分ごとの定期処理。1 回の起動の予算 (src/budget.ts) を使い切ったら次回へ持ち越す。

import { PENDING_ATTESTATIONS_FROM } from '../attestation/route';
import { Budget, BudgetExceededError, budgetedFetch } from '../budget';
import type { Env } from '../env';
import { GitHubClient, GitHubError, type GitHubRelease } from '../github';
import { checkImage, expectedType, IMAGE_LIMITS, type ImageKind, imageSource } from '../images';
import { runPreviews } from '../previews';
import { NETWORK_PENDING } from '../review/network';
import { ScannerRateLimitedError, type ScanOutcome, scanWithMalwareBazaar } from '../scanners';
import { runTranslations } from '../translate';
import {
  type AdminNotify,
  type CronHealth,
  HEALTH_KEY_PREFIX,
  NOTIFY_QUERIES,
  NOTIFY_RESERVE,
  notifyAdmin,
} from './admin-notify';
import { loadAllViews } from './catalog';
import { inferOs } from './metadata';
import { type ReadmeFetch, readmeWatchStatement } from './readme-watch';
import { MAX_README_BYTES, runReleaseChecks } from './release-checks';
import { releaseNotesStatement } from './release-notes';
import { REWRITE_ASSET_URLS, REWRITE_RELEASE_URLS } from './release-urls';
import { MAX_SCAN_ATTEMPTS, type Scanner } from './status';

// 版の検査がタグの時点のライセンスの取得 (1 件) を足したため、1 回の起動の上限 45 (ADR 0017) に収まるよう 10 から 9 にした。
// 15 分ごとに 9 件で、1 日に 864 件を照会できる。
export const MALWAREBAZAAR_PER_RUN = 9;
const TAG = /^[A-Za-z0-9._-]{1,100}$/;

export interface CronReport {
  scanned: number;
  synced: number;
  failed: number;
  translated: number;
  previews: number;
  downloadsRecorded: number;
  // ダウンロード数の記録と README の照合に失敗し、記録しなかったプラグインの数。
  downloadsFailed: number;
  subrequests: number;
  d1Queries: number;
  releasesChecked?: number;
  // 新しい版の検査を打ち切った理由 (budget、github_rate_limited など)。後段は止めない。
  releaseChecksSkipped?: string;
  stoppedBy?: string;
  verifyDispatch?: VerifyDispatch;
  adminNotify?: AdminNotify;
}

function now(): string {
  return new Date().toISOString();
}

interface PendingScan {
  digest: string;
  scanner: Scanner;
  attempts: number;
}

// 掲載中の配布物を MalwareBazaar へ照会し直す間隔。
const RESCAN_AFTER_DAYS = 7;

// マルウェアを検出した版を記録する。照会の結果を書く batch と掲載の記録の 2 か所で使う。
// 配布物の行に加えて掲載の期間の行とも結合し、掲載していた版から外された配布物でも、その版を記録する。
// 管理者が先に止めた版でも、理由をマルウェアに書き換える。理由が admin のままだと、配布物がリリースから
// 外されたときにプラグインの停止が解けるため (掲載状態の maliciousRecorded)。告知の文と止めた日時は残す。
// SELECT の JOIN の ON と ON CONFLICT を区別できるよう、WHERE true を置く (SQLite の UPSERT の制約)。
const RECORD_MALICIOUS_RELEASES = `INSERT INTO release_suspensions (plugin_id, github_release_id, tag, reason, suspended_at)
   SELECT DISTINCT r.plugin_id, r.github_release_id, r.tag, 'malicious', ?
   FROM releases r
   JOIN (SELECT release_id, digest FROM assets UNION SELECT github_release_id, digest FROM listing_periods) a
     ON a.release_id = r.github_release_id
   JOIN scans s ON s.digest = a.digest AND s.scanner = 'malwarebazaar' AND s.result = 'malicious'
   WHERE true
   ON CONFLICT (github_release_id) DO UPDATE SET reason = 'malicious'`;

async function runScans(env: Env, budget: Budget, report: CronReport): Promise<void> {
  const key = env.MALWAREBAZAAR_AUTH_KEY;
  // 鍵が無いときは照会しない。結果は検査待ちのまま残り、検査済みとは表示されない。
  if (!key) return;
  budget.takeD1Query();
  const rescanBefore = new Date(Date.now() - RESCAN_AFTER_DAYS * 86_400_000).toISOString();
  const { results } = await env.DB.prepare(
    // 未照会と失敗を先に、残りの件数で掲載中の配布物を照会し直す (ADR 0013)。
    `SELECT digest, scanner, attempts FROM scans
     WHERE scanner = 'malwarebazaar' AND (result = 'pending' OR (result = 'error' AND attempts < ?)
       OR (result = 'not_found' AND scanned_at < ?
         AND digest IN (SELECT digest FROM listing_periods WHERE ended_at IS NULL)))
     ORDER BY result = 'not_found', scanned_at IS NOT NULL, scanned_at LIMIT ?`,
  )
    .bind(MAX_SCAN_ATTEMPTS, rescanBefore, MALWAREBAZAAR_PER_RUN)
    .all<PendingScan>();
  const updates: D1PreparedStatement[] = [];
  // attempts は続けて失敗した回数。結果が確定したら 0 に戻し、error のときだけ 1 増やす。
  // 直前の結果が error でなければ、残っている attempts を引き継がず 1 から数える (右辺の result は更新前の値)。
  const record = (row: PendingScan, outcome: ScanOutcome) =>
    updates.push(
      env.DB.prepare(
        `UPDATE scans SET result = ?, detail = ?, attempts = CASE WHEN ? = 'error'
             THEN (CASE WHEN result = 'error' THEN attempts ELSE 0 END) + 1 ELSE 0 END,
           scanned_at = ? WHERE digest = ? AND scanner = ?`,
      ).bind(outcome.result, outcome.detail, outcome.result, now(), row.digest, row.scanner),
    );
  for (const row of results) {
    if (!budget.canFetch()) break;
    try {
      record(row, await scanWithMalwareBazaar(budget, key, row.digest));
      report.scanned += 1;
    } catch (error) {
      // 429 は運営側の資源の不足として試行に数えず、その起動の照会を止める。予算の超過は runCron が打ち切りとして記録する。
      if (error instanceof ScannerRateLimitedError) break;
      if (error instanceof BudgetExceededError) throw error;
      // 通信の失敗・JSON でない応答・別のホストへのリダイレクトは、その配布物の error として数え、次の配布物と後段へ進む。
      const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
      record(row, { result: 'error', detail: text.slice(0, 200) });
      report.scanned += 1;
    }
  }
  if (updates.length > 0) {
    // 同じ起動の同期が配布物の行を消す前に、マルウェアを検出した版を記録する。
    updates.push(env.DB.prepare(RECORD_MALICIOUS_RELEASES).bind(now()));
    budget.takeD1Query();
    await env.DB.batch(updates);
  }
}

interface SyncRow {
  id: string;
  github_repo_id: number;
  owner: string;
  repo: string;
  releases_etag: string | null;
  images_tag: string | null;
  listed_commit: string | null;
  latest_tag: string | null;
  latest_release_id: number | null;
  // 止めていない版で最後に掲載したものより新しく、まだ掲載していない版か止めた版がある。この間は概要を追従させない (ADR 0013)。
  has_pending_or_suspended: number;
}

// プラグイン 1 件の同期に必要な外部呼び出しの最大数: リポジトリ、リリース、コミットの解決、画像の一覧とダウンロード 2 件、buildspec.json。
export const SYNC_COST = 7;
// 同期 1 件の D1 のクエリの最大数: 既知の配布物の読み込み、OBS の版の読み込み、書き込み。
export const SYNC_QUERIES = 3;
// 成功を挟まずにこの件数のプラグインの同期が GitHub の利用不可 (5xx など) で続けて失敗したら、GitHub 全体の障害とみなして
// その起動の同期を止める。
export const SYNC_OUTAGE_FAILURES = 3;

// GitHub 全体の障害の兆候: GitHub の 5xx などの利用不可。fetch の通信の失敗の TypeError は、コードの不具合や形の合わない応答の
// TypeError と区別できないため含めない。含めると、コードの不具合が GitHub の障害に見える。
const isOutageSignal = (error: unknown) => error instanceof GitHubError && error.kind === 'unavailable';

// ログに出す失敗の種類。GitHubError 以外では、原因を特定できるようメッセージの先頭も出す。Worker のログは運営者だけが読める。
const failureKind = (error: unknown) =>
  error instanceof GitHubError
    ? `github_${error.kind}`
    : error instanceof Error
      ? `${error.name}: ${error.message.slice(0, 200)}`
      : 'unknown';
// 証明の検証のワークフローの起動 (dispatchVerify) に取り分ける外部呼び出しと D1 のクエリ。
export const DISPATCH_RESERVE = 1;
// 定期処理の最後の 2 つ (証明の検証のワークフローの起動と、管理者の確認待ちの通知) に取り分ける外部呼び出しと D1 のクエリ。
export const FINAL_RESERVE = DISPATCH_RESERVE + NOTIFY_RESERVE;
export const FINAL_QUERIES = DISPATCH_RESERVE + NOTIFY_QUERIES;
// 同期の後の 4 段が 1 回の起動で使う D1 のクエリの最大数: 掲載の記録 3 (INSERT、読み込み、batch)、ダウンロード数の記録 2
// (読み込み、batch)、翻訳 2 (読み込み、batch)、プレビュー 2 (読み込み、batch)。段を足すときや、段の D1 の件数を変えるときは
// この値と、test/domain/cron.test.ts の「後段の 4 段が D1 を最も多く使う流れ」のテストを直す。
export const POST_SYNC_QUERIES = 3 + 2 + 2 + 2;

async function syncOne(env: Env, budget: Budget, github: GitHubClient, row: SyncRow): Promise<void> {
  const timestamp = now();
  let repo: Awaited<ReturnType<GitHubClient['getRepoById']>>;
  try {
    // ID で引き直すと、リネームや移管の後も同じリポジトリを追える。
    repo = await github.getRepoById(row.github_repo_id);
  } catch (error) {
    if (error instanceof GitHubError && error.kind === 'not_found') {
      budget.takeD1Query();
      await env.DB.prepare('UPDATE plugins SET removed = 1, updated_at = ?, last_synced_at = ? WHERE id = ?')
        .bind(timestamp, timestamp, row.id)
        .run();
      return;
    }
    throw error;
  }
  if (repo.private) {
    budget.takeD1Query();
    await env.DB.prepare('UPDATE plugins SET removed = 1, updated_at = ?, last_synced_at = ? WHERE id = ?')
      .bind(timestamp, timestamp, row.id)
      .run();
    return;
  }

  const statements: D1PreparedStatement[] = [];
  const latest = await github.getLatestRelease(repo.owner.login, repo.name, row.releases_etag ?? undefined);
  // 新しい版が来た同期と、確認待ちの版か止めた版がある間は、description を概要に追従させない。
  // 乗っ取ったアカウントで、新しい版と同時に概要へ誘導の文言を書く経路を止めるため。
  const newRelease =
    latest?.release !== null && latest?.release !== undefined && latest.release.id !== row.latest_release_id;
  const freezeSummary = row.has_pending_or_suspended === 1 || newRelease;
  statements.push(
    // 概要は description が空でなければ追従させ、空なら登録時の概要 (README から作ったものを含む) を残す。
    env.DB.prepare(
      'UPDATE plugins SET owner = ?, repo = ?, license_spdx = COALESCE(?, license_spdx), summary = COALESCE(?, summary), removed = 0 WHERE id = ?',
    ).bind(
      repo.owner.login,
      repo.name,
      // 登録時と同じく NOASSERTION はライセンスとみなさず、保存している値を残す。
      repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION' ? repo.license.spdx_id : null,
      freezeSummary ? null : repo.description?.trim() || null,
      row.id,
    ),
  );
  // 名前の変更と移管では、変わる前の URL の ID を記録し、旧い URL から転送できるようにする。
  // 旧い名前は大文字と小文字を保って残す。名前を変える前に作られた証明は、その名前でしか検証に通らないため (ADR 0015)。
  const previousSlug = `${row.owner}/${row.repo}`.toLowerCase();
  if (previousSlug !== `${repo.owner.login}/${repo.name}`.toLowerCase()) {
    statements.push(
      env.DB.prepare(
        'INSERT OR IGNORE INTO plugin_aliases (alias, plugin_id, created_at, name) VALUES (?, ?, ?, ?)',
      ).bind(previousSlug, row.id, timestamp, `${row.owner}/${row.repo}`),
      env.DB.prepare(REWRITE_RELEASE_URLS).bind(repo.owner.login, repo.name, row.id),
      env.DB.prepare(REWRITE_ASSET_URLS).bind(repo.owner.login, repo.name, row.id),
    );
  }
  // 所有者が変わったら、管理者が版を承認するまで、まだ掲載していない新しい版を確認待ちにする (ADR 0015)。
  if (row.owner.toLowerCase() !== repo.owner.login.toLowerCase()) {
    statements.push(
      env.DB.prepare('UPDATE plugins SET owner_changed_at = COALESCE(owner_changed_at, ?) WHERE id = ?').bind(
        timestamp,
        row.id,
      ),
    );
  }
  let latestTag = row.latest_tag;
  if (latest?.release) {
    const saved = await releaseStatements(env, budget, github, row.id, repo.owner.login, repo.name, latest.release);
    if (saved.length > 0) latestTag = latest.release.tag_name;
    statements.push(...saved);
    statements.push(env.DB.prepare('UPDATE plugins SET releases_etag = ? WHERE id = ?').bind(latest.etag, row.id));
  }
  // 掲載期間の記録は同期後に更新される。配信時にも現在の掲載コミットと照合する。
  if (row.listed_commit && imageSource(row.listed_commit) !== row.images_tag) {
    statements.push(...(await imageStatements(env, github, row.id, repo.owner.login, repo.name, row.listed_commit)));
  }
  if (latestTag) {
    statements.push(
      ...(await obsVersionStatements(env, budget, github, row.id, repo.owner.login, repo.name, latestTag)),
    );
  }
  statements.push(
    env.DB.prepare('UPDATE plugins SET updated_at = ?, last_synced_at = ? WHERE id = ?').bind(
      timestamp,
      timestamp,
      row.id,
    ),
  );
  budget.takeD1Query();
  await env.DB.batch(statements);
}

async function releaseStatements(
  env: Env,
  budget: Budget,
  github: GitHubClient,
  pluginId: string,
  owner: string,
  repo: string,
  release: GitHubRelease,
): Promise<D1PreparedStatement[]> {
  const assets = release.assets.filter((asset) => asset.digest?.startsWith('sha256:'));
  if (release.draft || !release.published_at || assets.length === 0 || !TAG.test(release.tag_name)) return [];
  budget.takeD1Query();
  const known = await env.DB.prepare(
    'SELECT a.github_asset_id AS id, a.digest FROM assets a JOIN releases r ON r.github_release_id = a.release_id WHERE r.plugin_id = ?',
  )
    .bind(pluginId)
    .all<{ id: number; digest: string }>();
  const knownKeys = new Set(known.results.map((row) => `${row.id}:${row.digest}`));
  const commitSha = await github.getCommitSha(owner, repo, release.tag_name);
  const statements: D1PreparedStatement[] = [
    env.DB.prepare(
      `INSERT INTO releases (github_release_id, plugin_id, tag, name, commit_sha, published_at, html_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (github_release_id) DO UPDATE SET tag = excluded.tag, name = excluded.name,
         commit_sha = excluded.commit_sha, html_url = excluded.html_url`,
    ).bind(release.id, pluginId, release.tag_name, release.name, commitSha, release.published_at, release.html_url),
    // 新しい版の検査の行。差分の起点とレビューは定期処理の新しい版の検査で決める (ADR 0013)。
    env.DB.prepare(
      `INSERT INTO release_checks (github_release_id, immutable) VALUES (?, ?)
       ON CONFLICT (github_release_id) DO UPDATE SET immutable = excluded.immutable`,
    ).bind(release.id, release.immutable === true ? 1 : 0),
    // リリースノートを照合する。本文の編集でも ETag が変わり、この関数が呼ばれる。
    await releaseNotesStatement(env.DB, release.id, release.body),
    // リリースから外された配布物は掲載対象から外す。
    env.DB.prepare(
      `DELETE FROM assets WHERE release_id = ? AND github_asset_id NOT IN (${assets.map(() => '?').join(', ')})`,
    ).bind(release.id, ...assets.map((asset) => asset.id)),
  ];
  for (const asset of assets) {
    statements.push(
      env.DB.prepare(
        `INSERT INTO assets (github_asset_id, release_id, name, size, digest, download_url, os) VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (github_asset_id) DO UPDATE SET name = excluded.name, size = excluded.size, digest = excluded.digest,
           download_url = excluded.download_url, os = excluded.os`,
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
    // 新しく現れた配布物 (新しいアセット、または digest の変化) は、同じ digest の過去の結果があっても照会し直す。
    // 既知の配布物はダウンロード数の変化などで ETag が変わっても照会し直さず、照会の上限を使い切らないようにする。
    if (!knownKeys.has(`${asset.id}:${asset.digest}`)) {
      statements.push(...resetScanStatements(env, asset.digest as string));
      statements.push(resetAttestationStatement(env, asset.id));
    }
  }
  return statements;
}

const BUILDSPEC_MAX_BYTES = 64 * 1024;
const OBS_VERSION = /^\d{1,3}\.\d{1,3}(\.\d{1,3})?$/;

// buildspec.json の dependencies.obs-studio.version を読む。形の合わない値は外部データとして捨てる。
export function parseObsBuildVersion(bytes: Uint8Array | null): string {
  if (!bytes) return '';
  try {
    const spec = JSON.parse(new TextDecoder().decode(bytes)) as {
      dependencies?: { 'obs-studio'?: { version?: unknown } };
    };
    const version = spec.dependencies?.['obs-studio']?.version;
    return typeof version === 'string' && OBS_VERSION.test(version) ? version : '';
  } catch {
    return '';
  }
}

// 最新リリースのタグの時点の buildspec.json から、ビルドに使った OBS の版を取得する。リリースごとに 1 回だけ取得する。
async function obsVersionStatements(
  env: Env,
  budget: Budget,
  github: GitHubClient,
  pluginId: string,
  owner: string,
  repo: string,
  tag: string,
): Promise<D1PreparedStatement[]> {
  budget.takeD1Query();
  const release = await env.DB.prepare(
    'SELECT github_release_id, obs_build_version FROM releases WHERE plugin_id = ? AND tag = ?',
  )
    .bind(pluginId, tag)
    .first<{ github_release_id: number; obs_build_version: string | null }>();
  // 同じ同期で追加したリリースはまだ書き込まれていないため、次の同期で取得する。
  if (!release || release.obs_build_version !== null) return [];
  let bytes: Uint8Array | null = null;
  try {
    bytes = await github.getFileBytes(owner, repo, '', 'buildspec.json', tag, BUILDSPEC_MAX_BYTES);
  } catch (error) {
    if (!(error instanceof GitHubError && error.kind === 'not_found')) throw error;
  }
  return [
    env.DB.prepare('UPDATE releases SET obs_build_version = ? WHERE github_release_id = ?').bind(
      parseObsBuildVersion(bytes),
      release.github_release_id,
    ),
  ];
}

const IMAGE_DIR = '.soko-kun';

async function imageStatements(
  env: Env,
  github: GitHubClient,
  pluginId: string,
  owner: string,
  repo: string,
  commit: string,
): Promise<D1PreparedStatement[]> {
  const entries = (await github.listDirectory(owner, repo, IMAGE_DIR, commit)) ?? [];
  const statements: D1PreparedStatement[] = [];
  const remove = (kind: ImageKind) =>
    env.DB.prepare('DELETE FROM plugin_images WHERE plugin_id = ? AND kind = ?').bind(pluginId, kind);
  for (const kind of ['logo', 'image'] as const) {
    const entry = entries.find((item) => item.type === 'file' && expectedType(kind, item.name));
    if (!entry) {
      statements.push(remove(kind));
      continue;
    }
    // 一覧の大きさで上限を超えるものは、ダウンロードせずに外す。
    const bytes =
      entry.size <= IMAGE_LIMITS[kind].maxBytes
        ? await github.getFileBytes(owner, repo, IMAGE_DIR, entry.name, commit, IMAGE_LIMITS[kind].maxBytes)
        : null;
    const info = bytes ? checkImage(kind, entry.name, bytes) : null;
    if (!bytes || !info) {
      statements.push(remove(kind));
      continue;
    }
    statements.push(
      env.DB.prepare(
        `INSERT INTO plugin_images (plugin_id, kind, blob_sha, content_type, width, height, bytes, fetched_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (plugin_id, kind) DO UPDATE SET blob_sha = excluded.blob_sha, content_type = excluded.content_type,
           width = excluded.width, height = excluded.height, bytes = excluded.bytes, fetched_at = excluded.fetched_at`,
      ).bind(pluginId, kind, entry.sha, info.type, info.width, info.height, bytes, now()),
    );
  }
  statements.push(env.DB.prepare('UPDATE plugins SET images_tag = ? WHERE id = ?').bind(imageSource(commit), pluginId));
  return statements;
}

export function resetScanStatements(env: Env, digest: string): D1PreparedStatement[] {
  return (['malwarebazaar'] as const).map((scanner) =>
    env.DB.prepare(
      `INSERT INTO scans (digest, scanner, result) VALUES (?, ?, 'pending')
       ON CONFLICT (digest, scanner) DO UPDATE SET result = 'pending', detail = NULL, attempts = 0, scanned_at = NULL`,
    ).bind(digest, scanner),
  );
}

// 新しく現れた配布物は、証明を検証し直す。署名の検証は GitHub Actions が行う (ADR 0014)。
export function resetAttestationStatement(env: Env, assetId: number): D1PreparedStatement {
  return env.DB.prepare(
    `INSERT INTO attestation_checks (github_asset_id, result) VALUES (?, 'pending')
     ON CONFLICT (github_asset_id) DO UPDATE SET result = 'pending', reason = NULL, signer_workflow = NULL, attempts = 0,
       checked_at = NULL`,
  ).bind(assetId);
}

export async function runSync(env: Env, budget: Budget, report: CronReport): Promise<void> {
  const github = new GitHubClient(budget, {
    kind: 'app',
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  });
  budget.takeD1Query();
  const { results } = await env.DB.prepare(
    // 掲載終了のプラグインも同期し、GitHub で公開に戻れば掲載の判定へ戻す。一時的な 404 で恒久に外さないため。
    `SELECT p.id, p.github_repo_id, p.owner, p.repo, p.releases_etag, p.images_tag,
       (SELECT r.commit_sha FROM listing_periods l JOIN releases r ON r.github_release_id = l.github_release_id
         WHERE l.plugin_id = p.id AND l.ended_at IS NULL LIMIT 1) AS listed_commit,
       (SELECT r.tag FROM releases r WHERE r.plugin_id = p.id ORDER BY r.published_at DESC LIMIT 1) AS latest_tag,
       (SELECT r.github_release_id FROM releases r WHERE r.plugin_id = p.id ORDER BY r.published_at DESC LIMIT 1)
         AS latest_release_id,
       -- 止めていない版で最後に掲載したものより新しい、確認待ちの版か止めた版。止めた版は、掲載していた版も含む。
       -- 侵害の対応で版を止めた後も、それより新しい版が掲載されるまで概要を固定するため。
       EXISTS (SELECT 1 FROM releases r
         WHERE r.plugin_id = p.id
           AND r.published_at > COALESCE((SELECT max(r2.published_at) FROM releases r2
             JOIN listing_periods l2 ON l2.github_release_id = r2.github_release_id
             WHERE r2.plugin_id = p.id
               AND NOT EXISTS (SELECT 1 FROM release_suspensions s2 WHERE s2.github_release_id = r2.github_release_id)), '')
           AND (EXISTS (SELECT 1 FROM release_suspensions s WHERE s.github_release_id = r.github_release_id)
             OR (EXISTS (SELECT 1 FROM release_checks c WHERE c.github_release_id = r.github_release_id AND c.legacy = 0)
               AND NOT EXISTS (SELECT 1 FROM listing_periods l WHERE l.github_release_id = r.github_release_id)))
       ) AS has_pending_or_suspended
     FROM plugins p ORDER BY p.last_synced_at LIMIT 20`,
  ).all<SyncRow>();
  let consecutiveFailures = 0;
  for (const row of results) {
    if (!budget.canFetch(SYNC_COST) || !budget.canQuery(SYNC_QUERIES)) break;
    try {
      await syncOne(env, budget, github, row);
      report.synced += 1;
      consecutiveFailures = 0;
    } catch (error) {
      // レート制限と予算の超過は運営側の資源の不足のため、そのプラグインを更新せずに次回へ回す (ADR 0019 の原則 2)。
      if (error instanceof GitHubError && error.kind === 'rate_limited') {
        report.stoppedBy = 'github_rate_limited';
        break;
      }
      if (error instanceof BudgetExceededError) throw error;
      console.error(`sync failed: ${row.id}: ${failureKind(error)}`);
      // 失敗を書き込む D1 のクエリが残っていなければ、書かずに止める。次の起動で同じ扱いになる。
      if (!budget.canQuery()) break;
      // それ以外の失敗 (403・5xx・形の合わない応答・通信の失敗、ほかの例外) は、そのプラグインだけの恒常的な失敗かもしれない。
      // 同期済みの時刻だけ進めて次へ回し、毎回先頭で失敗して、ほかのプラグインの同期が止まり続けないようにする。
      // 既存の正常な情報は変えない。飲み込んだ例外で不具合が隠れないよう、種類は上でログに出している。
      budget.takeD1Query();
      await env.DB.prepare('UPDATE plugins SET last_synced_at = ? WHERE id = ?').bind(now(), row.id).run();
      report.failed += 1;
      // 成功を挟まずに GitHub の利用不可が続いたら、GitHub 全体の障害とみなしてこの起動の同期を止め、予算を使い切らない
      // ようにする。権限なし・通信の失敗・コードの例外は、GitHub の障害と区別できる証拠にならないため数えない。
      if (isOutageSignal(error)) consecutiveFailures += 1;
      if (consecutiveFailures >= SYNC_OUTAGE_FAILURES) {
        report.stoppedBy = 'github_unavailable';
        break;
      }
    }
  }
}

export const DOWNLOADS_PER_RUN = 10;
// ダウンロード数の記録で、リリースノートを照合し直す新しい順のリリースの数。
const NOTES_RELEASES_PER_PLUGIN = 5;
const SNAPSHOT_RETENTION_DAYS = 15;

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

// プラグインごとに 1 日 1 回、すべてのリリースの配布物のダウンロード数の合計を記録する。
// 掲載中か、README の照合で確認待ちのプラグインは、同じ回で既定のブランチの README も照合する (readme-watch.ts)。
export async function runDownloads(env: Env, budget: Budget, report: CronReport, today = new Date()): Promise<void> {
  const github = new GitHubClient(budget, {
    kind: 'app',
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  });
  const day = dayOf(today);
  budget.takeD1Query();
  const { results } = await env.DB.prepare(
    `SELECT p.id, p.owner, p.repo, p.readme_state,
       (p.readme_held = 1 OR EXISTS (SELECT 1 FROM listing_periods l WHERE l.plugin_id = p.id AND l.ended_at IS NULL)) AS watch,
       p.inspected_day AS last_day
     FROM plugins p WHERE p.removed = 0 AND (last_day IS NULL OR last_day < ?)
     ORDER BY p.inspection_attempt IS NOT NULL, p.inspection_attempt, last_day LIMIT ?`,
  )
    .bind(day, DOWNLOADS_PER_RUN)
    .all<{ id: string; owner: string; repo: string; readme_state: string | null; watch: number }>();
  const statements: D1PreparedStatement[] = [];
  let recorded = 0;
  for (const row of results) {
    // README を照合するプラグインは、記録と照合の 2 件がそろって残るときだけ処理する。照合しないまま記録だけが進むと、
    // その日のうちに処理し直されず、照合が抜けるため。
    if (!budget.canFetch(row.watch ? 2 : 1)) break;
    statements.push(env.DB.prepare('UPDATE plugins SET inspection_attempt=? WHERE id=?').bind(today.getTime(), row.id));
    try {
      const releases = await github.listReleases(row.owner, row.repo);
      const pluginStatements: D1PreparedStatement[] = [];
      const total = releases
        .filter((release) => !release.draft)
        .flatMap((release) => release.assets)
        .reduce((sum, asset) => sum + (asset.download_count ?? 0), 0);
      pluginStatements.push(
        env.DB.prepare(
          "INSERT INTO download_snapshots (plugin_id, day, total) SELECT ?, ?, ? WHERE (SELECT mode FROM stats_publication)='local' ON CONFLICT (plugin_id, day) DO UPDATE SET total = excluded.total",
        ).bind(row.id, day, total),
      );
      // 同期は最新のリリースしか読まないため、掲載中の版が最新でないときの本文の編集は、ここで 1 日 1 回照合する。
      // 掲載中の版は新しい側の数件にあるため、新しい順の NOTES_RELEASES_PER_PLUGIN 件に限る。行の無いリリースは更新しない。
      for (const release of releases.filter((entry) => !entry.draft).slice(0, NOTES_RELEASES_PER_PLUGIN)) {
        pluginStatements.push(await releaseNotesStatement(env.DB, release.id, release.body));
      }
      if (row.watch) {
        const statement = await readmeWatchStatement(env.DB, row.id, row.readme_state, await fetchReadme(github, row));
        if (statement) pluginStatements.push(statement);
      }
      statements.push(
        ...pluginStatements,
        env.DB.prepare('UPDATE plugins SET inspected_day=? WHERE id=?').bind(day, row.id),
      );
      recorded += 1;
    } catch (error) {
      if (error instanceof GitHubError && error.kind === 'rate_limited') {
        report.stoppedBy = 'github_rate_limited';
        break;
      }
      if (error instanceof BudgetExceededError) throw error;
      // 失敗した対象も試行日時を記録し、未試行の対象を先に処理する。
      console.error(`downloads failed: ${row.id}: ${failureKind(error)}`);
      report.downloadsFailed += 1;
    }
  }
  if (statements.length === 0) return;
  const cutoff = dayOf(new Date(today.getTime() - SNAPSHOT_RETENTION_DAYS * 86_400_000));
  if (recorded > 0)
    statements.push(
      env.DB.prepare(
        "DELETE FROM download_snapshots WHERE day < ? AND (SELECT mode FROM stats_publication)='local'",
      ).bind(cutoff),
    );
  budget.takeD1Query();
  await env.DB.batch(statements);
  // 記録したプラグインの件数。リリースノートと README の照合の文は数えない。
  report.downloadsRecorded = recorded;
}

// 既定のブランチの README を取得する。GitHub のレート制限と障害と、通信の失敗 (fetch の TypeError) は呼び出し元へ投げ、
// 記録ごと次の起動へ回す。GitHub が不安定な間に、掲載中のプラグインを確認待ちにして掲載から外さないため。
// ほかの失敗は照合の失敗として返し、確認待ちにする。形の合わない応答で照合を逃れられないようにするため。
async function fetchReadme(github: GitHubClient, row: { owner: string; repo: string }): Promise<ReadmeFetch> {
  try {
    const readme = await github.getReadmeAt(row.owner, row.repo, 'HEAD', MAX_README_BYTES);
    return readme === null || readme === 'too_large' ? readme : { content: readme.content };
  } catch (error) {
    if (error instanceof GitHubError && (error.kind === 'rate_limited' || error.kind === 'unavailable')) throw error;
    if (error instanceof TypeError) throw error;
    if (error instanceof BudgetExceededError) throw error;
    return { error: error instanceof GitHubError ? `github_${error.kind}` : 'unexpected_response' };
  }
}

// 掲載の期間と、マルウェアを検出した版を記録する。どちらの表も行を削除しない (ADR 0013)。
export async function recordListings(env: Env, budget: Budget): Promise<void> {
  if (!budget.canQuery(3)) return;
  const timestamp = now();
  budget.takeD1Query();
  await env.DB.prepare(RECORD_MALICIOUS_RELEASES).bind(timestamp).run();
  budget.takeD1Query();
  const views = await loadAllViews(env);
  const statements: D1PreparedStatement[] = [];
  for (const view of views) {
    const listed = view.status === 'listed' ? view.listedRelease : null;
    // 掲載対象が変わった、または掲載をやめたプラグインの、それまでの期間を閉じる。
    statements.push(
      env.DB.prepare(
        'UPDATE listing_periods SET ended_at = ? WHERE plugin_id = ? AND ended_at IS NULL AND github_release_id != ?',
      ).bind(timestamp, view.internalId, listed?.githubReleaseId ?? -1),
    );
    for (const asset of listed?.assets ?? []) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO listing_periods (plugin_id, github_release_id, digest, tag, asset_name, started_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT (github_release_id, digest) DO UPDATE SET ended_at = NULL`,
        ).bind(view.internalId, listed?.githubReleaseId, asset.digest, listed?.tag, asset.name, timestamp),
      );
    }
  }
  if (statements.length === 0) return;
  budget.takeD1Query();
  await env.DB.batch(statements);
}

const VERIFY_DISPATCH_URL =
  'https://api.github.com/repos/AllegroMoltoV/plugin-soko-kun/actions/workflows/verify.yaml/dispatches';

export type VerifyDispatch = 'dispatched' | 'skipped_no_token' | 'skipped_no_pending' | `failed_${string}`;

// 証明の検証のワークフローを起動する (ADR 0014)。GitHub の schedule は起動しないことがあるため、Worker から起動する。
// 対象の条件は、ワークフローが読む GET /internal/attestations/pending と同じにする (検証待ちの配布物と、通信の検出を待つ版)。
// 例外を投げず、失敗として返す。続く管理者への通知の前に、起動を抜けないようにするため。
async function dispatchVerify(env: Env, budget: Budget): Promise<VerifyDispatch> {
  const token = env.GITHUB_DISPATCH_TOKEN;
  if (!token) return 'skipped_no_token';
  try {
    budget.takeD1Query();
    const pending = await env.DB.prepare(
      `SELECT 1 ${PENDING_ATTESTATIONS_FROM}
       UNION ALL
       SELECT 1 FROM release_checks c JOIN releases r ON r.github_release_id = c.github_release_id
       JOIN plugins p ON p.id = r.plugin_id WHERE ${NETWORK_PENDING} AND r.commit_sha IS NOT NULL
       LIMIT 1`,
    ).first();
    if (!pending) return 'skipped_no_pending';
    const response = await budgetedFetch(budget, VERIFY_DISPATCH_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'plugin-soko-kun',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: JSON.stringify({ ref: 'main' }),
    });
    await response.body?.cancel();
    if (response.ok) return 'dispatched';
    console.error(`verify.yaml dispatch failed: ${response.status}`);
    return `failed_${response.status}`;
  } catch (error) {
    console.error(`verify.yaml dispatch failed: ${error instanceof Error ? error.message : String(error)}`);
    return 'failed_network';
  }
}

const HEALTH_BUDGET = `${HEALTH_KEY_PREFIX}budget`;
const HEALTH_SYNC = `${HEALTH_KEY_PREFIX}sync`;
const HEALTH_ERROR = `${HEALTH_KEY_PREFIX}error`;
const ERROR_PREFIX = 'error_';

// 起動の結果から、管理者に知らせる定期処理の異常を求める (課題 ufy)。いずれも、ログの report に残るだけでは気づけない。
// 3sb の不具合は、同期の後の段が予算切れで止まり続けたまま、約 14 日のあいだ気づかれなかった。
export function cronHealth(report: CronReport): CronHealth {
  const health: CronHealth = [];
  if (report.stoppedBy?.startsWith('budget_')) {
    health.push({ key: HEALTH_BUDGET, subject: '定期処理が予算切れで途中で止まりました', detail: report.stoppedBy });
  }
  // 例外の名前だけを載せる。例外のメッセージには URL や秘密が入る場合があるため。
  if (report.stoppedBy?.startsWith(ERROR_PREFIX)) {
    health.push({
      key: HEALTH_ERROR,
      subject: '定期処理が例外で終わりました',
      detail: report.stoppedBy.slice(ERROR_PREFIX.length),
    });
  }
  // 成功が 0 件で、GitHub 全体の障害とみなす件数以上に失敗した起動。コードの不具合で全件が失敗しても、定期処理そのものは
  // 成功で終わるため。成功も失敗も無い起動 (同期の対象が無い、予算が無い、レート制限) は異常としない。
  if (report.synced === 0 && report.failed >= SYNC_OUTAGE_FAILURES) {
    health.push({
      key: HEALTH_SYNC,
      subject: '同期がすべて失敗しました',
      detail: `成功 0 件、失敗 ${report.failed} 件`,
    });
  }
  return health;
}

export async function runCron(env: Env, budget = new Budget()): Promise<CronReport> {
  const report: CronReport = {
    scanned: 0,
    synced: 0,
    failed: 0,
    translated: 0,
    previews: 0,
    downloadsRecorded: 0,
    downloadsFailed: 0,
    subrequests: 0,
    d1Queries: 0,
  };
  // 後段のループが予算を使い切っても、最後に証明の検証のワークフローの起動と管理者への通知ができるよう取り分けておく。
  budget.reserve(FINAL_RESERVE, FINAL_QUERIES);
  // 予算切れ以外の例外。取り分けの解放・証明の検証のワークフローの起動・管理者への通知を通してから投げ直す。
  let failure: { error: unknown } | undefined;
  try {
    await runScans(env, budget, report);
    // 新しい版の検査は掲載に直接つながるため、量がプラグインの数に比例する同期より先に行う (ADR 0007)。
    // 検査の間は同期 1 件の分を後段に残し、検査が予算を使い切っても同期が進むようにする。検査で失敗しても後段は止めない。
    // 本当のレート制限なら同期が自分の最初の呼び出しで検知して止まり、GitHub 全体の障害なら続けて失敗した時点で止まる。
    // D1 は、同期の最初の読み込み 1 件と、同期の後の段の取り分けも残す。残さないと、検査が D1 を使い切ったときに
    // 同期の最初の読み込みが予算切れになり、同期の後の段がすべて飛ぶ。
    budget.reserve(FINAL_RESERVE + SYNC_COST, FINAL_QUERIES + 1 + SYNC_QUERIES + POST_SYNC_QUERIES);
    try {
      report.releasesChecked = await runReleaseChecks(env, budget);
    } catch (error) {
      if (error instanceof BudgetExceededError) report.releaseChecksSkipped = 'budget';
      else if (error instanceof GitHubError) report.releaseChecksSkipped = `github_${error.kind}`;
      else throw error;
    }
    // 同期の量はプラグインの数に比例するため、同期の間は後段の D1 の分も取り分け、プラグインが増えても後段が毎回動くようにする。
    // 同期は 1 件ごとに SYNC_QUERIES の残りを確かめてから入るため、取り分けに食い込まない。後段の外部呼び出しは取り分けない。
    // 検査の間の取り分けと合わせると、照会が多い起動で新しい版の検査が始まらなくなるため (sd0 と同じ型の退行)。
    budget.reserve(FINAL_RESERVE, FINAL_QUERIES + POST_SYNC_QUERIES);
    await runSync(env, budget, report);
    budget.reserve(FINAL_RESERVE, FINAL_QUERIES);
    await recordListings(env, budget);
    // レート制限では記録を止める。GitHub 全体の障害で同期が止まった起動でも記録を行う。失敗したプラグインは記録せずに次へ進む
    // だけのため、恒常的に失敗するリポジトリが同期の順で並んで同期が止まったときに、記録と README の照合が止まり続けないようにする。
    if (report.stoppedBy !== 'github_rate_limited') await runDownloads(env, budget, report);
    report.translated = await runTranslations(env, budget);
    report.previews = await runPreviews(env, budget);
  } catch (error) {
    if (error instanceof BudgetExceededError) {
      report.stoppedBy = `budget_${error.kind}`;
    } else {
      failure = { error };
      report.stoppedBy = `${ERROR_PREFIX}${error instanceof Error ? error.name : 'unknown'}`;
    }
  }
  budget.release();
  report.verifyDispatch = await dispatchVerify(env, budget);
  // 通知は起動の後に置き、通知の失敗で起動が止まらないようにする。notifyAdmin は例外を投げない。
  report.adminNotify = await notifyAdmin(env, budget, cronHealth(report));
  report.subrequests = budget.subrequests;
  report.d1Queries = budget.d1Queries;
  if (failure) {
    // 投げ直すと scheduled は report をログに出さないため、ここで出す。通知はログの report を確かめるよう案内する。
    console.log(JSON.stringify({ event: 'cron', ...report }));
    throw failure.error;
  }
  return report;
}
