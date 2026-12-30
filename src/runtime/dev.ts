/******************************** 开发期提示 ********************************/

const warned = new Set<string>();

/**
 * 只在开发环境提示一次，避免宿主生产控制台被刷屏。
 */
export function warnOnce(scope: string, message: string) {
  if (!import.meta.env?.DEV || warned.has(scope)) return;
  warned.add(scope);
  console.warn(`[disguise-ui] ${message}`);
}
