import { applyD1Migrations, env, reset } from 'cloudflare:test';
import { setupNetwork } from '@msw/cloudflare';
import { HttpNetworkFrame } from 'msw/experimental';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';

export const network = setupNetwork();

beforeAll(() => {
  network.configure({
    // 未定義の外部呼び出しは、実ネットワークへ通さずに失敗させる。
    // 'error' の戦略は、パスの末尾が .json や .md などの要求を静的な資産とみなして外へ通すため、関数で受ける。
    onUnhandledFrame: ({ frame }) => {
      // msw は、投げられた Response でその要求を終える。普通の Error では要求が止まらない。
      // Response.error() は、fetch をネットワークの失敗として reject させる。
      if (frame instanceof HttpNetworkFrame) throw Response.error();
      throw new Error('モックの無い WebSocket の接続');
    },
  });
  network.enable();
});

beforeEach(async () => {
  // D1 と KV はテスト間で共有されるため、各テストの前に消してからマイグレーションを当て直す。
  await reset();
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
});

afterEach(() => {
  network.resetHandlers();
});

afterAll(() => {
  network.disable();
});
