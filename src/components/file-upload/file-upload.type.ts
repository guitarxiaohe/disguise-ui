/**
 * 附件数据结构（与后端接口保持一致）
 */
export interface AttachmentData {
  /** 文件名称 */
  fileOriginName?: string;
  /** 兼容前端组件使用的文件名称 */
  name?: string;
  /** 文件类型 */
  fileSuffix?: string;
  /** 兼容前端组件使用的文件类型 */
  type?: string;
  /** 文件URL 或 key */
  fileUrl?: string;
  /** 兼容前端组件使用的文件地址 */
  url?: string;
  /** 文件大小 */
  fileSizeInfo?: number;
  /** 兼容前端组件使用的文件大小 */
  size?: number;
}

/**
 * 文件上传组件 Props
 */
export interface FileUploadProps {
  /** 文件数据（支持 v-model，可以是字符串 URL、AttachmentData 对象或数组） */
  modelValue?: AttachmentData | AttachmentData[] | string;

  /** 是否禁用 */
  disabled?: boolean;

  /** 文件大小限制（MB），默认 5MB */
  maxSize?: number;

  /**
   * 允许的文件类型。
   * 支持 `.pdf`、`pdf`、`image/*`、`application/pdf` 四种写法，
   * 裸后缀会自动按后缀匹配，文件选择器与上传前校验共用同一份归一化结果。
   */
  accept?: string[];

  /**
   * 文件显示宽度（px）
   * @deprecated 当前实现未使用，仅为兼容既有调用保留，尺寸请用外层容器控制
   */
  width?: number;

  /**
   * 文件显示高度（px）
   * @deprecated 当前实现未使用，仅为兼容既有调用保留，尺寸请用外层容器控制
   */
  height?: number;

  /** 是否显示文件预览 */
  showPreview?: boolean;

  /** 是否显示下载按钮 */
  showDownload?: boolean;

  /** 是否显示删除按钮；上传中该按钮作为「取消」入口 */
  showRemove?: boolean;

  /** 自定义文件名称显示 */
  fileName?: string;

  /** 占位符文本 */
  placeholder?: string;

  /** 是否选中（显示蓝色边框） */
  selected?: boolean;

  /** 错误信息（显示错误状态） */
  errorMessage?: string;

  /**
   * 最大文件数量限制，同时决定单文件/多文件模式：
   * - 未设置或为 1：单文件模式，此时 modelValue 为数组只取首项，
   *   回写会保持数组形态（见 update:modelValue）
   * - 大于 1：多文件模式，限制最大文件数量，超出后拒绝继续选择
   */
  maxCount?: number;

  /** OSS 保存目录，相对 attachment/v3 */
  baseFolder?: string;

  /** 是否给图片加中心水印 */
  addWatermark?: boolean;

  /** 静默模式：不弹出组件内置的上传成功/失败提示，由宿主自行处理 */
  silent?: boolean;
}

/**
 * 文件上传组件 Emits
 */
export interface FileUploadEmits {
  (
    e: 'update:modelValue',
    value: AttachmentData | AttachmentData[] | string | undefined,
  ): void;
  (e: 'uploadSuccess', file: AttachmentData): void;
  (e: 'uploadError', error: Error): void;
  /** 删除已上传附件、取消上传中的附件时都会触发 */
  (e: 'remove', file: AttachmentData): void;
  (e: 'preview', file: AttachmentData): void;
  (e: 'download', file: AttachmentData): void;
}
