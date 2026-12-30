import type { UploadProps, UploadRequestOptions } from 'element-plus';

import type { Ref } from 'vue';

import type { AttachmentData } from '../file-upload.type';

/**
 * 文件上传 Composable
 *
 * 提供文件上传、状态管理、文件操作等功能
 */
import {
  computed,
  getCurrentScope,
  onScopeDispose,
  ref,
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
import { resolvePendingFileData } from './use-file-upload.utils';

export interface UseFileUploadOptions {
  /** 文件数据（支持 v-model，可以是字符串 URL/key 或 AttachmentData 对象） */
  modelValue: Ref<AttachmentData | string | undefined>;
  /** 文件大小限制（MB） */
  maxSize: Ref<number>;
  /** 允许的文件类型 */
  accept: Ref<string[]>;
  /** 自定义文件名称显示 */
  fileName?: Ref<string | undefined>;
  /** 错误信息（显示错误状态） */
  errorMessage?: Ref<string>;
  /** 更新文件数据的回调 */
  onUpdate: (value: AttachmentData | string | undefined) => void;
  /** 上传成功回调 */
  onUploadSuccess?: (file: AttachmentData) => void;
  /** 上传错误回调 */
  onUploadError?: (error: Error) => void;
  /** 删除回调 */
  onRemove?: (file: AttachmentData) => void;
  /** 预览回调 */
  onPreview?: (file: AttachmentData) => void;
  /** 下载回调 */
  onDownload?: (file: AttachmentData) => void;
  /** OSS 保存目录，相对 attachment/v3 */
  baseFolder?: Ref<string | undefined>;
  /** 是否给图片加中心水印 */
  addWatermark?: Ref<boolean | undefined>;
  /** 静默模式：不弹出组件内置的成功/失败提示，由宿主自行处理 */
  silent?: boolean | Ref<boolean | undefined>;
  /** 数组入参时回写完整附件对象，避免附件元信息被降级成地址字符串 */
  emitObject?: boolean | Ref<boolean | undefined>;
}

/**
 * 格式化文件大小
 */
export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const sizeKB = bytes / 1024;
  if (sizeKB < 1024) {
    return `${sizeKB.toFixed(2)} KB`;
  }
  const sizeMB = sizeKB / 1024;
  return `${sizeMB.toFixed(2)} MB`;
};

/**
 * 文件上传 Composable
 */
export const useFileUpload = (options: UseFileUploadOptions) => {
  const { t } = useI18n();
  const { ensureImageBaseUrl, resolveImageUrl } = useImageUrl();
  void ensureImageBaseUrl();

  // 上传状态
  const loading = ref(false);
  const uploadProgress = ref(0); // 上传进度 0-100
  const uploadingFile = ref<File | null>(null); // 正在上传的文件
  const uploadError = ref<string>(''); // 上传错误信息
  const pendingFileData = ref<AttachmentData | null>(null);

  // 上传代次令牌：runtime 的上传入口不透出 signal，删除或卸载后只能靠令牌作废在途回包
  let requestSeq = 0;
  const invalidateRequest = () => {
    requestSeq += 1;
  };
  if (getCurrentScope()) onScopeDispose(invalidateRequest);

  const isSilent = () => Boolean(unref(options.silent));
  const notifySuccess = (message: string) => {
    if (!isSilent()) ElMessage.success(message);
  };
  const notifyError = (message: string) => {
    if (!isSilent()) ElMessage.error(message);
  };

  /**
   * 获取文件数据
   * 支持字符串 URL/key 或 AttachmentData 对象
   */
  const fileData = computed((): AttachmentData | null => {
    if (pendingFileData.value) return pendingFileData.value;
    if (!options.modelValue.value) return null;
    if (typeof options.modelValue.value === 'string') {
      return { url: options.modelValue.value };
    }
    return options.modelValue.value;
  });

  const fileUrl = computed(
    () => fileData.value?.fileUrl || fileData.value?.url || '',
  );

  watch(
    () => options.modelValue.value,
    (value) => {
      pendingFileData.value = resolvePendingFileData({
        incomingValue: value,
        pendingFileData: pendingFileData.value,
        isUploading: Boolean(uploadingFile.value),
      });
    },
  );

  const resolvedFileUrl = computed(() =>
    resolveImageUrl(fileUrl.value || fileData.value?.name || ''),
  );

  const isEmpty = computed(() => !fileData.value && !uploadingFile.value);

  /**
   * 是否处于错误状态
   */
  const isError = computed(() => {
    return Boolean(options.errorMessage?.value || '' || uploadError.value);
  });

  /**
   * 错误消息显示
   */
  const displayErrorMessage = computed(() => {
    return options.errorMessage?.value || uploadError.value || '';
  });

  /**
   * 文件名显示
   */
  const displayFileName = computed(() => {
    if (uploadingFile.value) {
      return uploadingFile.value.name;
    }
    if (!fileData.value) return '';
    return (
      options.fileName?.value ||
      fileData.value.name ||
      t('components.fileUpload.unnamedFile')
    );
  });

  /**
   * 上传进度显示（已上传/总大小）
   */
  const progressText = computed(() => {
    if (!uploadingFile.value) return '';
    const totalSize = uploadingFile.value.size;
    const uploadedSize = Math.round((totalSize * uploadProgress.value) / 100);
    return `${formatFileSize(uploadedSize)} / ${formatFileSize(totalSize)}`;
  });

  /**
   * 文件类型判断
   * 上传时使用前端文件的 type，回显时使用后端数据的 type
   */
  const fileType = useFileType(
    displayFileName,
    computed(() => {
      // 上传中时使用前端文件的 type
      if (uploadingFile.value) {
        return uploadingFile.value.type;
      }
      // 回显时使用后端数据的 type
      return fileData.value?.type;
    }),
  );

  /**
   * 获取文件类型图标类名
   */
  const getFileIconClass = fileType.iconClass;

  /**
   * 获取文件类型图标 SVG
   */
  const getFileIconSvg = fileType.iconSvg;

  const acceptRules = computed(() => normalizeAccept(options.accept.value));

  const acceptAttr = computed(() => buildAcceptAttribute(acceptRules.value));

  /**
   * 文件上传前的验证
   */
  const beforeUpload: UploadProps['beforeUpload'] = (rawFile) => {
    // 清除之前的错误状态（重新上传时覆盖错误）
    uploadError.value = '';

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
   * 自定义上传逻辑
   */
  const handleUpload = async (uploadOptions: UploadRequestOptions) => {
    const file = uploadOptions.file as File;
    const seq = ++requestSeq;
    uploadingFile.value = file;
    loading.value = true;
    uploadProgress.value = 0;
    uploadError.value = '';

    const handleProgress = (percent: number) => {
      // 已删除或已重新上传时丢弃旧请求的进度
      if (seq !== requestSeq) return;
      uploadProgress.value = percent;
    };

    try {
      const uploadParams = {
        baseFolder: options.baseFolder?.value,
        addWatermark: options.addWatermark?.value,
      };

      // services 层目前只有单一上传入口，不再按大小走重复分支误导调用方
      const attachmentData = await uploadFile(
        file,
        handleProgress,
        uploadParams,
      );

      if (seq !== requestSeq) return;

      uploadProgress.value = 100;

      pendingFileData.value = attachmentData;

      options.onUpdate(
        unref(options.emitObject)
          ? attachmentData
          : attachmentData.fileUrl || attachmentData.url,
      );
      options.onUploadSuccess?.(attachmentData);

      notifySuccess(t('components.fileUpload.uploadSuccess'));
    } catch (error) {
      if (seq !== requestSeq) return;

      const err = error as Error;
      uploadError.value =
        err.message || t('components.fileUpload.uploadRetryFailed');
      options.onUploadError?.(err);
      notifyError(uploadError.value);
    } finally {
      if (seq === requestSeq) {
        loading.value = false;
        uploadingFile.value = null;
        uploadProgress.value = 0;
      }
    }
  };

  /**
   * 删除文件；上传中调用等同于取消，在途回包不再写回
   */
  const handleRemove = () => {
    invalidateRequest();

    const removed: AttachmentData | null =
      fileData.value ??
      (uploadingFile.value
        ? {
            name: uploadingFile.value.name,
            type: uploadingFile.value.type,
            size: uploadingFile.value.size,
          }
        : null);

    // 清除所有状态（包括错误状态）
    uploadError.value = '';
    pendingFileData.value = null;
    uploadingFile.value = null;
    uploadProgress.value = 0;
    loading.value = false;

    options.onUpdate(undefined);
    if (removed) {
      options.onRemove?.(removed);
    }
  };

  /**
   * 预览文件
   */
  const handlePreview = () => {
    const url = resolvedFileUrl.value;
    if (url && fileData.value) {
      window.open(url, '_blank');
      options.onPreview?.(fileData.value);
    }
  };

  /**
   * 下载文件
   */
  const handleDownload = () => {
    if (isError.value) {
      notifyError(t('components.fileUpload.fileDownloadError', {}));
      return;
    }
    const url = resolvedFileUrl.value;
    if (url && fileData.value) {
      const link = document.createElement('a');
      link.href = url;
      link.download = fileData.value.name || 'file';
      link.click();
      options.onDownload?.(fileData.value);
    }
  };

  return {
    // 状态
    loading,
    uploadProgress,
    uploadingFile,
    uploadError,
    // 计算属性
    fileData,
    fileUrl,
    isEmpty,
    isError,
    displayErrorMessage,
    displayFileName,
    progressText,
    getFileIconClass,
    getFileIconSvg,
    acceptAttr,
    // 方法
    beforeUpload,
    handleUpload,
    handleRemove,
    handlePreview,
    handleDownload,
    // 工具函数
    formatFileSize,
  };
};
