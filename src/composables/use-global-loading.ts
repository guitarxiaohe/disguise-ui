import type { LoadingInstance, LoadingOptions } from 'element-plus';

import { toValue } from 'vue';

import { ElLoading } from 'element-plus';

/**
 * 全屏加载。Element Plus 的 ElLoading.service 在 fullscreen 下复用同一个实例，
 * 谁先 close 谁生效，嵌套或并发调用会提前关掉遮罩，这里用引用计数兜住。
 */
let instance: LoadingInstance | undefined;
let depth = 0;

export interface GlobalLoadingHandle {
  close: () => void;
}

export function openGlobalLoading(
  options?: LoadingOptions,
): GlobalLoadingHandle {
  depth += 1;
  if (!instance) {
    instance = ElLoading.service({ fullscreen: true, lock: true, ...options });
  } else if (options?.text) {
    instance.setText(toValue(options.text));
  }
  return {
    close: closeGlobalLoading,
  };
}

function closeGlobalLoading() {
  depth = Math.max(0, depth - 1);
  if (depth === 0) {
    instance?.close();
    instance = undefined;
  }
}

/** 包一层全屏加载执行异步任务，结束后必定关闭 */
export async function withGlobalLoading<T>(
  task: () => Promise<T>,
  options?: LoadingOptions,
): Promise<T> {
  const loading = openGlobalLoading(options);
  try {
    return await task();
  } finally {
    loading.close();
  }
}
