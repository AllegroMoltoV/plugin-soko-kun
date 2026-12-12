// 新しい版の検査 (docs/design/scanning.md の「新しい版の検査」)。Cron の定期処理から 1 回の起動で 1 件ずつ行う。
// 宣言ファイルの判定、乗っ取りの兆候のルールの検査、規則と LLM による開発の実践のレビューを行い、release_checks に書く。
import { type Budget, BudgetExceededError } from '../budget';
import type { Env } from '../env';
import { GitHubClient, GitHubError } from '../github';
import { checkDiff, type DiffHit } from '../review/diff-rules';
import { type Finding, runReview } from '../review/llm';
import { NETWORK_WAIT_MS, NETWORK_WAITING, readDocScan, readNetworkScan } from '../review/network';
import {
  computeFacts,
  judgeByRules,
  llmCriteriaFor,
  llmFiles,
  localIncludes,
  MAX_LLM_README_CHARS,
  mergeFindings,
  networkFiles,
  type RepositorySnapshot,
  testSources,
} from '../review/rules';
import { getPluginViewByInternalId } from './catalog';
import { parseDeclarations, readDeclarations, type StoredDeclarations } from './declarations';
import { licenseAtCommit } from './license';
import { isDebugAsset, OS_VALUES } from './metadata';
import { readReleaseNotesHits } from './release-notes';
import { MAX_REVIEW_ATTEMPTS } from './status';

// ci-scenario-tests の判定のために、規則だけが読むテストのソースの上限。テストの本体と、include をたどった補助のヘッダー
// 2 段の分。LLM には渡さない。
const MAX_TEST_SOURCES = 3;
// レビューのファイルの収集の外部呼び出しの上限。ファイルの一覧 1、ワークフロー 6、README 1、CMakeLists.txt 1、
// ビルドの設定の cmake 2、vcpkg.json 1、CONTRIBUTING 1、PR テンプレート 1、Issue テンプレート 2、
// 既定のブランチの名前を得るリポジトリの取得 1 と既定のブランチの規則 1、テストのソース MAX_TEST_SOURCES の合計。
export const REVIEW_FILES_COST = 18 + MAX_TEST_SOURCES;
// 1 件の検査の外部呼び出しの上限。宣言ファイル 1、差分 1、タグのコミットの位置 1、レビューのファイルの収集、LLM 1 の合計。
// 4 件に、版のタグの時点のライセンスの取得の 1 件を足す。
export const RELEASE_CHECK_COST = 5 + REVIEW_FILES_COST;
const MAX_DIFF_CHARS = 24_000;
const MAX_FILE_BYTES = 32 * 1024;
// README は no-security-bypass と no-terminal-paste が全文を照合するため、大きな上限で読む。LLM には先頭だけを渡す
// (MAX_LLM_README_CHARS)。この上限を超える README は読めなかったものとし、規則が重大の指摘にする。
export const MAX_README_BYTES = 128 * 1024;
// LLM に渡すファイルの合計の上限。README は LLM に渡す分だけを数え、規則だけが読むテストのソースは数えない。
const MAX_TOTAL_CHARS = 60_000;
const MAX_WORKFLOWS = 6;
const MAX_COMPILER_FILES = 2;
const MAX_ISSUE_TEMPLATES = 2;
export const MAX_CONFIG_BYTES = 16 * 1024;

interface PendingRow {
  github_release_id: number;
  plugin_id: string;
  owner: string;
  repo: string;
  tag: string;
  commit_sha: string;
  diff_state: string;
  config_state: string;
  declarations: string | null;
  review_state: string;
  review_attempts: number;
  network_state: string;
  network_hits: string | null;
  notes_hits: string | null;
  doc_hits: string | null;
  network_ready: number;
}

// 通信の検出の結果が届いたか、待つ期限を過ぎた。プレースホルダーには期限の時刻を 1 つ渡す。
const NETWORK_READY = `(NOT ${NETWORK_WAITING} OR r.published_at <= ?)`;

export type ConfigResult =
  | { state: 'missing' }
  | { state: 'invalid' }
  | { state: 'no_declared_assets' }
  | { state: 'ok'; name: string | null; os: string[] | null; declarations: StoredDeclarations };

// .soko-kun/config.json の判定。assetOs は、その版の配布物の OS (ソースの配布物は null)。
export function parseConfig(text: string | 'too_large' | null, assetOs: Array<string | null>): ConfigResult {
  if (text === null) return { state: 'missing' };
  if (text === 'too_large') return { state: 'invalid' };
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return { state: 'invalid' };
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return { state: 'invalid' };
  const { name, os } = body as { name?: unknown; os?: unknown };
  if (name !== undefined && (typeof name !== 'string' || name.trim().length === 0 || name.length > 60)) {
    return { state: 'invalid' };
  }
  if (os !== undefined) {
    const values = OS_VALUES as readonly string[];
    if (
      !Array.isArray(os) ||
      os.length === 0 ||
      !os.every((value) => typeof value === 'string' && values.includes(value))
    ) {
      return { state: 'invalid' };
    }
    if (!assetOs.some((value) => value !== null && os.includes(value))) return { state: 'no_declared_assets' };
  }
  return {
    state: 'ok',
    name: typeof name === 'string' ? name.trim() : null,
    os: Array.isArray(os) ? [...new Set(os as string[])].sort() : null,
    // 申告の4項目の誤りは掲載を止めず、その項目を null にして注意に回す (ADR 0018)。
    declarations: parseDeclarations(body as Record<string, unknown>),
  };
}

export async function runReleaseChecks(env: Env, budget: Budget): Promise<number> {
  if (!budget.canFetch(RELEASE_CHECK_COST) || !budget.canQuery(4)) return 0;
  const now = new Date();
  // 通信の検出の結果を、版の公開から NETWORK_WAIT_MS まで待つ。過ぎたら検出の結果なしでレビューする。
  const networkDeadline = new Date(now.getTime() - NETWORK_WAIT_MS).toISOString();
  budget.takeD1Query();
  const row = await env.DB.prepare(
    `SELECT c.github_release_id, r.plugin_id, p.owner, p.repo, r.tag, r.commit_sha, c.diff_state, c.config_state, c.declarations, c.review_state,
       c.review_attempts, c.network_state, c.network_hits, c.notes_hits, c.doc_hits, ${NETWORK_READY} AS network_ready
     FROM release_checks c JOIN releases r ON r.github_release_id = c.github_release_id JOIN plugins p ON p.id = r.plugin_id
     WHERE c.legacy = 0 AND p.removed = 0 AND c.review_attempts < ? AND (c.diff_state = 'pending'
       OR c.config_state = 'pending'
       OR (c.review_state IN ('pending', 'failed') AND (c.review_wait_until IS NULL OR c.review_wait_until <= ?)
         AND ${NETWORK_READY}))
     ORDER BY r.published_at LIMIT 1`,
  )
    .bind(networkDeadline, MAX_REVIEW_ATTEMPTS, now.toISOString(), networkDeadline)
    .first<PendingRow>();
  if (!row) return 0;

  const github = new GitHubClient(budget, {
    kind: 'app',
    clientId: env.GITHUB_CLIENT_ID,
    clientSecret: env.GITHUB_CLIENT_SECRET,
  });
  try {
    await checkOne(env, budget, github, row);
  } catch (error) {
    // レート制限は試行に数えず、次の起動へ回す。予算の超過も呼び出し元 (runCron) に任せる。
    if (error instanceof GitHubError && error.kind === 'rate_limited') throw error;
    if (!(error instanceof GitHubError)) throw error;
    // それ以外の GitHub の失敗 (403、5xx、422 など) は、試行の回数を進める。unavailable はそのリポジトリだけの恒常的な失敗も含むため、
    // 数えないと同じ版が検査の先頭を占め続ける。上限に達した版は選ばれなくなり、管理者の一覧に残る。
    budget.takeD1Query();
    await env.DB.prepare(
      "UPDATE release_checks SET review_state = 'failed', review_attempts = review_attempts + 1 WHERE github_release_id = ?",
    )
      .bind(row.github_release_id)
      .run();
  }
  return 1;
}

async function checkOne(env: Env, budget: Budget, github: GitHubClient, row: PendingRow): Promise<void> {
  const statements: D1PreparedStatement[] = [];
  const update = (sql: string, ...values: unknown[]) =>
    statements.push(
      env.DB.prepare(`UPDATE release_checks SET ${sql} WHERE github_release_id = ?`).bind(
        ...values,
        row.github_release_id,
      ),
    );

  // 宣言ファイル
  let declarations: StoredDeclarations | null = readDeclarations(row.declarations);
  if (row.config_state === 'pending') {
    budget.takeD1Query();
    const assets = await env.DB.prepare('SELECT name, os FROM assets WHERE release_id = ?')
      .bind(row.github_release_id)
      .all<{ name: string; os: string | null }>();
    const text = await github.getTextFile(
      row.owner,
      row.repo,
      '.soko-kun',
      'config.json',
      row.commit_sha,
      MAX_CONFIG_BYTES,
    );
    // デバッグ用のシンボルの配布物は、対応 OS の表示と同じく、宣言した OS の配布物に数えない。
    const config = parseConfig(
      text,
      assets.results.filter((asset) => !isDebugAsset(asset.name)).map((asset) => asset.os),
    );
    update('config_state = ?', config.state);
    // 版のタグの時点のライセンスを、宣言ファイルと同じ段で判定する。新しい版の行は最初の検査で必ずこの段を通る。
    const license = await licenseAtCommit(github, row.owner, row.repo, row.commit_sha);
    update('license_state = ?, license_spdx = ?', license.state, license.spdx);
    // 申告は版ごとに保存し、掲載中の版の値を表示する。同じ起動のレビューにもこの値を渡す。
    declarations = config.state === 'ok' ? config.declarations : null;
    update('declarations = ?', declarations ? JSON.stringify(declarations) : null);
    // 表示名と対応 OS も版ごとに保存し、掲載中の版の値を表示する。plugins の列に書くと、
    // 確認待ちや条件を満たさない新しい版の値が、掲載中の版の表示に出るため (8fh)。
    update(
      'display_name = ?, declared_os = ?',
      config.state === 'ok' ? config.name : null,
      config.state === 'ok' && config.os ? JSON.stringify(config.os) : null,
    );
  }

  // 差分の起点は、その時点の掲載対象のリリース。掲載中の版が無ければ、差分の検査を当てない。
  // タグのコミットが既定のブランチにあるかは、掲載中の版の有無にかかわらず確かめる。
  // 差分も位置の判定も、タグの名前ではなく、証明と結び付いた記録済みのコミットで比べる。タグと同じ名前のブランチで判定を変えられないようにするため。
  let diff: string | null = null;
  if (row.diff_state === 'pending' || row.review_state !== 'done') {
    budget.takeD1Query();
    const view = await getPluginViewByInternalId(env, row.plugin_id);
    const base = view?.listedRelease ?? null;
    try {
      const hits: DiffHit[] = [];
      let compared = false;
      if (base && base.tag !== row.tag) {
        const result = await github.getCompareDiff(row.owner, row.repo, base.commitSha, row.commit_sha, MAX_DIFF_CHARS);
        diff = result.text;
        hits.push(...checkDiff(result.text, result.truncated, row.owner, row.repo));
        compared = true;
      }
      if (row.diff_state === 'pending') {
        if ((await github.getTagAncestry(row.owner, row.repo, row.commit_sha)) === 'outside') {
          hits.push({ rule: 'tag-not-on-default-branch' });
        }
        const state = hits.length > 0 ? 'held' : compared ? 'passed' : 'skipped';
        update('diff_state = ?, diff_hits = ?', state, JSON.stringify(hits));
      }
    } catch (error) {
      // 予算の超過を差分の失敗として記録しない。打ち切って次の起動でやり直す。
      if (error instanceof BudgetExceededError) throw error;
      if (error instanceof GitHubError && (error.kind === 'rate_limited' || error.kind === 'unavailable')) throw error;
      if (row.diff_state === 'pending') update('diff_state = ?', 'error');
    }
  }

  // LLM のレビュー
  // 通信の検出の結果を待つ間は、宣言ファイルと差分の検査だけを進める。
  if (row.review_state !== 'done' && row.network_ready === 1) {
    const input = await collectReviewFiles(github, row.owner, row.repo, row.commit_sha);
    input.network = row.network_state === 'done' ? readNetworkScan(row.network_hits) : null;
    // リリースノートは同期の時点で照合してある。照合していない版 (この仕組みより前の版) は未設定のままにする。
    input.releaseNotesHits = readReleaseNotesHits(row.notes_hits);
    input.docScan = docScanForReview(row.network_state, row.doc_hits);
    input.declarations = declarations;
    const outcome = await reviewRepository(env, budget, `${row.owner}/${row.repo}`, input, diff);
    if (outcome.kind === 'done') {
      const findings = outcome.findings;
      const serious = findings.filter((finding) => finding.serious).length;
      update(
        "review_state = 'done', review_attempts = review_attempts + 1, review_json = ?, review_serious = ?, reviewed_at = ?",
        JSON.stringify({ findings, unreadFiles: input.unreadFiles }),
        serious,
        new Date().toISOString(),
      );
    } else if (outcome.kind === 'quota') {
      update('review_wait_until = ?', quotaRetryAt());
    } else if (outcome.kind === 'failed') {
      update("review_state = 'failed', review_attempts = review_attempts + 1");
    }
  }

  if (statements.length > 0) {
    budget.takeD1Query();
    await env.DB.batch(statements);
  }
}

// レビューに渡す README 以外の文書の照合の結果。文書は通信の検出と同じ結果で届く。
// レビューの時点で検出が済んでいない版 (期限切れか、error のまま試行を使い切った版) は 'missing' とし、規則が重大にする。
// 検出を入れる前の版 (skipped) と、文書の照合を入れる前に検出した版 (done で doc_hits が NULL) は照合していないものとする。
export function docScanForReview(networkState: string, docHits: string | null): RepositorySnapshot['docScan'] {
  if (networkState === 'done') return readDocScan(docHits) ?? undefined;
  if (networkState === 'skipped') return undefined;
  return 'missing';
}

export type CollectedFiles = RepositorySnapshot;

// ファイルの一覧から、規則と LLM が読むファイルを決めて取得する。一覧に無いファイルは取得しない。
// 既定のブランチの名前を呼び出し側が持っていれば defaultBranch に渡す。渡さなければリポジトリを取得して得る。
export async function collectReviewFiles(
  github: GitHubClient,
  owner: string,
  repo: string,
  ref: string,
  defaultBranch?: string,
): Promise<CollectedFiles> {
  const tree = await github.getTree(owner, repo, ref);
  // 一覧を得られないときは、ファイルの有無を判定できないものとして扱う。
  const paths = tree?.paths ?? [];
  const truncated = tree === null || tree.truncated;
  const files: CollectedFiles['files'] = [];
  const unreadFiles: string[] = [];
  let total = 0;
  // 取得できなかったときは 'unread' を返す。取得の関数が受け付けない文字を含むパスも、読まずに未読とする。
  const read = async (path: string, maxBytes: number): Promise<string | null | 'unread'> => {
    const slash = path.lastIndexOf('/');
    try {
      const text = await github.getTextFile(
        owner,
        repo,
        slash < 0 ? '' : path.slice(0, slash),
        path.slice(slash + 1),
        ref,
        maxBytes,
      );
      return text === 'too_large' ? 'unread' : text;
    } catch (error) {
      if (error instanceof GitHubError || error instanceof BudgetExceededError) throw error;
      return 'unread';
    }
  };
  const fetch = async (path: string) => {
    const text = await read(path, MAX_FILE_BYTES);
    if (text === null) return;
    if (text === 'unread' || total + text.length > MAX_TOTAL_CHARS) {
      unreadFiles.push(path);
      return;
    }
    total += text.length;
    files.push({ path, content: text });
  };
  // README は GitHub がリポジトリの画面に表示するものを最初に取得する。名前を変えた README と、先に読むファイルで
  // 合計の上限を使い切ることで、README の照合を逃れられないようにするため。合計には LLM に渡す分だけを数える。
  let readmePath: string | null = null;
  let readmeUnread = false;
  try {
    const readme = await github.getReadmeAt(owner, repo, ref, MAX_README_BYTES);
    if (readme === 'too_large') readmeUnread = true;
    else if (readme) {
      readmePath = readme.path;
      files.push(readme);
      total += Math.min(readme.content.length, MAX_LLM_README_CHARS);
    }
  } catch (error) {
    if (error instanceof GitHubError || error instanceof BudgetExceededError) throw error;
    readmeUnread = true;
  }
  if (readmeUnread) unreadFiles.push('README');
  const plan = reviewFilePlan(paths);
  for (const path of plan.fetch) await fetch(path);
  unreadFiles.push(...plan.skipped);
  // テストのソースは、テストの本体から #include "..." をたどって読む。libobs の初期化は補助のヘッダーに置かれることが多いため。
  // 規則だけが読み、LLM に渡す合計に数えない。読まなかった候補は未読に数えない (判定の材料の候補にすぎないため)。
  const candidates = testSources(paths);
  const queue: string[] = [];
  const seen = new Set<string>();
  let fetchedSources = 0;
  while (fetchedSources < MAX_TEST_SOURCES) {
    const next = queue.shift() ?? candidates.find((path) => !seen.has(path));
    if (next === undefined) break;
    if (seen.has(next)) continue;
    seen.add(next);
    fetchedSources += 1;
    const text = await read(next, MAX_FILE_BYTES);
    if (text === null || text === 'unread') continue;
    files.push({ path: next, content: text });
    queue.push(...localIncludes(next, text, paths).filter((path) => !seen.has(path)));
  }
  let branchRules: CollectedFiles['branchRules'];
  try {
    const branch = defaultBranch ?? (await github.getRepo(owner, repo)).default_branch;
    branchRules =
      typeof branch === 'string' && branch !== ''
        ? { readable: true, ...(await github.getBranchRules(owner, repo, branch)) }
        : { readable: false };
  } catch (error) {
    if (error instanceof BudgetExceededError) throw error;
    if (error instanceof GitHubError && (error.kind === 'rate_limited' || error.kind === 'unavailable')) throw error;
    branchRules = { readable: false };
  }
  return { paths, truncated, files, unreadFiles, branchRules, readmePath, readmeUnread };
}

// 取得するファイルの順番と、上限で読まないファイル。上限は REVIEW_FILES_COST の内訳に合わせる。
export function reviewFilePlan(paths: string[]): { fetch: string[]; skipped: string[] } {
  const sorted = [...paths].sort();
  const workflows = sorted.filter((path) => /^\.github\/workflows\/[^/]+\.ya?ml$/i.test(path));
  // テンプレートの config.yml はテンプレートの選び方の設定で、中身ではないため読まない。
  const templates = sorted.filter(
    (path) => /^\.github\/ISSUE_TEMPLATE\/[^/]+\.(md|ya?ml)$/i.test(path) && !/\/config\.ya?ml$/i.test(path),
  );
  // ビルドの設定は、パスに compiler を含む cmake のファイルを windows から順に読む。
  const compiler = sorted
    .filter((path) => /^cmake\/.*compiler[^/]*\.cmake$/i.test(path))
    .sort((a, b) => Number(!a.includes('windows')) - Number(!b.includes('windows')));
  const first = (candidates: string[]) => candidates.filter((path) => paths.includes(path)).slice(0, 1);
  // README は collectReviewFiles が GitHub の README の API で先に取得するため、ここには含めない。
  const fetch = [
    ...workflows.slice(0, MAX_WORKFLOWS),
    ...first(['CMakeLists.txt']),
    ...compiler.slice(0, MAX_COMPILER_FILES),
    ...first(['vcpkg.json']),
    ...first(['CONTRIBUTING.md', '.github/CONTRIBUTING.md']),
    ...first(['.github/PULL_REQUEST_TEMPLATE.md', '.github/pull_request_template.md']),
    ...templates.slice(0, MAX_ISSUE_TEMPLATES),
  ];
  const skipped = [
    ...workflows.slice(MAX_WORKFLOWS),
    ...compiler.slice(MAX_COMPILER_FILES),
    ...templates.slice(MAX_ISSUE_TEMPLATES),
  ];
  return { fetch, skipped };
}

// 規則の判定、事実の計算、LLM の呼び出し、結果のまとめを行う。新しい版の検査、確認のモード、手元の確認が同じ関数を呼ぶ。
export async function reviewRepository(
  env: Env,
  budget: Budget,
  repository: string,
  collected: CollectedFiles,
  diff: string | null,
): Promise<ReviewOutcome> {
  // テストの環境には Workers AI が無い。レビューできない版は失敗として記録し、管理者の判断に回る。
  if (!env.AI) return { kind: 'failed' };
  const ruled = judgeByRules(collected);
  budget.takeSubrequest();
  try {
    const review = await runReview(
      env.AI,
      {
        repository,
        files: llmFiles(collected),
        unreadFiles: collected.unreadFiles,
        facts: computeFacts(collected, ruled),
        criteria: llmCriteriaFor(collected),
        sourceFiles: networkFiles(collected),
        diff,
      },
      env.AI_GATEWAY_ID,
    );
    return review ? { kind: 'done', findings: mergeFindings(ruled, review.findings) } : { kind: 'failed' };
  } catch (error) {
    const outcome = classifyAiError(error);
    // 例外の形は本番で確かめる (3036 を binding で受けた実例はまだ無い)。
    console.log(JSON.stringify({ event: 'review_error', outcome: outcome.kind, message: String(error).slice(0, 200) }));
    return outcome;
  }
}

export type ReviewOutcome =
  | { kind: 'done'; findings: Finding[] }
  | { kind: 'failed' }
  // AI Gateway の支出の上限 (2045) か無料枠の不足 (4006 か 3036)。試行に数えず、quotaRetryAt の時刻まで待つ。
  // Workers Paid では主に 2045 で、無料枠の不足は Workers Free で起きる (ADR 0017)。
  | { kind: 'quota' }
  // 一時的な混雑 (3040)。試行に数えず、次の起動でやり直す。
  | { kind: 'busy' };

// Workers AI の例外のメッセージ (AiError: <コード>: <説明>) からコードを取り出して分ける。
// 無料枠の不足は、2026-11-13 に binding で実際に受けた例外が 4006 だった。公式の文書の表は 3036 と書くため、両方を見る。
// 2045 は AI Gateway の支出の上限で断られたときのコード (2026-11-15 の実例: AiGatewayError: 2045: Spend limit exceeded ...)。
// 上限の期間が過ぎれば通るため、無料枠の不足と同じく待つ。
// コードを取り出せない例外は、今までどおり失敗として数える。外れても前の版の掲載が続き、管理者の確認に回るだけで済むため。
const QUOTA_CODES = new Set(['4006', '3036', '2045']);

export function classifyAiError(error: unknown): ReviewOutcome {
  const code = /\b(\d{4}):/.exec(String(error))?.[1];
  if (code && QUOTA_CODES.has(code)) return { kind: 'quota' };
  if (code === '3040') return { kind: 'busy' };
  return { kind: 'failed' };
}

// 無料枠の不足のあと、次にレビューを試す時刻。
// 公式の文書は 00:00 UTC に戻ると書くが、2026-11-14 には 00:00 UTC を過ぎても不足と返り続けた
// (docs/design/scanning.md の順序 7)。戻る時刻を決め打ちせず、1 時間ごとにやり直す。失敗した呼び出しは Neurons を使わない。
const QUOTA_RETRY_MS = 60 * 60 * 1000;

export function quotaRetryAt(now = new Date()): string {
  return new Date(now.getTime() + QUOTA_RETRY_MS).toISOString();
}
