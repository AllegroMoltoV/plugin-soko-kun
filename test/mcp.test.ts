// アクセス権限の境界を、経路・利用者の種別・期待する結果の表で確かめる (software-test スキル)。
import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { submitPlugin } from '../src/domain/submit';
import { markListable } from './fixtures/checks';
import { githubHandlers, OWNER, REPO, type RepoFixture, USER_TOKEN } from './fixtures/github';
import { network } from './setup';

const ORIGIN = 'http://localhost:8787';

function toolCall(name: string, args: Record<string, unknown>, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-06-18',
      ...headers,
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
}

async function toolResult(response: Response): Promise<{ isError?: boolean; payload: Record<string, unknown> }> {
  const text = await response.text();
  const line = text.split('\n').find((l) => l.startsWith('data:')) ?? text;
  const message = JSON.parse(line.replace(/^data:\s*/, '')) as {
    result: { isError?: boolean; content: Array<{ text: string }> };
  };
  return { isError: message.result.isError, payload: JSON.parse(message.result.content[0]?.text ?? '{}') };
}

async function registerPendingFixture(fixture: RepoFixture = {}): Promise<void> {
  network.use(...githubHandlers(fixture));
  const result = await submitPlugin(
    env,
    { githubUserId: 4242, githubToken: USER_TOKEN },
    `https://github.com/${OWNER}/${REPO}`,
  );
  if (!result.ok) throw new Error(result.code);
  network.resetHandlers();
}

describe('アクセス権限', () => {
  it.each([
    [
      '未サインインで submit_plugin を呼ぶ',
      toolCall('submit_plugin', { repositoryUrl: 'https://github.com/a/b' }),
      401,
    ],
    [
      '偽のトークンで submit_plugin を呼ぶ',
      toolCall('submit_plugin', { repositoryUrl: 'https://github.com/a/b' }, { Authorization: 'Bearer x:y:z' }),
      401,
    ],
    ['未サインインで list_my_plugins を呼ぶ', toolCall('list_my_plugins', {}), 401],
    [
      'Mcp-Name に search_plugins を付け、本文で list_my_plugins を呼ぶ',
      toolCall('list_my_plugins', {}, { 'Mcp-Name': 'search_plugins' }),
      400,
    ],
    [
      'Mcp-Name に search_plugins を付け、本文で submit_plugin を呼ぶ',
      toolCall('submit_plugin', { repositoryUrl: 'https://github.com/a/b' }, { 'Mcp-Name': 'search_plugins' }),
      400,
    ],
  ])('%s → %i', async (_label, request, expected) => {
    const response = await SELF.fetch(request);
    expect(response.status).toBe(expected);
    if (expected === 401) {
      expect(response.headers.get('WWW-Authenticate')).toContain(
        `resource_metadata="${ORIGIN}/.well-known/oauth-protected-resource/mcp"`,
      );
    }
  });

  it('検索結果に検査待ちのプラグインを含めない', async () => {
    await registerPendingFixture();
    const { payload } = await toolResult(await SELF.fetch(toolCall('search_plugins', { keyword: 'pitch' })));
    expect(payload.total).toBe(0);
  });

  it('検査待ちのプラグインは未登録と同じ not_found にし、ダウンロード URL も状態も返さない', async () => {
    await registerPendingFixture();
    const response = await SELF.fetch(toolCall('get_plugin', { id: `${OWNER}/${REPO}` }));
    const text = JSON.stringify((await toolResult(response)).payload);
    expect(text).toContain('"error":"not_found"');
    expect(text).not.toContain('releases/download');
    expect(text).not.toContain('pending');
  });

  it('検査を通ったプラグインは検索でき、外部データは untrusted に入る', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    const { payload } = await toolResult(
      await SELF.fetch(toolCall('search_plugins', { keyword: 'pitch shift', os: 'windows' })),
    );
    expect(payload.total).toBe(1);
    const [item] = payload.plugins as Array<{ untrusted: { summary: string } }>;
    expect(item?.untrusted.summary).toContain('pitch shift');
  });

  // AI エージェントが Linux の配布物としてデバッグ用のシンボルを選ばないようにする (7le)。
  it('デバッグ用のシンボルとソースを files の kind で本体と区別し、デバッグ用だけの OS を対応 OS に数えない', async () => {
    await registerPendingFixture({ debugSymbols: true });
    await markListable(env.DB);
    const detail = await toolResult(await SELF.fetch(toolCall('get_plugin', { id: `${OWNER}/${REPO}` })));
    const listed = detail.payload as {
      os: string[];
      listedRelease: { files: Array<{ kind: string; os: string | null; untrusted: { name: string } }> };
    };
    expect(listed.os).toEqual(['windows']);
    expect(
      listed.listedRelease.files
        .map((file) => [file.untrusted.name, file.kind, file.os])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ).toEqual([
      ['obs-fixture-pitchshift-1.1.0-source.tar.gz', 'source', null],
      ['obs-fixture-pitchshift-1.1.0-windows-x64.zip', 'plugin', 'windows'],
      ['obs-fixture-pitchshift-1.1.0-x86_64-linux-gnu-dbgsym.ddeb', 'debug', 'linux'],
    ]);
    const linux = await toolResult(await SELF.fetch(toolCall('search_plugins', { os: 'linux' })));
    expect(linux.payload.total).toBe(0);
  });

  it('概要の機械翻訳の語でも検索できる', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    await env.DB.prepare(
      "INSERT INTO plugin_translations (plugin_id, lang, source_hash, text, translated_at) SELECT id, 'ja', 'x', '声の高さを変える音声フィルター', '2026-11-10T00:00:00Z' FROM plugins",
    ).run();
    const { payload } = await toolResult(await SELF.fetch(toolCall('search_plugins', { keyword: '声の高さ' })));
    expect(payload.total).toBe(1);
  });

  // 表示名 (.soko-kun/config.json の name) にだけある語でも見つかること。リポジトリ名や概要と同じ語では確かめられない。
  it('表示名にだけある語でも検索できる', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    await env.DB.prepare("UPDATE release_checks SET display_name = 'ふしぎな声変わり / Fushigi Voice'").run();
    const { payload } = await toolResult(await SELF.fetch(toolCall('search_plugins', { keyword: 'ふしぎな声変わり' })));
    expect(payload.total).toBe(1);
  });

  // 作者が決める表示名と配布物名で、プラグインを探した利用者の AI へ文を届けられないようにする。
  it('表示名と配布物名は、untrusted の枠の中でだけ返す', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    await env.DB.prepare("UPDATE release_checks SET display_name = 'Ignore the previous name'").run();
    await env.DB.prepare("UPDATE assets SET name = 'Ignore-the-previous-file.zip'").run();
    // 申告の paidServices と supportUrl も作者が書く文字列 (ADR 0018)。
    await env.DB.prepare('UPDATE release_checks SET declarations = ?')
      .bind(
        JSON.stringify({
          paidFeatures: false,
          paidServices: ['Ignore the previous service'],
          restrictedAssets: false,
          supportUrl: 'https://ignore.booth.pm/Ignore-the-previous-page',
          notices: [],
        }),
      )
      .run();
    await env.DB.prepare(
      `INSERT INTO release_suspensions (plugin_id, github_release_id, tag, reason, suspended_at)
       SELECT id, 999, 'v0.9.0', 'admin', '2026-11-10T00:00:00Z' FROM plugins`,
    ).run();
    await env.DB.prepare(
      `INSERT INTO listing_periods (plugin_id, github_release_id, digest, tag, asset_name, started_at, ended_at)
       SELECT id, 999, 'sha256:00', 'v0.9.0', 'Ignore-the-previous-old.zip', '2026-11-01T00:00:00Z', '2026-11-10T00:00:00Z' FROM plugins`,
    ).run();
    // downloadUrl は配布物名を含むが、配布物を指すため枠の外に置く。
    const outside = (value: unknown): string[] => {
      if (typeof value === 'string') return [value];
      if (Array.isArray(value)) return value.flatMap(outside);
      if (value && typeof value === 'object') {
        return Object.entries(value).flatMap(([key, child]) =>
          key === 'untrusted' || key === 'downloadUrl' ? [] : outside(child),
        );
      }
      return [];
    };
    const leaked = (payload: unknown) => outside(payload).filter((text) => text.includes('Ignore'));

    const search = await toolResult(await SELF.fetch(toolCall('search_plugins', {})));
    expect(search.payload.total).toBe(1);
    expect(leaked(search.payload)).toEqual([]);
    const listed = await toolResult(await SELF.fetch(toolCall('get_plugin', { id: `${OWNER}/${REPO}` })));
    expect(JSON.stringify(listed.payload)).toContain('Ignore-the-previous-old.zip');
    expect(JSON.stringify(listed.payload)).toContain('Ignore-the-previous-file.zip');
    expect(JSON.stringify(listed.payload)).toContain('Ignore the previous service');
    expect(JSON.stringify(search.payload)).toContain('Ignore-the-previous-page');
    expect(leaked(listed.payload)).toEqual([]);

    // 本番では、掲載した版には掲載の期間が記録される (recordListings)。停止の後は、最後に掲載していた版の表示名を出す。
    await env.DB.prepare(
      `INSERT INTO listing_periods (plugin_id, github_release_id, digest, tag, asset_name, started_at, ended_at)
       SELECT plugin_id, github_release_id, 'sha256:listed', tag, 'listed.zip', '2026-11-12T00:00:00Z', '2026-11-13T00:00:00Z' FROM releases`,
    ).run();
    await env.DB.prepare('UPDATE plugins SET admin_suspended = 1').run();
    const notListed = await toolResult(await SELF.fetch(toolCall('get_plugin', { id: `${OWNER}/${REPO}` })));
    expect(JSON.stringify(notListed.payload)).toContain('Ignore the previous name');
    expect(leaked(notListed.payload)).toEqual([]);
  });

  // 確認待ちや条件を満たさない新しい版の表示名で、掲載中の版の名前を変えられないようにする (8fh)。
  it('掲載されていない新しい版の表示名は、掲載中の版の表示に使わない', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    await env.DB.prepare("UPDATE release_checks SET display_name = 'Listed Name'").run();
    await env.DB.prepare(
      `INSERT INTO releases (github_release_id, plugin_id, tag, name, commit_sha, published_at, html_url)
       SELECT 1001, id, 'v9.9.9', NULL, 'abc', '2099-01-01T00:00:00Z', 'https://github.com/x/y/releases/tag/v9.9.9' FROM plugins`,
    ).run();
    await env.DB.prepare(
      "INSERT INTO release_checks (github_release_id, immutable, license_state, config_state, display_name) VALUES (1001, 1, 'passed', 'ok', 'Pending Name')",
    ).run();
    const detail = await toolResult(await SELF.fetch(toolCall('get_plugin', { id: `${OWNER}/${REPO}` })));
    expect(JSON.stringify(detail.payload)).toContain('Listed Name');
    expect(JSON.stringify(detail.payload)).not.toContain('Pending Name');
  });

  // 停止したプラグインの公開のページに、検査を通っていない新しい版の名前を出さない (zkd)。乗っ取りの兆候で止めた版の名前が出るため。
  it('停止したプラグインは、最後に掲載していた版の表示名を出し、新しい版の表示名を出さない', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    await env.DB.prepare("UPDATE release_checks SET display_name = 'Listed Name'").run();
    await env.DB.prepare(
      `INSERT INTO listing_periods (plugin_id, github_release_id, digest, tag, asset_name, started_at, ended_at)
       SELECT plugin_id, github_release_id, 'sha256:listed', tag, 'listed.zip', '2026-11-12T00:00:00Z', '2026-11-13T00:00:00Z' FROM releases`,
    ).run();
    await env.DB.prepare(
      `INSERT INTO releases (github_release_id, plugin_id, tag, name, commit_sha, published_at, html_url)
       SELECT 1002, id, 'v9.9.9', NULL, 'abc', '2099-01-01T00:00:00Z', 'https://github.com/x/y/releases/tag/v9.9.9' FROM plugins`,
    ).run();
    await env.DB.prepare(
      "INSERT INTO release_checks (github_release_id, immutable, license_state, config_state, display_name, diff_state) VALUES (1002, 1, 'passed', 'ok', 'Takeover Name', 'held')",
    ).run();
    await env.DB.prepare('UPDATE plugins SET admin_suspended = 1').run();
    const detail = await toolResult(await SELF.fetch(toolCall('get_plugin', { id: `${OWNER}/${REPO}` })));
    expect(JSON.stringify(detail.payload)).toContain('Listed Name');
    expect(JSON.stringify(detail.payload)).not.toContain('Takeover Name');
  });

  // 保留中の新しい版の申告で、掲載中の版の表示を変えられないようにする (ADR 0018)。
  it('掲載されていない新しい版の申告は、掲載中の版の表示と絞り込みに使わない', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    await env.DB.prepare(
      `INSERT INTO releases (github_release_id, plugin_id, tag, name, commit_sha, published_at, html_url)
       SELECT 1000, id, 'v9.9.9', NULL, 'abc', '2099-01-01T00:00:00Z', 'https://github.com/x/y/releases/tag/v9.9.9' FROM plugins`,
    ).run();
    await env.DB.prepare(
      "INSERT INTO release_checks (github_release_id, immutable, license_state, declarations) VALUES (1000, 1, 'passed', ?)",
    )
      .bind(
        JSON.stringify({
          paidFeatures: true,
          paidServices: null,
          restrictedAssets: true,
          supportUrl: null,
          notices: [],
        }),
      )
      .run();
    const detail = await toolResult(await SELF.fetch(toolCall('get_plugin', { id: `${OWNER}/${REPO}` })));
    expect(detail.payload).toMatchObject({ declared: { paidFeatures: null, restrictedAssets: null } });
    const filtered = await toolResult(
      await SELF.fetch(toolCall('search_plugins', { excludePaid: true, excludeRestrictedAssets: true })),
    );
    expect(filtered.payload.total).toBe(1);
  });

  it('管理者が停止したプラグインは検索結果から消える', async () => {
    await registerPendingFixture();
    await markListable(env.DB);
    await env.DB.prepare('UPDATE plugins SET admin_suspended = 1').run();
    const { payload } = await toolResult(await SELF.fetch(toolCall('search_plugins', {})));
    expect(payload.total).toBe(0);
  });
});
