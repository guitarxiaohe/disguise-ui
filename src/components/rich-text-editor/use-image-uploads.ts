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

export function useImageUploads() {
  const items = ref<ImageUploadItem[]>([]);
  const visible = ref(false);
  const uploading = computed(
    () =>
      items.value.filter(
        (item) => item.status === 'queued' || item.status === 'uploading',
      ).length,
  );
  let nextId = 0;
  let disposed = false;
  onScopeDispose(() => {
    disposed = true;
  });

  async function upload(
    files: File[],
    onUploaded: (url: string) => void,
    onError: (error: unknown) => void,
  ) {
    if (disposed || !files.length) return;
    if (!uploading.value) items.value = [];
    const batch = files.map((file) => ({
      file,
      item: reactive<ImageUploadItem>({
        id: nextId++,
        name: file.name,
        status: 'queued',
        progress: null,
        error: '',
      }),
    }));
    items.value.push(...batch.map(({ item }) => item));
    visible.value = true;

    for (const { file, item } of batch) {
      if (disposed) break;
      item.status = 'uploading';
      try {
        const { url } = await uploadFileApi(file, {
          baseFolder: 'rich-text',
          onProgress(percent) {
            if (disposed || item.status !== 'uploading') return;
            if (!Number.isFinite(percent)) return;
            // 上传完成仍需等待接口返回和图片插入，期间最多显示 99%。
            item.progress = Math.max(0, Math.min(99, Math.round(percent)));
          },
        });
        if (disposed) break;
        onUploaded(url);
        item.progress = 100;
        item.status = 'success';
      } catch (error) {
        if (disposed) break;
        item.status = 'error';
        item.error = error instanceof Error ? error.message : '';
        onError(error);
      }
    }
  }

  return { items, uploading, visible, upload };
}
