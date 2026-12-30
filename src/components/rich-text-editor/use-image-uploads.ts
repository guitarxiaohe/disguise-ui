import type { MaybeRefOrGetter } from 'vue';

import { computed, onScopeDispose, reactive, ref, toValue } from 'vue';

import { uploadFileApi } from '@/runtime/upload';

export interface ImageUploadItem {
  id: number;
  name: string;
  status: 'queued' | 'uploading' | 'success' | 'error' | 'cancelled';
  /** null 表示宿主尚未回传上传进度。 */
  progress: number | null;
  error: string;
}

export type ImageUploadOptions = {
  /** 同时在途的上传数量，默认 3。 */
  concurrency?: MaybeRefOrGetter<number>;
  /** OSS 保存目录，默认 rich-text。 */
  baseFolder?: MaybeRefOrGetter<string>;
};

type UploadCallbacks = {
  onUploaded: (url: string, item: ImageUploadItem, retry: boolean) => void;
  onError: (error: unknown, item: ImageUploadItem) => void;
};
type UploadTask = UploadCallbacks & {
  file: File | null;
  item: ImageUploadItem;
  retry?: boolean;
};

const DEFAULT_CONCURRENCY = 3;
const DEFAULT_BASE_FOLDER = 'rich-text';

export function useImageUploads(options: ImageUploadOptions = {}) {
  const items = ref<ImageUploadItem[]>([]);
  const visible = ref(false);
  const uploading = computed(
    () =>
      items.value.filter(
        (item) => item.status === 'queued' || item.status === 'uploading',
      ).length,
  );
  const tasks = new Map<number, UploadTask>();
  const queue: number[] = [];
  // id 对应的令牌；换掉或删掉令牌即可让在途请求的进度与结果全部失效。
  const active = new Map<number, object>();
  // id 会持久化到 data-image-upload-id，随机起点避免与宿主回填的旧编号撞车导致误删。
  let nextId = Math.floor(Math.random() * 1000000);
  let disposed = false;
  onScopeDispose(() => {
    disposed = true;
    queue.length = 0;
    active.clear();
    tasks.clear();
  });

  function concurrencyLimit() {
    const value = Math.floor(Number(toValue(options.concurrency)));
    return Number.isFinite(value) && value > 0 ? value : DEFAULT_CONCURRENCY;
  }

  function pump() {
    if (disposed) return;
    while (queue.length && active.size < concurrencyLimit()) {
      const id = queue.shift()!;
      const task = tasks.get(id);
      // 成功的任务会释放 File，重试只在 error / cancelled 状态发生。
      if (!task?.file) continue;
      void start(task, task.file);
    }
  }

  async function start(task: UploadTask, file: File) {
    const { item } = task;
    const attempt = {};
    const retry = Boolean(task.retry);
    active.set(item.id, attempt);
    item.status = 'uploading';
    item.progress = null;
    item.error = '';
    // 取消或重新上传都会换掉令牌，忽略上一次请求迟到的事件。
    const live = () => !disposed && active.get(item.id) === attempt;
    try {
      const { url } = await uploadFileApi(file, {
        baseFolder: toValue(options.baseFolder) || DEFAULT_BASE_FOLDER,
        onProgress(percent) {
          if (
            !live() ||
            item.status !== 'uploading' ||
            !Number.isFinite(percent)
          )
            return;
          item.progress = Math.max(0, Math.min(99, Math.round(percent)));
        },
      });
      if (!live()) return;
      task.file = null;
      item.progress = 100;
      item.status = 'success';
      task.onUploaded(url, item, retry);
    } catch (error) {
      if (!live()) return;
      item.status = 'error';
      item.error = error instanceof Error ? error.message : '';
      task.onError(error, item);
    } finally {
      if (active.get(item.id) === attempt) active.delete(item.id);
      pump();
    }
  }

  async function upload(
    files: File[],
    onUploaded: UploadCallbacks['onUploaded'],
    onError: UploadCallbacks['onError'],
  ) {
    if (disposed || !files.length) return [];
    // 保留已完成和失败的项目，继续添加后仍能删除或重试。
    const batch = files.map((file) => ({
      file,
      onUploaded,
      onError,
      item: reactive<ImageUploadItem>({
        id: nextId++,
        name: file.name,
        status: 'queued',
        progress: null,
        error: '',
      }),
    }));
    for (const task of batch) {
      tasks.set(task.item.id, task);
      queue.push(task.item.id);
    }
    items.value.push(...batch.map(({ item }) => item));
    visible.value = true;
    pump();
    return batch.map(({ item }) => item);
  }

  async function retry(id: number) {
    const task = tasks.get(id);
    const status = task?.item.status;
    if (
      disposed ||
      !task?.file ||
      (status !== 'error' && status !== 'cancelled')
    )
      return;
    task.retry = true;
    visible.value = true;
    queue.push(id);
    pump();
  }

  /** 作废在途请求并释放并发位；请求本身由宿主实现决定是否中断。 */
  function cancel(id: number, onCancel?: (item: ImageUploadItem) => void) {
    const task = tasks.get(id);
    if (disposed || !task) return;
    const { item } = task;
    if (item.status !== 'queued' && item.status !== 'uploading') return;
    active.delete(id);
    const waiting = queue.indexOf(id);
    if (waiting >= 0) queue.splice(waiting, 1);
    item.status = 'cancelled';
    item.progress = null;
    item.error = '';
    onCancel?.(item);
    pump();
  }

  function remove(id: number, onRemove?: (item: ImageUploadItem) => void) {
    if (disposed) return;
    const item = items.value.find((entry) => entry.id === id);
    if (!item || item.status === 'queued' || item.status === 'uploading')
      return;
    onRemove?.(item);
    tasks.delete(id);
    items.value = items.value.filter((entry) => entry.id !== id);
    if (!items.value.length) visible.value = false;
  }

  return { items, uploading, visible, upload, retry, cancel, remove };
}
