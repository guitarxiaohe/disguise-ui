import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createServer } from 'vite';

/**
 * 并行跑测试时，共用 `node_modules/.vite` 会触发依赖预构建的 ENOTEMPTY 竞态，
 * 默认端口上的 HMR WebSocket 也会互相抢占，所以统一关掉 hmr 并给每个用例文件独立缓存目录。
 */
export async function createTestServer(name, options = {}) {
  const { server, ...rest } = options;
  return createServer({
    ...rest,
    cacheDir: join(tmpdir(), 'disguise-ui-tests', name),
    server: { middlewareMode: true, hmr: false, ...server },
  });
}
