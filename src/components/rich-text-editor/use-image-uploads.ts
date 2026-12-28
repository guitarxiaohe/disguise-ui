import { computed, onScopeDispose, reactive, ref } from 'vue';

import { uploadFileApi } from '@/runtime/upload';

export interface ImageUploadItem {
  id: number;
  name: string;
  status: 'queued' | 'uploading' | 'success' | 'error';
  /** null 表示宿主尚未回传上传进度。 */
  progress: number | null;
  error: string;
}

type UploadCallbacks = {
  onUploaded: (url: string, item: ImageUploadItem, retry: boolean) => void;
  onError: (error: unknown) => void;
};
type UploadTask = UploadCallbacks & { file: File; item: ImageUploadItem };

export function useImageUploads() {
  const items = ref<ImageUploadItem[]>([]);
  const visible = ref(false);
  const uploading = computed(
    () =>
      items.value.filter(
        (item) => item.status === 'queued' || item.status === 'uploading',
      ).length,
  );
  const tasks = new Map<number, UploadTask>();
  let nextId = 0;
  let disposed = false;
  onScopeDispose(() => {
    disposed = true;
    tasks.clear();
  });

  async function run(task: UploadTask, retry = false) {
    const { file, item, onUploaded, onError } = task;
    if (disposed || !tasks.has(item.id)) return;
    item.status = 'uploading';
    item.progress = null;
    item.error = '';
    // 每次请求使用独立标记，忽略上次失败请求迟到的进度事件。
    const attempt = {};
    attempts.set(item.id, attempt);
    try {
      const { url } = await uploadFileApi(file, {
        baseFolder: 'rich-text',
        onProgress(percent) {
          if (
            disposed ||
            attempts.get(item.id) !== attempt ||
            item.status !== 'uploading' ||
            !Number.isFinite(percent)
          )
            return;
          item.progress = Math.max(0, Math.min(99, Math.round(percent)));
        },
      });
      if (disposed) return;
      onUploaded(url, item, retry);
      item.progress = 100;
      item.status = 'success';
    } catch (error) {
      if (disposed) return;
      item.status = 'error';
      item.error = error instanceof Error ? error.message : '';
      onError(error);
    } finally {
      attempts.delete(item.id);
    }
  }
  const attempts = new Map<number, object>();

  async function upload(
    files: File[],
    onUploaded: UploadCallbacks['onUploaded'],
    onError: UploadCallbacks['onError'],
  ) {
    if (disposed || !files.length) return;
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
    for (const task of batch) tasks.set(task.item.id, task);
    items.value.push(...batch.map(({ item }) => item));
    visible.value = true;
    for (const task of batch) {
      if (disposed) break;
      await run(task);
    }
  }

  async function retry(id: number) {
    const task = tasks.get(id);
    if (!task || task.item.status !== 'error' || disposed) return;
    visible.value = true;
    await run(task, true);
  }

  function remove(id: number, onRemove?: (item: ImageUploadItem) => void) {
    const task = tasks.get(id);
    if (
      disposed ||
      !task ||
      task.item.status === 'uploading' ||
      task.item.status === 'queued'
    )
      return;
    onRemove?.(task.item);
    tasks.delete(id);
    items.value = items.value.filter((item) => item.id !== id);
    if (!items.value.length) visible.value = false;
  }

  return { items, uploading, visible, upload, retry, remove };
}
