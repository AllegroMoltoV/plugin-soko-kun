// 旧いドメインからの転送と、旧い URL の MCP に足す移行の案内 (8hp)。
import { env, SELF } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import type { Env } from '../src/env';
import { legacyRedirect } from '../src/legacy';

const ORIGIN = 'http://localhost:8787';
const NEW_ORIGIN = 'https://soko-kun.a11v.dev';
const OLD = 'https://soko-kun.allegromoltov.jp';

const withLegacy = (legacyHosts: string) =>
  ({ ...env, ORIGIN: NEW_ORIGIN, LEGACY_HOSTS: legacyHosts }) as unknown as Env;

describe('旧いドメインの転送', () => {
  it('旧いホストへの要求を、同じパスとクエリのまま ORIGIN へ 308 で転送する', () => {
    for (const method of ['GET', 'POST']) {
      const response = legacyRedirect(
        new Request(`${OLD}/plugins/a/b?lang=ja`, { method }),
        withLegacy('soko-kun.allegromoltov.jp'),
      );
      expect(response?.status).toBe(308);
      expect(response?.headers.get('Location')).toBe(`${NEW_ORIGIN}/plugins/a/b?lang=ja`);
    }
    expect(legacyRedirect(new Request(`${OLD}/og.png`), withLegacy('soko-kun.allegromoltov.jp'))?.status).toBe(308);
  });

  it('/mcp の転送にだけ、旧い URL から来た印を付ける', () => {
    const response = legacyRedirect(
      new Request(`${OLD}/mcp`, { method: 'POST' }),
      withLegacy('soko-kun.allegromoltov.jp'),
    );
    expect(response?.headers.get('Location')).toBe(`${NEW_ORIGIN}/mcp?moved_from=legacy`);
  });

  it('証明の検証の受け口は転送しない', () => {
    expect(
      legacyRedirect(new Request(`${OLD}/internal/attestations/pending`), withLegacy('soko-kun.allegromoltov.jp')),
    ).toBeNull();
  });

  it('LEGACY_HOSTS が空のときと、旧いホスト以外への要求は転送しない', () => {
    expect(legacyRedirect(new Request(`${OLD}/`), withLegacy(''))).toBeNull();
    expect(legacyRedirect(new Request(`${NEW_ORIGIN}/`), withLegacy('soko-kun.allegromoltov.jp'))).toBeNull();
  });

  // パスを URL として解釈させると、//evil.example のようなパスで ORIGIN の外へ転送できてしまう。
  it('// で始まるパスでも ORIGIN の外へ転送しない', () => {
    const response = legacyRedirect(new Request(`${OLD}//evil.example/x`), withLegacy('soko-kun.allegromoltov.jp'));
    expect(new URL(response?.headers.get('Location') ?? '').host).toBe('soko-kun.a11v.dev');
  });

  it('Worker を先に通す静的アセットを、これまでどおりのヘッダーで返す', async () => {
    const response = await SELF.fetch(`${ORIGIN}/og.png`);
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('image/png');
    // public/_headers の指定が、Worker から返す経路でも付く。
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=86400');
    expect(response.headers.get('X-Content-Type-Options')).toBe('nosniff');
    await response.arrayBuffer();
  });
});

function rpc(method: string, params: Record<string, unknown>, query = ''): Request {
  return new Request(`${ORIGIN}/mcp${query}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': '2025-06-18',
    },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
}

async function result(response: Response): Promise<Record<string, unknown>> {
  const text = await response.text();
  const line = text.split('\n').find((l) => l.startsWith('data:')) ?? text;
  return (JSON.parse(line.replace(/^data:\s*/, '')) as { result: Record<string, unknown> }).result;
}

const initialize = (query = '') =>
  rpc(
    'initialize',
    { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } },
    query,
  );

describe('旧い URL の MCP に足す移行の案内', () => {
  // 作者のツールが一覧から消えた AI エージェントにも届くよう、instructions・公開のツールの説明・応答のすべてに載せる。
  it('旧い URL から来た要求には、instructions・ツールの説明・応答に案内を足す', async () => {
    const init = await result(await SELF.fetch(initialize('?moved_from=legacy')));
    expect(String(init.instructions)).toContain(`moved to ${ORIGIN}/mcp`);

    const list = await result(await SELF.fetch(rpc('tools/list', {}, '?moved_from=legacy')));
    const tools = list.tools as Array<{ name: string; description: string }>;
    for (const name of ['search_plugins', 'get_plugin']) {
      expect(tools.find((tool) => tool.name === name)?.description).toContain(`moved to ${ORIGIN}/mcp`);
    }

    const call = await result(
      await SELF.fetch(rpc('tools/call', { name: 'search_plugins', arguments: {} }, '?moved_from=legacy')),
    );
    const payload = JSON.parse((call.content as Array<{ text: string }>)[0]?.text ?? '{}') as { notice?: string };
    expect(payload.notice).toContain(`claude mcp add --transport http plugin-soko-kun ${ORIGIN}/mcp`);
  });

  it('印の無い要求には案内を足さない', async () => {
    const init = await result(await SELF.fetch(initialize()));
    expect(String(init.instructions)).not.toContain('NOTICE');
    const list = await result(await SELF.fetch(rpc('tools/list', {})));
    for (const tool of list.tools as Array<{ description: string }>) {
      expect(tool.description).not.toContain('NOTICE');
    }
    const call = await result(await SELF.fetch(rpc('tools/call', { name: 'search_plugins', arguments: {} })));
    const payload = JSON.parse((call.content as Array<{ text: string }>)[0]?.text ?? '{}') as Record<string, unknown>;
    expect(payload).not.toHaveProperty('notice');
  });
});
