<script setup lang="ts">
import type {
  AttachmentData,
  FileUploadEmits,
  FileUploadProps,
} from './file-upload.type';

/**
 * 文件上传组件
 *
 * 功能：
 * - 支持单文件/多文件上传
 * - 自动调用后端接口获取上传文件名
 * - 上传成功后返回文件 key
 * - 支持预览、下载、删除
 * - 支持文件格式和大小验证
 * - 显示上传进度
 * - 支持错误状态显示
 * - 支持选中状态
 * - 多文件模式下支持并发上传
 */
import { computed, ref, toRefs } from 'vue';
import { useI18n } from '@/runtime/i18n';

import { useVbenModal } from '@/runtime/modal';

import { useImageUrl } from '@/composables/use-image-url';
import { Upload } from '@element-plus/icons-vue';
import { ElIcon, ElUpload } from 'element-plus';
import { VueDraggable } from 'vue-draggable-plus';

import FileStatus from './components/file-status.vue';
import {
  toAttachmentList,
  toCommaString,
} from './composables/attachment-value';
import { useFileUpload } from './composables/use-file-upload';
import { useMultipleFileUpload } from './composables/use-multiple-file-upload';
const props = withDefaults(defineProps<FileUploadProps>(), {
  modelValue: '',
  disabled: false,
  maxSize: 2000,
  accept: () => [],
  width: 200,
  height: 40,
  showPreview: true,
  showDownload: true,
  showRemove: true,
  placeholder: undefined,
  selected: false,
  errorMessage: '',
  fileName: undefined,
  maxCount: 1,
});
const emit = defineEmits<FileUploadEmits>();
const { t } = useI18n();
const { resolveImageUrl } = useImageUrl();

// 将 props 转换为 refs
const {
  accept,
  addWatermark,
  baseFolder,
  errorMessage,
  fileName,
  maxCount,
  maxSize,
  silent,
} = toRefs(props);

// Placeholder 国际化处理
const placeholder = computed(() => {
  return props.placeholder || t('components.fileUpload.placeholder');
});

// 根据 maxCount 判断是否为多文件模式（maxCount > 1 为多文件模式）
const isMultiple = computed(
  () => props.maxCount !== undefined && props.maxCount > 1,
);

// 单文件当前状态，供 FileStatus 子组件内部判断展示（loading | error | success），空时为 null 不渲染 FileStatus
const singleFileStatus = computed<'error' | 'loading' | 'success' | null>(
  () => {
    if (loading.value) return 'loading';
    if (isError.value) return 'error';
    if (!isEmpty.value) return 'success';
    return null;
  },
);

// 单文件绑定数组时保留数组形态，避免宿主拿到的值被降级成 string
const isArrayModel = computed(() => Array.isArray(props.modelValue));

/** 逗号串入参回写仍是逗号串，宿主不必为了一个字段值改形态 */
function restoreModelShape(list: AttachmentData[] | undefined) {
  if (typeof props.modelValue === 'string') return toCommaString(list ?? []);
  return list;
}

// 单文件上传 Composable
const singleFileUpload = useFileUpload({
  modelValue: computed(() => {
    const value = props.modelValue;
    return Array.isArray(value) ? value[0] || undefined : value;
  }),
  maxSize,
  accept,
  fileName,
  errorMessage,
  baseFolder,
  addWatermark,
  silent,
  emitObject: isArrayModel,
  onUpdate: (value) => {
    if (isArrayModel.value) {
      if (value === undefined) {
        emit('update:modelValue', []);
        return;
      }
      emit('update:modelValue', [
        typeof value === 'string' ? { url: value } : value,
      ]);
      return;
    }
    emit('update:modelValue', value);
  },
  onUploadSuccess: (file) => {
    emit('uploadSuccess', file);
  },
  onUploadError: (error) => {
    emit('uploadError', error);
  },
  onRemove: (file) => {
    emit('remove', file);
  },
  onPreview: (file) => {
    emit('preview', file);
  },
  onDownload: (file) => {
    emit('download', file);
  },
});

// 多文件上传 Composable
const multipleFileUpload = useMultipleFileUpload({
  // 裸串与逗号串都要拆成条目，否则详情抽屉里禁用态的文件一条都不显示
  modelValue: computed(() => toAttachmentList(props.modelValue)),
  maxSize,
  accept,
  maxCount,
  errorMessage,
  baseFolder,
  addWatermark,
  silent,
  onUpdate: (value) => {
    emit('update:modelValue', restoreModelShape(value));
  },
  onUploadSuccess: (file) => {
    emit('uploadSuccess', file);
  },
  onUploadError: (error) => {
    emit('uploadError', error);
  },
  onRemove: (file) => {
    emit('remove', file);
  },
  onPreview: (file) => {
    emit('preview', file);
  },
  onDownload: (file) => {
    emit('download', file);
  },
});
const currentUpload = computed(() =>
  isMultiple.value ? multipleFileUpload : singleFileUpload,
);

// 视频预览状态
const videoPreviewUrl = ref<string>('');
const videoPreviewName = ref<string>('');

const [VideoPreviewModal, videoPreviewModalApi] = useVbenModal({
  closeOnClickModal: true,
  destroyOnClose: true,
  footer: false,
  fullscreenButton: false,
  zIndex: 3000,
  onClosed: () => {
    videoPreviewUrl.value = '';
    videoPreviewName.value = '';
  },
});

// 状态使用计算属性（模板中需要响应式）
const loading = computed(() => currentUpload.value.loading.value);
const isEmpty = computed(() => currentUpload.value.isEmpty.value);
const isError = computed(() => currentUpload.value.isError.value);

const acceptAttr = computed(() => currentUpload.value.acceptAttr.value);

// 方法
const beforeUpload = (
  ...args: Parameters<NonNullable<typeof singleFileUpload.beforeUpload>>
) => {
  return currentUpload.value.beforeUpload?.(...args);
};

const handleUpload = (
  ...args: Parameters<typeof singleFileUpload.handleUpload>
) => {
  return currentUpload.value.handleUpload(...args);
};
// 多文件模式下，判断是否还可以继续上传
const canUploadMore = computed(() => {
  if (!isMultiple.value) return false;
  // 计算已上传的文件数量
  const uploadedCount = multipleFileUpload.fileList.value.length;
  // 计算正在上传的文件数量（只计算 uploading 和 pending 状态）
  const uploadingCount = [
    ...multipleFileUpload.uploadItems.value.values(),
  ].filter(
    (item) => item.status === 'uploading' || item.status === 'pending',
  ).length;
  const currentCount = uploadedCount + uploadingCount;
  if (props.maxCount === undefined) return true; // 没有限制，可以继续上传
  return currentCount < props.maxCount;
});

// 统一的文件名获取
const getCurrentFileName = () => {
  if (isMultiple.value) return '';
  return singleFileUpload.displayFileName.value;
};

// 统一的图标类名获取
const getCurrentFileIconClass = () => {
  if (isMultiple.value) return '';
  return singleFileUpload.getFileIconClass.value;
};

// 统一的图标 SVG 获取
const getCurrentFileIconSvg = () => {
  if (isMultiple.value) return '';
  return singleFileUpload.getFileIconSvg.value;
};

// 将多文件 upload item 状态映射为 FileStatus 组件状态
const getMultiFileStatus = (
  file: AttachmentData,
): 'error' | 'loading' | 'success' => {
  const itemStatus = multipleFileUpload.getUploadItem(file)?.status;
  if (itemStatus === 'uploading' || itemStatus === 'pending') return 'loading';
  if (itemStatus === 'error') return 'error';
  return 'success';
};

/** ****************************** 预览处理 ********************************/

// 获取当前要预览的文件
const getPreviewTargetFile = (
  file?: AttachmentData,
): AttachmentData | undefined => {
  if (file) return file;
  return singleFileUpload.fileData.value || undefined;
};

// 获取附件预览地址
const getPreviewFileUrl = (file: AttachmentData): string => {
  return resolveImageUrl(
    file.fileUrl || file.url || file.name || file.fileOriginName || '',
  );
};

// 判断是否为可播放的视频文件
const isPlayableVideoFile = (file: AttachmentData): boolean => {
  const fileType = (file.type || file.fileSuffix || '').toLowerCase();
  const fileText = (
    file.name ||
    file.fileOriginName ||
    file.url ||
    file.fileUrl ||
    ''
  ).toLowerCase();

  if (fileType.startsWith('video/')) return true;

  return /\.(mp4|webm|ogg|mov|m4v|avi|mkv)$/i.test(fileText);
};

// 统一的操作方法
const handleFilePreview = (file?: AttachmentData) => {
  const targetFile = getPreviewTargetFile(file);

  if (targetFile && isPlayableVideoFile(targetFile)) {
    videoPreviewUrl.value = getPreviewFileUrl(targetFile);
    videoPreviewName.value = targetFile.name || targetFile.fileOriginName || '';
    if (videoPreviewUrl.value) {
      videoPreviewModalApi.setState({
        title:
          videoPreviewName.value ||
          t('components.fileUpload.videoPreviewTitle'),
      });
      videoPreviewModalApi.open();
    }
    emit('preview', targetFile);
    return;
  }

  if (isMultiple.value && file) {
    multipleFileUpload.handlePreview(file);
  } else {
    singleFileUpload.handlePreview();
  }
};

const handleFileDownload = (file?: AttachmentData) => {
  if (isMultiple.value && file) {
    multipleFileUpload.handleDownload(file);
  } else {
    singleFileUpload.handleDownload();
  }
};

const handleFileRemove = (file?: AttachmentData) => {
  if (isMultiple.value && file) {
    multipleFileUpload.handleRemove(file);
  } else {
    singleFileUpload.handleRemove();
  }
};

const handleMultipleReorder = (files: AttachmentData[]) => {
  emit('update:modelValue', restoreModelShape(files));
};

const getAttachmentKey = (file: AttachmentData) =>
  file.fileUrl || file.url || file.name || '';

/**
 * 禁用态收起上传入口：详情抽屉里不该出现「点击上传」。多文件的列表在 ElUpload
 * 之外，可以整块收起；单文件的行本身由 ElUpload 承载，有值时仍要留着供预览下载。
 */
const showUploadTrigger = computed(() => {
  if (!props.disabled) return true;
  return !isMultiple.value && !isEmpty.value;
});
</script>

<template>
  <div class="file-upload">
    <!-- 统一的 el-upload 组件（多文件已达上限时不再渲染上传区域） -->
    <ElUpload
      v-if="showUploadTrigger && (!isMultiple || canUploadMore)"
      class="file-uploader"
      :class="{
        'file-uploader--selected': selected && !isEmpty && !isError,
        'file-uploader--error': isError,
      }"
      :show-file-list="false"
      :multiple="isMultiple"
      :before-upload="beforeUpload"
      :http-request="handleUpload"
      :disabled="disabled || loading || (isMultiple && !canUploadMore)"
      :accept="acceptAttr"
    >
      <!-- 多文件模式：只显示占位符 -->
      <template v-if="isMultiple" #trigger>
        <div v-if="canUploadMore" class="upload-placeholder">
          <ElIcon class="upload-icon" :size="16">
            <Upload />
          </ElIcon>
          <div class="upload-text">{{ placeholder }}</div>
        </div>
      </template>

      <!-- 单文件模式：只传当前状态，由 FileStatus 内部判断展示 loading/error/success -->
      <template v-if="!isMultiple">
        <!-- 加载状态 -->
        <FileStatus
          v-if="singleFileStatus"
          :status="singleFileStatus"
          :disabled="disabled"
          :file="singleFileUpload.fileData.value || undefined"
          :file-name="getCurrentFileName()"
          :icon-class="getCurrentFileIconClass()"
          :icon-svg="getCurrentFileIconSvg()"
          :progress="singleFileUpload.uploadProgress.value"
          :progress-text="singleFileUpload.progressText.value"
          :error-message="singleFileUpload.displayErrorMessage.value"
          :show-preview="showPreview"
          :show-download="showDownload"
          :show-remove="showRemove"
          :on-preview="handleFilePreview"
          :on-download="handleFileDownload"
          :on-remove="handleFileRemove"
        />

        <!-- 无文件：显示上传占位符 -->
        <div v-else class="upload-placeholder">
          <ElIcon class="upload-icon" :size="16">
            <Upload />
          </ElIcon>
          <div class="upload-text">{{ placeholder }}</div>
        </div>
      </template>
    </ElUpload>

    <!-- 多文件模式：文件列表（含上传中的文件） -->
    <div
      v-if="
        isMultiple &&
        (!isEmpty || multipleFileUpload.uploadItems.value.size > 0)
      "
      class="file-list"
    >
      <!-- 上传中的文件 -->
      <div
        v-for="[fileId, item] in multipleFileUpload.uploadItems.value"
        :key="fileId"
        class="file-item"
      >
        <FileStatus
          :status="
            item.status === 'uploading' || item.status === 'pending'
              ? 'loading'
              : item.status === 'error'
                ? 'error'
                : 'success'
          "
          :disabled="disabled"
          :file="item.result"
          :file-name="item.file.name"
          :progress="item.progress"
          :progress-text="`${item.progress}%`"
          :error-message="item.error"
          :show-preview="showPreview"
          :show-download="showDownload"
          :show-remove="showRemove"
          :on-preview="handleFilePreview"
          :on-download="handleFileDownload"
          :on-remove="() => multipleFileUpload.handleRemoveUploadItem(fileId)"
        />
      </div>
      <!-- 已上传的文件 -->
      <VueDraggable
        class="file-list__uploaded"
        :model-value="multipleFileUpload.fileList.value"
        :disabled="disabled || loading"
        :item-key="getAttachmentKey"
        @update:model-value="handleMultipleReorder"
      >
        <div
          v-for="(file, index) in multipleFileUpload.fileList.value"
          :key="`uploaded-${file.fileUrl || file.url || file.name || index}`"
          class="file-item"
          :class="{
            'file-item--selected': selected && index === 0,
            'file-item--error':
              multipleFileUpload.getUploadItem(file)?.status === 'error',
          }"
        >
          <FileStatus
            :status="getMultiFileStatus(file)"
            :disabled="disabled"
            :file="file"
            :file-name="file.name"
            :icon-class="multipleFileUpload.getFileIconClass(file)"
            :icon-svg="multipleFileUpload.getFileIconSvg(file)"
            :progress="multipleFileUpload.getUploadItem(file)?.progress || 0"
            :progress-text="`${multipleFileUpload.getUploadItem(file)?.progress || 0}%`"
            :error-message="multipleFileUpload.getUploadItem(file)?.error"
            :show-preview="showPreview"
            :show-download="showDownload"
            :show-remove="showRemove"
            :on-preview="handleFilePreview"
            :on-download="handleFileDownload"
            :on-remove="handleFileRemove"
          />
        </div>
      </VueDraggable>
    </div>

    <!-------------------------- 视频预览 -------------------------->
    <VideoPreviewModal width="720">
      <div class="file-upload__video-preview">
        <video
          v-if="videoPreviewUrl"
          class="file-upload__video-player"
          :src="videoPreviewUrl"
          controls
          autoplay
          playsinline
        >
          {{ t('components.fileUpload.videoPreviewUnsupported') }}
        </video>
      </div>
    </VideoPreviewModal>
  </div>
</template>

<style scoped lang="scss">
.file-upload {
  display: block;
  width: 100%;

  .file-uploader {
    width: calc(100% - 20px);
    padding: 0 10px;
    border: 1px solid var(--el-border-color);
    border-radius: 6px;
    transition: border-color var(--el-transition-duration-fast);

    &:hover:not(.file-uploader--error) {
      border-color: var(--el-color-primary);
    }

    // 选中状态：主题色边框
    &--selected {
      background-color: var(--el-bg-color);
      border: 2px solid var(--el-color-primary);
    }

    // 错误状态：红色边框和虚线边框
    &--error {
      position: relative;
      background-color: var(--el-bg-color);
      border: 1px solid var(--el-color-danger);

      // &::before {
      //   content: '';
      //   position: absolute;
      //   top: -2px;
      //   left: -2px;
      //   right: -2px;
      //   bottom: -2px;
      //   border: 1px dashed var(--el-color-danger);
      //   border-radius: 6px;
      //   pointer-events: none;
      // }
    }

    :deep(.el-upload) {
      position: relative;
      width: 100%;
      overflow: hidden;
      cursor: pointer;
      border-radius: 6px;
      transition: var(--el-transition-duration-fast);
    }
  }

  // 上传占位符
  .upload-placeholder {
    display: flex;
    gap: 8px;
    align-items: center;
    justify-content: center;
    color: var(--el-text-color-secondary);
    border-radius: 6px;

    .upload-icon {
      color: var(--el-text-color-placeholder);
    }

    .upload-text {
      font-size: 14px;
    }
  }

  // 文件信息（公共样式）
  .file-info {
    display: flex;
    flex: 1;
    gap: 12px;
    align-items: center;
    min-width: 0;
  }

  // 文件图标包装器（公共样式）
  .file-icon-wrapper {
    display: flex;
    flex-shrink: 0;
    align-items: center;
    justify-content: center;
    width: 32px;
    height: 32px;
    background-color: var(--el-bg-color);
    border-radius: 4px;

    // 文件类型背景色
    &.file-icon--pdf {
      background-color: #dc3545;
    }

    &.file-icon--word {
      background-color: #2b579a;
    }

    &.file-icon--excel {
      background-color: #1d6f42;
    }

    &.file-icon--powerpoint {
      background-color: #d04423;
    }

    &.file-icon--image {
      background-color: #4caf50;
    }

    &.file-icon--video {
      background-color: #ff5722;
    }

    &.file-icon--audio {
      background-color: #9c27b0;
    }

    &.file-icon--archive {
      background-color: #ff9800;
    }

    &.file-icon--text {
      background-color: #607d8b;
    }

    &.file-icon--code {
      background-color: #2196f3;
    }

    &.file-icon--default {
      background-color: var(--el-fill-color-light);
    }

    // 错误状态
    &--error {
      background-color: var(--el-bg-color);
      border: 1px solid var(--el-color-danger);
    }

    .file-icon {
      color: #fff;
    }

    &.file-icon--default .file-icon {
      color: var(--el-text-color-primary);
    }

    &--error .file-icon {
      color: var(--el-color-danger);
    }
  }

  // 文件详情（公共样式）
  .file-details {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 4px;
    min-width: 0;

    .file-name {
      overflow: hidden;
      text-overflow: ellipsis;
      font-size: 14px;
      font-weight: 500;
      color: var(--el-text-color-primary);
      white-space: nowrap;
    }

    .file-size {
      font-size: 12px;
      color: var(--el-text-color-secondary);
    }

    .file-error-text {
      font-size: 12px;
      font-weight: 500;
      color: var(--el-color-danger);
    }
  }

  // 文件操作按钮（公共样式）
  .file-actions {
    display: flex;
    flex-shrink: 0;
    gap: 12px;
    align-items: center;
    margin-left: 12px;

    .file-action-icon {
      font-size: 18px;
      color: var(--el-text-color-secondary);
      cursor: pointer;
      transition: color var(--el-transition-duration-fast);

      &:hover {
        color: var(--el-color-primary);
      }
    }
  }

  // 进度条（公共样式）
  .upload-progress-bar {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 3px;
    overflow: hidden;
    background-color: var(--el-fill-color-darker);
  }

  .upload-progress-fill {
    height: 100%;
    background-color: var(--el-color-primary);
    transition: width 0.3s ease;
  }

  // 加载状态
  .upload-loading {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;

    .file-name {
      height: 25px;
      line-height: 25px;
    }

    .file-size {
      height: 25px;
      line-height: 25px;
    }
  }

  // 文件容器
  .file-container,
  .file-item {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    min-height: 60px;
    background-color: var(--el-bg-color);

    &--error {
      flex-direction: column;
      align-items: flex-start;

      .file-info {
        width: 100%;
      }

      .file-actions {
        position: absolute;
        top: 12px;
        right: 16px;
      }

      .file-error-message {
        width: 100%;
        height: 16px;
        padding-left: 44px;
        font-size: 12px;
        line-height: 16px;
        color: var(--el-color-danger);
      }
    }
  }

  .file-list__uploaded {
    display: contents;
  }

  // 多文件列表
  .file-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: calc(100% - 20px);
    margin-top: 8px;
  }

  // 多文件列表项
  .file-item {
    padding: 0 10px;
    cursor: grab;
    border: 1px solid var(--el-border-color);
    border-radius: 6px;
    transition: border-color var(--el-transition-duration-fast);

    &:hover:not(.file-item--error) {
      border-color: var(--el-color-primary);
    }

    &--selected {
      border: 2px solid var(--el-color-primary);
    }

    &--error {
      border: 1px solid var(--el-color-danger);
    }

    .upload-progress-bar {
      border-radius: 0 0 6px 6px;
    }

    .file-error-message {
      position: absolute;
      bottom: -20px;
      left: 44px;
      font-size: 12px;
      color: var(--el-color-danger);
      white-space: nowrap;
    }
  }

  .file-item:active {
    cursor: grabbing;
  }

  .file-upload__video-preview {
    display: flex;
    justify-content: center;
    width: 100%;
  }

  .file-upload__video-player {
    width: 100%;
    max-height: 70vh;
    background-color: #000;
    border-radius: 8px;
  }

  // 禁用只关掉上传入口：文件行仍要能预览与下载
  :deep(.is-disabled) {
    cursor: not-allowed;

    .upload-placeholder {
      pointer-events: none;
      opacity: 0.6;
    }
  }
}
</style>
