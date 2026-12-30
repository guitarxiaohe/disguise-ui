import type { UploadProps, UploadRequestOptions } from 'element-plus';

import type { Ref } from 'vue';

import type { AttachmentData } from '../file-upload.type';

/**
 * 多文件上传 Composable
 *
 * 支持多文件并发上传，每个文件独立调用后端接口
 */
import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
  toRaw,
  unref,
  watch,
} from 'vue';
import { useI18n } from '@/runtime/i18n';

import { useImageUrl } from '@/composables/use-image-url';
import { uploadFile } from '@/services/file-upload';
import { ElMessage } from 'element-plus';

import {
  buildAcceptAttribute,
  isFileAcceptedByRules,
  normalizeAccept,
} from './accept';
import { useFileType } from './use-file-type';

/**
 * 单个文件上传状态
 */
export interface FileUploadItem {
  /** 文件对象 */
  file: File;
  /** 上传进度 0-100 */
  progress: number;
  /** 上传状态 */
  status: 'error' | 'pending' | 'success' | 'uploading';
  /** 错误信息 */
  error?: string;
  /** 上传结果 */
  result?: AttachmentData;
  /** 实例标识，用于把回显附件对应回上传项 */
  fileId?: string;
}

export interface UseMultipleFileUploadOptions {
  /** 文件数据数组（支持 v-model） */
  modelValue: Ref<AttachmentData[] | undefined>;
  /** 文件大小限制（MB） */
  maxSize: Ref<number>;
  /** 允许的文件类型 */
  accept: Ref<string[]>;
  /** 最大文件数量限制 */
  maxCount?: Ref<number | undefined>;
  /** 错误信息（显示错误状态） */
  errorMessage?: Ref<string>;
  /** OSS 保存目录，相对 attachment/v3 */
  baseFolder?: Ref<string | undefined>;
  /** 是否给图片加中心水印 */
  addWatermark?: Ref<boolean | undefined>;
  /** 更新文件数据的回调 */
  onUpdate: (value: AttachmentData[] | undefined) => void;
  /** 上传成功回调 */
  onUploadSuccess?: (file: AttachmentData) => void;
  /** 上传错误回调 */
  onUploadError?: (error: Error, file: File) => void;
  /** 删除回调 */
  onRemove?: (file: AttachmentData) => void;
  /** 预览回调 */
  onPreview?: (file: AttachmentData) => void;
  /** 下载回调 */
  onDownload?: (file: AttachmentData) => void;
  /** 静默模式：不弹出组件内置的成功/失败提示，由宿主自行处理 */
  silent?: boolean | Ref<boolean | undefined>;
}

/**
 * 多文件上传 Composable
 */
export const useMultipleFileUpload = (
  options: UseMultipleFileUploadOptions,
) => {
  const { t } = useI18n();
  const { ensureImageBaseUrl, resolveImageUrl } = useImageUrl();
  void ensureImageBaseUrl();

  // 上传状态
  const loading = ref(false);
  const uploadItems = ref<Map<string, FileUploadItem>>(new Map());
  // 已完成的上传项从 uploadItems 移出后仍保留记录，供回显附件对应进度与错误
  const finishedItems = ref<Map<string, FileUploadItem>>(new Map());
  // 附件实例 -> 上传项 id，避免同名文件在删除与状态回填时互相串号
  const attachmentFileIds = new WeakMap<AttachmentData, string>();

  // 卸载标记：组件销毁后在途回包一律作废（runtime 上传入口不透出 signal）
  let disposed = false;
  if (getCurrentScope())
    onScopeDispose(() => {
      disposed = true;
    });

  const isSilent = () => Boolean(unref(options.silent));
  const notifySuccess = (message: string) => {
    if (!isSilent()) ElMessage.success(message);
  };
  const notifyError = (message: string) => {
    if (!isSilent()) ElMessage.error(message);
  };

  /**
   * 组件内维护的附件镜像列表
   *
   * 追加与删除都以镜像为基准，避免并发上传在同一帧内各自基于父级旧值互相覆盖。
   */
  const listMirror = ref<AttachmentData[]>([
    ...(options.modelValue.value ?? []),
  ]);

  watch(
    () => options.modelValue.value,
    (value) => {
      listMirror.value = [...(value ?? [])];
    },
  );

  /**
   * 获取文件列表
   */
  const fileList = computed(() => listMirror.value);

  const isEmpty = computed(() => fileList.value.length === 0);

  const getFileUrl = (file: AttachmentData) => file.fileUrl || file.url || '';

  /** 优先引用相等，其次实例标识，最后才要求地址与文件名同时相等 */
  const isSameAttachment = (a: AttachmentData, b: AttachmentData) => {
    const rawA = toRaw(a);
    const rawB = toRaw(b);
    if (rawA === rawB) return true;

    const idA = attachmentFileIds.get(rawA);
    const idB = attachmentFileIds.get(rawB);
    if (idA && idB) return idA === idB;

    const urlA = getFileUrl(rawA);
    const urlB = getFileUrl(rawB);
    return Boolean(urlA) && urlA === urlB && rawA.name === rawB.name;
  };

  /**
   * 是否处于错误状态
   */
  const isError = computed(() => {
    if (options.errorMessage?.value) return true;
    // 检查是否有上传失败的文件
    for (const item of uploadItems.value.values()) {
      if (item.status === 'error') return true;
    }
    return false;
  });

  /**
   * 错误消息显示
   */
  const displayErrorMessage = computed(() => {
    return options.errorMessage?.value || '';
  });

  /**
   * 总上传进度
   */
  const totalProgress = computed(() => {
    const items = [...uploadItems.value.values()];
    if (items.length === 0) return 0;
    const total = items.reduce((sum, item) => sum + item.progress, 0);
    return Math.round(total / items.length);
  });

  const acceptRules = computed(() => normalizeAccept(options.accept.value));

  /**
   * 文件上传前的验证
   */
  const beforeUpload: UploadProps['beforeUpload'] = (rawFile) => {
    // 数量上限：显式配置 maxCount 后一律生效，1 也不能绕过
    const maxCount = options.maxCount?.value;
    if (maxCount !== undefined && maxCount > 0) {
      const activeCount = [...uploadItems.value.values()].filter(
        (item) => item.status === 'uploading' || item.status === 'pending',
      ).length;
      const currentCount = fileList.value.length + activeCount;
      if (currentCount >= maxCount) {
        notifyError(
          t('components.fileUpload.maxCountExceeded', { count: maxCount }),
        );
        return false;
      }
    }

    // 验证文件类型，判定与 input[accept] 共用同一份归一化结果
    if (!isFileAcceptedByRules(acceptRules.value, rawFile)) {
      notifyError(
        t('components.fileUpload.typeNotAllowed', {
          types: options.accept.value.join(', '),
        }),
      );
      return false;
    }

    // 验证文件大小
    const sizeMB = rawFile.size / 1024 / 1024;
    if (sizeMB > options.maxSize.value) {
      notifyError(
        t('components.fileUpload.sizeLimitExceeded', {
          size: options.maxSize.value,
        }),
      );
      return false;
    }

    return true;
  };

  /**
   * 更新上传项（强制触发 Map 响应式）
   */
  const updateUploadItem = (fileId: string, patch: Partial<FileUploadItem>) => {
    const existing = uploadItems.value.get(fileId);
    if (!existing) return;
    uploadItems.value.set(fileId, { ...existing, ...patch });
  };

  /**
   * 单个上传项是否仍然有效
   *
   * 并发上传不能用一个全局计数器作废，否则会互相踢掉；
   * 在途项被删除（取消）后即从 uploadItems 移除，回包据此丢弃。
   */
  const isItemActive = (fileId: string) =>
    !disposed && uploadItems.value.has(fileId);

  /**
   * 单个文件上传（大于 20MB 自动分片）
   */
  const uploadSingleFile = async (
    file: File,
    fileId: string,
  ): Promise<AttachmentData | null> => {
    const item = uploadItems.value.get(fileId);
    if (!item) {
      throw new Error(t('components.fileUpload.uploadItemNotFound'));
    }

    updateUploadItem(fileId, { status: 'uploading', progress: 0 });

    const CHUNKED_THRESHOLD = 20 * 1024 * 1024; // 20MB

    const handleProgress = (percent: number) => {
      if (!isItemActive(fileId)) return;
      updateUploadItem(fileId, { progress: percent });
    };
    const uploadParams = {
      baseFolder: options.baseFolder?.value,
      addWatermark: options.addWatermark?.value,
    };

    try {
      let attachmentData: AttachmentData;

      if (file.size > CHUNKED_THRESHOLD) {
        // 大文件：分片上传
        attachmentData = await uploadFile(file, handleProgress, uploadParams);
      } else {
        // 小文件：整文件上传
        const uploadResponse = await uploadFile(
          file,
          handleProgress,
          uploadParams,
        );
        attachmentData = uploadResponse;
      }

      // 上传过程中已被删除或组件已卸载，不再写回
      if (!isItemActive(fileId)) return null;

      updateUploadItem(fileId, {
        status: 'success',
        progress: 100,
        result: attachmentData,
        fileId,
      });

      return attachmentData;
    } catch (error) {
      const err = error as Error;
      if (isItemActive(fileId)) {
        updateUploadItem(fileId, {
          status: 'error',
          error: err.message || t('components.fileUpload.uploadRetryFailed'),
        });
      }
      throw err;
    }
  };

  /**
   * 多文件并发上传
   */
  const handleUpload = async (uploadOptions: UploadRequestOptions) => {
    const file = uploadOptions.file as File;
    const fileId = `${Date.now()}-${Math.random()}`;

    // 创建上传项
    uploadItems.value.set(fileId, {
      file,
      progress: 0,
      status: 'pending',
      fileId,
    });

    loading.value = true;

    try {
      // 上传单个文件
      const attachmentData = await uploadSingleFile(file, fileId);
      if (!attachmentData || !isItemActive(fileId)) return;

      // 以组件内镜像列表为基准追加，并发同时完成时不会互相覆盖
      const currentList = [...listMirror.value, attachmentData];
      listMirror.value = currentList;
      attachmentFileIds.set(attachmentData, fileId);

      // 成功后从 uploadItems 移除（fileList 已接管），仅留状态记录供回显匹配
      const finished = uploadItems.value.get(fileId);
      uploadItems.value.delete(fileId);
      if (finished) finishedItems.value.set(fileId, finished);

      options.onUpdate(currentList);
      options.onUploadSuccess?.(attachmentData);

      notifySuccess(t('components.fileUpload.uploadSuccess'));
    } catch (error) {
      // 上传失败保留 uploadItems 中的 error 状态供 UI 展示
      if (!isItemActive(fileId)) return;

      const err = error as Error;
      options.onUploadError?.(err, file);
      notifyError(err.message || t('components.fileUpload.uploadRetryFailed'));
    } finally {
      // 检查是否所有文件都已处理完毕
      const hasActive = [...uploadItems.value.values()].some(
        (item) => item.status === 'uploading' || item.status === 'pending',
      );
      if (!hasActive) {
        loading.value = false;
      }
    }
  };

  /**
   * 删除文件
   *
   * 以镜像列表为基准，只删命中的一行；匹配优先引用相等，其次实例标识，
   * 最后要求地址与文件名同时相等，避免两个同名文件删一条丢多条。
   */
  const handleRemove = (file: AttachmentData) => {
    const list = listMirror.value;
    let index = -1;
    for (let i = list.length - 1; i >= 0; i -= 1) {
      if (isSameAttachment(list[i], file)) {
        index = i;
        break;
      }
    }

    const removed = index >= 0 ? list[index] : file;

    if (index >= 0) {
      const currentList = [...list];
      currentList.splice(index, 1);
      listMirror.value = currentList;

      const fileId = attachmentFileIds.get(toRaw(removed));
      if (fileId) finishedItems.value.delete(fileId);

      options.onUpdate(currentList.length > 0 ? currentList : undefined);
    }

    options.onRemove?.(removed);
  };

  /** 删除上传失败或上传中的本地记录，上传中等同于取消，不改动已上传的附件列表。 */
  const handleRemoveUploadItem = (fileId: string) => {
    const item = uploadItems.value.get(fileId);
    if (!item || item.status === 'success') return;

    // 先从 Map 中移除，在途回包据此作废
    uploadItems.value.delete(fileId);
    finishedItems.value.delete(fileId);
    if (item.result) attachmentFileIds.delete(toRaw(item.result));

    if (
      ![...uploadItems.value.values()].some(
        (active) =>
          active.status === 'uploading' || active.status === 'pending',
      )
    ) {
      loading.value = false;
    }

    options.onRemove?.({
      name: item.file.name,
      type: item.file.type,
      size: item.file.size,
    });
  };

  /**
   * 预览文件
   */
  const handlePreview = (file: AttachmentData) => {
    const url = resolveImageUrl(getFileUrl(file) || file.name || '');
    if (url) {
      window.open(url, '_blank');
      options.onPreview?.(file);
    }
  };

  /**
   * 下载文件
   */
  const handleDownload = (file: AttachmentData) => {
    if (isError.value) {
      notifyError(t('components.fileUpload.fileDownloadError', {}));
      return;
    }
    const url = resolveImageUrl(getFileUrl(file) || file.name || '');
    if (url) {
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name || 'file';
      link.click();
      options.onDownload?.(file);
    }
  };

  /**
   * 获取文件上传项
   *
   * 先按实例标识命中在途或已完成的上传项，再按附件实例兜底匹配，
   * 失败与进行中的条目没有 result，只比对 result 会恒为 undefined。
   */
  const getUploadItem = (file: AttachmentData): FileUploadItem | undefined => {
    const raw = toRaw(file);
    const fileId = attachmentFileIds.get(raw);
    if (fileId) {
      return (
        uploadItems.value.get(fileId) ??
        finishedItems.value.get(fileId) ??
        undefined
      );
    }

    for (const item of uploadItems.value.values()) {
      if (item.result && isSameAttachment(item.result, raw)) return item;
    }
    for (const item of finishedItems.value.values()) {
      if (item.result && isSameAttachment(item.result, raw)) return item;
    }
    return undefined;
  };

  /**
   * 获取文件类型图标类名
   * 回显时使用后端数据的 type
   */
  const getFileIconClass = (file: AttachmentData) => {
    const fileType = useFileType(file.name || '', file.type);
    return fileType.iconClass.value;
  };

  /**
   * 获取文件类型图标 SVG
   * 回显时使用后端数据的 type
   */
  const getFileIconSvg = (file: AttachmentData) => {
    const fileType = useFileType(file.name || '', file.type);
    return fileType.iconSvg.value;
  };

  const acceptAttr = computed(() => buildAcceptAttribute(acceptRules.value));

  return {
    // 状态
    loading,
    uploadItems,
    totalProgress,
    // 计算属性
    fileList,
    isEmpty,
    isError,
    displayErrorMessage,
    acceptAttr,
    // 方法
    beforeUpload,
    handleUpload,
    handleRemove,
    handleRemoveUploadItem,
    handlePreview,
    handleDownload,
    getUploadItem,
    getFileIconClass,
    getFileIconSvg,
  };
};
