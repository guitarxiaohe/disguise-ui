<script setup lang="ts">
import type { Editor } from '@tiptap/vue-3';
import type {
  RichTextEditorProps,
  RichTextTool,
  RichTextToolContext,
  RichTextToolPredicate,
} from './index.type';

import { computed, ref, watch } from 'vue';

import { Extension, Node, mergeAttributes } from '@tiptap/core';
import Color from '@tiptap/extension-color';
import FontFamily from '@tiptap/extension-font-family';
import Highlight from '@tiptap/extension-highlight';
import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { Table } from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';
import TextAlign from '@tiptap/extension-text-align';
import {
  BackgroundColor,
  FontSize,
  LineHeight,
  TextStyle,
} from '@tiptap/extension-text-style';
import Underline from '@tiptap/extension-underline';
import StarterKit from '@tiptap/starter-kit';
import { EditorContent, useEditor } from '@tiptap/vue-3';
import ImageUploadProgress from './image-upload-progress.vue';
import {
  resolveImageSrc,
  resolveLinkHref,
  sanitizePastedImages,
  selectImageFiles,
} from './media-policy';
import { ResizableImage } from './resizable-image';
import { useImageUploads } from './use-image-uploads';
import {
  ElButton,
  ElDialog,
  ElForm,
  ElFormItem,
  ElInput,
  ElMessage,
  ElOption,
  ElSelect,
} from 'element-plus';
import type { InputInstance } from 'element-plus';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Eraser,
  Highlighter,
  ImageUpscale,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Palette,
  Quote,
  Redo2,
  Strikethrough,
  Table2,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-vue-next';

import { $t as t } from '@/runtime/i18n';

type AlignValue = 'center' | 'justify' | 'left' | 'right';
type BlockType = 'blockquote' | 'h1' | 'h2' | 'h3' | 'paragraph';
type TableCommand =
  | 'addColumnAfter'
  | 'addColumnBefore'
  | 'addRowAfter'
  | 'addRowBefore'
  | 'deleteColumn'
  | 'deleteRow'
  | 'deleteTable'
  | 'insertTable';

const props = withDefaults(
  defineProps<RichTextEditorProps<Record<string, unknown>>>(),
  {
    editable: true,
    maxHeight: '400px',
    modelValue: '',
    placeholder: '',
    imageUploadConcurrency: 3,
    imageBaseFolder: 'rich-text',
    imageMaxSize: 5,
    imageMaxCount: 10,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

const FONT_FAMILIES = [
  { label: 'System Font', value: '' },
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Georgia', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", Times, serif' },
  { label: 'Courier New', value: '"Courier New", Courier, monospace' },
] as const;

const FONT_SIZES = [
  '12px',
  '14px',
  '16px',
  '18px',
  '20px',
  '24px',
  '32px',
] as const;

const sourceValue = ref(props.modelValue);
const sourceMode = ref(false);
const fullscreen = ref(false);
const editorVersion = ref(0);
// 只有文档内容变化才重算 HTML，纯光标移动不触发全文 getHTML。
const contentVersion = ref(0);
const linkDialogVisible = ref(false);
const linkUrlInput = ref<InputInstance>();
const linkError = ref('');
const linkForm = ref({ url: '', text: '', title: '', target: '_self' });
const imageInput = ref<HTMLInputElement>();
const imageDialogVisible = ref(false);
const imageWidthInput = ref<InputInstance>();
const imageSizeForm = ref({ width: '', height: '' });
const imageSizeErrors = ref({ width: '', height: '' });
let imageTarget:
  | {
      position: number;
      node: NonNullable<ReturnType<Editor['state']['doc']['nodeAt']>>;
    }
  | undefined;
const {
  items: imageUploads,
  uploading: uploadingImages,
  visible: imageUploadVisible,
  upload: uploadImages,
  retry: retryImageUpload,
  cancel: cancelImageUpload,
  remove: removeImageUploadItem,
} = useImageUploads({
  concurrency: () => props.imageUploadConcurrency,
  baseFolder: () => props.imageBaseFolder,
});
let pendingImagePosition: number | undefined;
// 上传期间的插入锚点，条目全部结束后由事务重映射统一清理。
const insertAnchors = new Set<{ position: number }>();
let linkSelection: { from: number; to: number } | undefined;
let originalLinkText = '';

const resolvedPlaceholder = computed(
  () => props.placeholder || t('components.richTextEditor.placeholder'),
);

const StyledDiv = Node.create({
  name: 'styledDiv',
  group: 'block',
  content: 'block*',
  defining: true,
  addAttributes() {
    return {
      class: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('class'),
      },
      style: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('style'),
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes), 0];
  },
});

const PreserveBlockAttributes = Extension.create({
  name: 'preserveBlockAttributes',
  addGlobalAttributes() {
    return [
      {
        types: [
          'paragraph',
          'heading',
          'blockquote',
          'bulletList',
          'orderedList',
          'listItem',
          'table',
          'tableRow',
          'tableCell',
          'tableHeader',
        ],
        attributes: {
          class: {
            default: null,
            parseHTML: (element: HTMLElement) => element.getAttribute('class'),
          },
          style: {
            default: null,
            parseHTML: (element: HTMLElement) => element.getAttribute('style'),
          },
        },
      },
    ];
  },
});

const StyledLink = Link.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      class: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('class'),
      },
      style: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute('style'),
      },
    };
  },
});

type PositionMapper = { map(pos: number, assoc?: number): number };

/**
 * 上传完成或协同更新都会移动文档内容，弹窗里保存的位置必须跟着事务重映射，
 * 否则 setTextSelection 会吞掉或改错文本；区间已失效时直接退出编辑。
 */
function remapStoredPositions(mapping: PositionMapper) {
  if (pendingImagePosition !== undefined)
    pendingImagePosition = mapping.map(pendingImagePosition);
  if (imageTarget) imageTarget.position = mapping.map(imageTarget.position);
  // 没有条目在途时锚点都已失效，直接丢弃避免无限累积。
  if (!uploadingImages.value) {
    insertAnchors.clear();
  } else {
    for (const anchor of insertAnchors)
      anchor.position = mapping.map(anchor.position);
  }
  if (!linkSelection) return;
  const collapsed = linkSelection.from === linkSelection.to;
  const from = mapping.map(linkSelection.from, 1);
  const to = collapsed ? from : mapping.map(linkSelection.to, -1);
  if (!collapsed && to <= from) {
    linkSelection = undefined;
    linkDialogVisible.value = false;
    return;
  }
  linkSelection = { from, to };
}

const editor = useEditor({
  content: props.modelValue,
  editable: props.editable,
  extensions: [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: false,
      underline: false,
    }),
    TextStyle,
    StyledDiv,
    PreserveBlockAttributes,
    Color,
    BackgroundColor,
    FontSize,
    LineHeight,
    FontFamily,
    Highlight.configure({ multicolor: true }),
    Underline,
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    Table.configure({
      HTMLAttributes: { class: 'rich-text-table' },
      resizable: true,
    }),
    TableRow,
    TableHeader,
    TableCell,
    Placeholder.configure({
      placeholder: resolvedPlaceholder.value,
    }),
    ResizableImage,
    StyledLink.configure({
      HTMLAttributes: { rel: 'noopener noreferrer', target: '_self' },
      openOnClick: 'whenNotEditable',
      // protocols 只能扩充 TipTap 内置协议表，白名单需要由 isAllowedUri 生效。
      isAllowedUri: (url) => resolveLinkHref(url ?? '') !== null,
    }),
  ],
  editorProps: {
    attributes: {
      class: 'tiptap-editor-content',
    },
    handleClick(view, _pos, event) {
      if (!props.editable || event.ctrlKey || event.metaKey) return false;
      const image = (event.target as HTMLElement).closest('img');
      if (image) {
        event.preventDefault();
        editor.value?.commands.setNodeSelection(view.posAtDOM(image, 0));
        imageUploadVisible.value = false;
        return true;
      }
      const link = (event.target as HTMLElement).closest('a');
      if (!link) return false;
      event.preventDefault();
      editor.value?.commands.setTextSelection({
        from: view.posAtDOM(link, 0),
        to: view.posAtDOM(link, link.childNodes.length),
      });
      addLink();
      return true;
    },
    handleDoubleClick(view, _pos, event) {
      if (!props.editable || event.ctrlKey || event.metaKey) return false;
      const image = (event.target as HTMLElement).closest('img');
      if (!image) return false;
      event.preventDefault();
      editor.value?.commands.setNodeSelection(view.posAtDOM(image, 0));
      openImageSize();
      return true;
    },
    handlePaste(view, event) {
      const files = getClipboardImageFiles(event.clipboardData);
      if (files.length) {
        const { accepted, countExceeded, oversized } = selectImageFiles(files, {
          maxCount: props.imageMaxCount,
          maxSize: props.imageMaxSize,
        });
        notifyRejectedImages(oversized, countExceeded);
        if (accepted.length)
          void uploadAndInsertImages(accepted, view.state.selection.from);
        return true;
      }
      return sanitizePastedHtml(view, event);
    },
    handleDrop(view, event) {
      const files = Array.from(event.dataTransfer?.files ?? []).filter((file) =>
        file.type.startsWith('image/'),
      );
      if (!files.length) return false;
      const { accepted, countExceeded, oversized } = selectImageFiles(files, {
        maxCount: props.imageMaxCount,
        maxSize: props.imageMaxSize,
      });
      notifyRejectedImages(oversized, countExceeded);
      if (!accepted.length) return true;
      void uploadAndInsertImages(
        accepted,
        view.posAtCoords({
          left: event.clientX,
          top: event.clientY,
        })?.pos ?? view.state.selection.from,
      );
      return true;
    },
  },
  onTransaction: ({ transaction }) => {
    if (transaction.docChanged) {
      remapStoredPositions(transaction.mapping);
      contentVersion.value += 1;
    }
    editorVersion.value += 1;
  },
  onUpdate: ({ editor }) => {
    const html = editor.getHTML();
    sourceValue.value = html;
    emit('update:modelValue', html);
  },
});

const editingDisabled = computed(() => !props.editable);

function getCurrentValue() {
  return sourceMode.value
    ? sourceValue.value
    : (editor.value?.getHTML() ?? props.modelValue);
}

function updateValue(value: string) {
  sourceValue.value = value;
  if (!editor.value || editor.value.getHTML() === value) return;
  editor.value.commands.setContent(value, { emitUpdate: true });
}

const richTextToolContext = computed<
  RichTextToolContext<Record<string, unknown>>
>(() => {
  void contentVersion.value;
  // 源码模式下 value 取 textarea 的内容，切换本身也要让上下文失效。
  void sourceMode.value;
  return {
    ...(props.toolContext ?? {}),
    editable: props.editable,
    editor: editor.value as Editor,
    getValue: getCurrentValue,
    updateValue,
    value: getCurrentValue(),
  };
});

function resolveToolPredicate(
  predicate: RichTextToolPredicate<Record<string, unknown>> | undefined,
  fallback: boolean,
) {
  if (typeof predicate === 'function') {
    return predicate(richTextToolContext.value);
  }
  return predicate ?? fallback;
}

const resolvedRichTextTools = computed(() => {
  void editorVersion.value;
  return (props.richTextTools ?? [])
    .filter((tool) => resolveToolPredicate(tool.visible, true))
    .map((tool, index) => ({ index, tool }))
    .sort(
      (left, right) =>
        (left.tool.order ?? 0) - (right.tool.order ?? 0) ||
        left.index - right.index,
    )
    .map(({ tool }) => tool);
});

function isToolDisabled(tool: RichTextTool<Record<string, unknown>>) {
  return editingDisabled.value || resolveToolPredicate(tool.disabled, false);
}

async function runRichTextTool(tool: RichTextTool<Record<string, unknown>>) {
  if (!('onClick' in tool) || !tool.onClick || isToolDisabled(tool)) return;
  await tool.onClick(richTextToolContext.value);
}

const blockType = computed<BlockType>({
  get() {
    void editorVersion.value;
    if (editor.value?.isActive('heading', { level: 1 })) return 'h1';
    if (editor.value?.isActive('heading', { level: 2 })) return 'h2';
    if (editor.value?.isActive('heading', { level: 3 })) return 'h3';
    if (editor.value?.isActive('blockquote')) return 'blockquote';
    return 'paragraph';
  },
  set(value) {
    setBlockType(value);
  },
});

const fontFamily = computed<string>({
  get() {
    void editorVersion.value;
    return String(editor.value?.getAttributes('textStyle').fontFamily ?? '');
  },
  set(value) {
    const chain = editor.value?.chain().focus();
    if (!chain) return;
    if (value) chain.setFontFamily(value).run();
    else chain.unsetFontFamily().run();
  },
});

const fontSize = computed<string>({
  get() {
    void editorVersion.value;
    return String(editor.value?.getAttributes('textStyle').fontSize ?? '16px');
  },
  set(value) {
    editor.value?.chain().focus().setFontSize(value).run();
  },
});

watch(
  () => props.modelValue,
  (value) => {
    const nextValue = value ?? '';
    sourceValue.value = nextValue;
    if (editor.value && editor.value.getHTML() !== nextValue) {
      editor.value.commands.setContent(nextValue, { emitUpdate: false });
    }
  },
);

watch(
  () => props.editable,
  (value) => {
    editor.value?.setEditable(value);
  },
);

watch(resolvedPlaceholder, (value) => {
  const placeholderExtension = editor.value?.extensionManager.extensions.find(
    (extension) => extension.name === 'placeholder',
  );
  if (!placeholderExtension) return;

  placeholderExtension.options.placeholder = value;
  editor.value?.view.dispatch(editor.value.state.tr);
});

function runEditorCommand(command: (editor: Editor) => void) {
  if (!editor.value || editingDisabled.value) return;
  command(editor.value);
  editorVersion.value += 1;
}

function setBlockType(value: BlockType) {
  runEditorCommand((editor) => {
    const chain = editor.chain().focus();
    if (value === 'paragraph') chain.setParagraph().run();
    if (value === 'h1') chain.toggleHeading({ level: 1 }).run();
    if (value === 'h2') chain.toggleHeading({ level: 2 }).run();
    if (value === 'h3') chain.toggleHeading({ level: 3 }).run();
    if (value === 'blockquote') chain.toggleBlockquote().run();
  });
}

function applySourceValue() {
  if (!editor.value || editor.value.getHTML() === sourceValue.value) return;
  editor.value.commands.setContent(sourceValue.value, { emitUpdate: true });
}

function toggleSourceMode() {
  if (sourceMode.value) {
    applySourceValue();
  } else {
    sourceValue.value = editor.value?.getHTML() ?? props.modelValue;
  }
  sourceMode.value = !sourceMode.value;
}

function addLink() {
  const currentEditor = editor.value;
  if (!currentEditor || editingDisabled.value || sourceMode.value) return;
  currentEditor.commands.extendMarkRange('link');
  const { from, to } = currentEditor.state.selection;
  linkSelection = { from, to };
  originalLinkText = currentEditor.state.doc.textBetween(from, to, '\n');
  const attributes = currentEditor.getAttributes('link');
  linkForm.value = {
    url: attributes.href ?? '',
    text: originalLinkText,
    title: attributes.title ?? '',
    target: attributes.target === '_blank' ? '_blank' : '_self',
  };
  linkError.value = '';
  linkDialogVisible.value = true;
}

function saveLink() {
  const currentEditor = editor.value;
  if (!currentEditor || editingDisabled.value || sourceMode.value) return;
  if (!linkSelection) {
    // 文档更新已让区间失效，不再套用过期位置。
    linkDialogVisible.value = false;
    return;
  }
  const url = linkForm.value.url.trim();
  const href = resolveLinkHref(url);
  if (!href) {
    linkError.value = t('components.richTextEditor.linkUrlInvalid');
    linkUrlInput.value?.focus();
    return;
  }
  const attributes = {
    href,
    title: linkForm.value.title.trim() || null,
    target: linkForm.value.target,
    rel: 'noopener noreferrer',
  };
  if (!currentEditor.can().setLink(attributes)) {
    linkError.value = t('components.richTextEditor.linkUrlInvalid');
    linkUrlInput.value?.focus();
    return;
  }

  const text = linkForm.value.text || url;
  const chain = currentEditor.chain().focus().setTextSelection(linkSelection);
  if (text === originalLinkText && linkSelection.from !== linkSelection.to) {
    chain.setLink(attributes).run();
  } else {
    const marks = currentEditor.state.doc
      .resolve(linkSelection.from)
      .marks()
      .filter((mark) => mark.type.name !== 'link')
      .map((mark) => mark.toJSON());
    chain
      .insertContent({
        type: 'text',
        text,
        marks: [...marks, { type: 'link', attrs: attributes }],
      })
      .command(({ tr }) => {
        tr.removeStoredMark(currentEditor.schema.marks.link!);
        tr.setMeta('preventAutolink', true);
        return true;
      })
      .run();
  }
  linkDialogVisible.value = false;
}

function removeLink() {
  linkDialogVisible.value = false;
  if (!linkSelection || editingDisabled.value || sourceMode.value) return;
  editor.value
    ?.chain()
    .focus()
    .setTextSelection(linkSelection)
    .unsetLink()
    .run();
}

function preserveToolbarSelection(event: MouseEvent) {
  if ((event.target as HTMLElement).closest('button')) event.preventDefault();
}

function addImage() {
  if (editingDisabled.value || sourceMode.value || uploadingImages.value)
    return;
  pendingImagePosition = editor.value?.state.selection.from;
  imageInput.value?.click();
}

function openImageSize() {
  const currentEditor = editor.value;
  if (!currentEditor || editingDisabled.value || sourceMode.value) return;
  const position = currentEditor.state.selection.from;
  const node = currentEditor.state.doc.nodeAt(position);
  if (node?.type.name !== 'image' || !currentEditor.isActive('image')) return;
  const dom = currentEditor.view.nodeDOM(position);
  const element = dom instanceof HTMLElement ? dom.querySelector('img') : null;
  if (!(element instanceof HTMLImageElement)) return;
  imageTarget = { position, node };
  imageSizeForm.value = {
    width: element.style.width || String(node.attrs.width ?? ''),
    height: element.style.height || String(node.attrs.height ?? ''),
  };
  imageSizeErrors.value = { width: '', height: '' };
  imageUploadVisible.value = false;
  imageDialogVisible.value = true;
}

function normalizeImageDimension(value: string) {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed || trimmed === 'auto') return 'auto';
  const match = trimmed.match(/^(\d+(?:\.\d+)?|\.\d+)\s*(px|%)?$/);
  if (!match || !Number.isFinite(Number(match[1])) || Number(match[1]) <= 0)
    return undefined;
  return `${Number(match[1])}${match[2] || 'px'}`;
}

function resetImageSize() {
  imageSizeForm.value = { width: '', height: '' };
  imageSizeErrors.value = { width: '', height: '' };
}

function saveImageSize() {
  const currentEditor = editor.value;
  if (
    !currentEditor ||
    !imageTarget ||
    editingDisabled.value ||
    sourceMode.value
  )
    return;
  const width = normalizeImageDimension(imageSizeForm.value.width);
  const height = normalizeImageDimension(imageSizeForm.value.height);
  const invalidMessage = t('components.richTextEditor.imageSizeInvalid');
  imageSizeErrors.value = {
    width: width === undefined ? invalidMessage : '',
    height: height === undefined ? invalidMessage : '',
  };
  if (width === undefined || height === undefined) return;
  const { position, node } = imageTarget;
  // 上传或外部更新可能在弹窗打开期间改变文档，避免修改到另一张图片。
  if (currentEditor.state.doc.nodeAt(position) !== node) {
    imageDialogVisible.value = false;
    return;
  }
  const style = document.createElement('span').style;
  style.cssText = node.attrs.style || '';
  style.setProperty('width', width);
  style.setProperty('height', height);
  currentEditor
    .chain()
    .focus()
    .setNodeSelection(position)
    .updateAttributes('image', {
      width: width.endsWith('px') ? Number.parseFloat(width) : null,
      height: height.endsWith('px') ? Number.parseFloat(height) : null,
      style: style.cssText,
    })
    .setNodeSelection(position)
    .run();
  imageDialogVisible.value = false;
}

function getClipboardImageFiles(data: DataTransfer | null) {
  if (!data) return [];
  const files = Array.from(data.files).filter((file) =>
    file.type.startsWith('image/'),
  );
  for (const item of Array.from(data.items)) {
    if (!item.type.startsWith('image/')) continue;
    const file = item.getAsFile();
    if (
      file &&
      !files.some(
        (existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.type === file.type,
      )
    ) {
      files.push(file);
    }
  }
  return files;
}

async function uploadAndInsertImages(files: File[], position?: number) {
  const currentEditor = editor.value;
  if (!currentEditor || editingDisabled.value || sourceMode.value) return;
  // 并发上传完成顺序不确定，用随事务重映射的锚点确定插入位置。
  const anchor = { position: position ?? currentEditor.state.doc.content.size };
  if (position !== undefined) insertAnchors.add(anchor);
  await uploadImages(
    files,
    (url, item, retry) => {
      if (currentEditor.isDestroyed) return;
      // 宿主上传实现返回的地址同样要过白名单，避免非法协议写进文档。
      const src = resolveImageSrc(url);
      if (!src) {
        ElMessage.error(t('components.richTextEditor.imageUploadError'));
        return;
      }
      const attrs = {
        src,
        alt: props.imageAlt ?? item.name,
        imageUploadId: item.id,
      };
      const chain = currentEditor.chain();
      if (retry || position === undefined) {
        chain.focus().insertContent({ type: 'image', attrs });
      } else {
        chain.insertContentAt(
          Math.min(anchor.position, currentEditor.state.doc.content.size),
          { type: 'image', attrs },
        );
        anchor.position += 1;
      }
      chain.run();
    },
    (error) => {
      ElMessage.error(
        error instanceof Error
          ? error.message
          : t('components.richTextEditor.imageUploadError'),
      );
    },
  );
}

/** 剪贴板里的图片超过体积或数量限制时只提示一次，避免逐张刷屏。 */
function notifyRejectedImages(oversized: number, countExceeded: number) {
  if (oversized > 0)
    ElMessage.warning(
      t('components.richTextEditor.imageTooLarge', {
        count: oversized,
        size: props.imageMaxSize,
      }),
    );
  if (countExceeded > 0)
    ElMessage.warning(
      t('components.richTextEditor.imageCountExceeded', {
        count: props.imageMaxCount,
      }),
    );
}

/**
 * 粘贴 HTML 里的 base64 图片会整段进文档并撑大 v-model，
 * 超过阈值的连同非法协议的图片一起丢弃，交给图片按钮走上传。
 */
function sanitizePastedHtml(view: Editor['view'], event: ClipboardEvent) {
  const currentEditor = editor.value;
  const html = event.clipboardData?.getData('text/html');
  if (!currentEditor || !html || !html.includes('<img')) return false;
  const maxBytes = props.imageMaxSize * 1024 * 1024;
  const sanitized = sanitizePastedImages(html, maxBytes);
  if (!sanitized.dropped) return false;
  event.preventDefault();
  currentEditor
    .chain()
    .focus()
    .insertContentAt(view.state.selection.from, sanitized.html)
    .run();
  ElMessage.warning(
    t('components.richTextEditor.imagePasteSkipped', {
      count: sanitized.dropped,
      size: props.imageMaxSize,
    }),
  );
  return true;
}

function handleRetryImageUpload(id: number) {
  if (editingDisabled.value || sourceMode.value) return;
  void retryImageUpload(id);
}

function handleRemoveImageUpload(id: number) {
  const currentEditor = editor.value;
  if (
    !currentEditor ||
    currentEditor.isDestroyed ||
    editingDisabled.value ||
    sourceMode.value
  )
    return;
  removeImageUploadItem(id, (item) => {
    if (item.status !== 'success') return;
    const positions: { from: number; to: number }[] = [];
    currentEditor.state.doc.descendants((node, position) => {
      if (node.type.name === 'image' && node.attrs.imageUploadId === id)
        positions.push({ from: position, to: position + node.nodeSize });
    });
    if (!positions.length) return;
    const transaction = currentEditor.state.tr;
    for (const { from, to } of positions.reverse())
      transaction.delete(from, to);
    currentEditor.view.dispatch(transaction);
  });
}

function onImageFilesSelected(event: Event) {
  const input = event.target as HTMLInputElement;
  const files = Array.from(input.files ?? []);
  const position = pendingImagePosition;
  input.value = '';
  pendingImagePosition = undefined;
  if (!files.length) return;
  const { accepted, countExceeded, oversized } = selectImageFiles(files, {
    maxCount: props.imageMaxCount,
    maxSize: props.imageMaxSize,
  });
  notifyRejectedImages(oversized, countExceeded);
  if (accepted.length) void uploadAndInsertImages(accepted, position);
}

function closeImageTarget() {
  imageTarget = undefined;
}

function setTextColor(event: Event) {
  const color = (event.target as HTMLInputElement).value;
  runEditorCommand((editor) => editor.chain().focus().setColor(color).run());
}

function setHighlightColor(event: Event) {
  const color = (event.target as HTMLInputElement).value;
  runEditorCommand((editor) =>
    editor.chain().focus().setBackgroundColor(color).run(),
  );
}

function setAlign(align: AlignValue) {
  runEditorCommand((editor) =>
    editor.chain().focus().setTextAlign(align).run(),
  );
}

function setLineHeight(event: Event) {
  const value = (event.target as HTMLSelectElement).value;
  if (!value) return;
  runEditorCommand((editor) =>
    editor.chain().focus().setLineHeight(value).run(),
  );
}

function runTableCommand(event: Event) {
  const select = event.target as HTMLSelectElement;
  const command = select.value as TableCommand;
  select.value = '';
  if (!command) return;

  runEditorCommand((editor) => {
    const chain = editor.chain().focus();
    if (command === 'insertTable')
      chain.insertTable({ cols: 3, rows: 3, withHeaderRow: true }).run();
    if (command === 'addColumnBefore') chain.addColumnBefore().run();
    if (command === 'addColumnAfter') chain.addColumnAfter().run();
    if (command === 'deleteColumn') chain.deleteColumn().run();
    if (command === 'addRowBefore') chain.addRowBefore().run();
    if (command === 'addRowAfter') chain.addRowAfter().run();
    if (command === 'deleteRow') chain.deleteRow().run();
    if (command === 'deleteTable') chain.deleteTable().run();
  });
}

function increaseIndent() {
  runEditorCommand((editor) =>
    editor.chain().focus().sinkListItem('listItem').run(),
  );
}

function decreaseIndent() {
  runEditorCommand((editor) =>
    editor.chain().focus().liftListItem('listItem').run(),
  );
}

function clearFormat() {
  runEditorCommand((editor) => {
    editor.chain().focus().clearNodes().unsetAllMarks().unsetTextAlign().run();
  });
}

const isActive = (name: string, attrs?: Record<string, unknown>) => {
  void editorVersion.value;
  return editor.value?.isActive(name, attrs) ?? false;
};

const isAlignActive = (align: AlignValue) => {
  void editorVersion.value;
  return (
    editor.value?.isActive({ textAlign: align }) ||
    (align === 'left' &&
      !['center', 'right', 'justify'].some((item) =>
        editor.value?.isActive({ textAlign: item }),
      ))
  );
};

defineExpose({ editor, clearFormat });
</script>

<template>
  <div
    v-if="editor"
    class="rich-text-editor"
    :class="{ 'is-fullscreen': fullscreen, 'is-source': sourceMode }"
  >
    <!-- 只读呈现不留工具栏：里面的按钮几乎全被 editingDisabled 挡住，只剩一排死控件 -->
    <div
      v-if="editable"
      class="rich-text-toolbar"
      @mousedown="preserveToolbarSelection"
    >
      <button
        type="button"
        :title="t('components.richTextEditor.undo')"
        @click="editor.chain().focus().undo().run()"
      >
        <Undo2 :size="17" />
      </button>
      <button
        type="button"
        :title="t('components.richTextEditor.redo')"
        @click="editor.chain().focus().redo().run()"
      >
        <Redo2 :size="17" />
      </button>

      <span class="rich-text-separator"></span>

      <ImageUploadProgress
        v-model:visible="imageUploadVisible"
        :items="imageUploads"
        :uploading="uploadingImages"
        :disabled="editingDisabled || sourceMode"
        @select="addImage"
        @retry="handleRetryImageUpload"
        @cancel="cancelImageUpload"
        @remove="handleRemoveImageUpload"
      />
      <button
        type="button"
        :title="t('components.richTextEditor.imageSizeTitle')"
        :disabled="editingDisabled || sourceMode || !isActive('image')"
        @click="openImageSize"
      >
        <ImageUpscale :size="17" />
      </button>
      <input
        ref="imageInput"
        class="rich-text-file-input"
        type="file"
        accept="image/*"
        multiple
        @change="onImageFilesSelected"
      />
      <label
        class="rich-text-select-wrap rich-text-select-wrap--line"
        :title="t('components.richTextEditor.lineHeight')"
      >
        <IndentIncrease :size="17" />
        <select :disabled="editingDisabled" @change="setLineHeight">
          <option value="">
            {{ t('components.richTextEditor.lineHeight') }}
          </option>
          <option value="1.2">1.2</option>
          <option value="1.5">1.5</option>
          <option value="1.75">1.75</option>
          <option value="2">2</option>
        </select>
      </label>

      <span class="rich-text-separator"></span>

      <button
        type="button"
        :class="{ 'is-active': isActive('bold') }"
        :title="t('components.richTextEditor.bold')"
        @click="editor.chain().focus().toggleBold().run()"
      >
        <Bold :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isActive('italic') }"
        :title="t('components.richTextEditor.italic')"
        @click="editor.chain().focus().toggleItalic().run()"
      >
        <Italic :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isActive('underline') }"
        :title="t('components.richTextEditor.underline')"
        @click="editor.chain().focus().toggleUnderline().run()"
      >
        <UnderlineIcon :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isActive('strike') }"
        :title="t('components.richTextEditor.strike')"
        @click="editor.chain().focus().toggleStrike().run()"
      >
        <Strikethrough :size="17" />
      </button>

      <label
        class="rich-text-color"
        :title="t('components.richTextEditor.textColor')"
      >
        <Palette :size="17" />
        <input type="color" value="#111827" @input="setTextColor" />
      </label>
      <label
        class="rich-text-color"
        :title="t('components.richTextEditor.highlight')"
      >
        <Highlighter :size="17" />
        <input type="color" value="#fff3bf" @input="setHighlightColor" />
      </label>

      <span class="rich-text-separator"></span>

      <select
        v-model="fontFamily"
        :aria-label="t('components.richTextEditor.fontFamily')"
        class="rich-text-select rich-text-select--font"
        :disabled="editingDisabled"
      >
        <option
          v-for="font in FONT_FAMILIES"
          :key="font.label"
          :value="font.value"
        >
          {{ font.label }}
        </option>
      </select>
      <select
        v-model="fontSize"
        :aria-label="t('components.richTextEditor.fontSize')"
        class="rich-text-select rich-text-select--size"
        :disabled="editingDisabled"
      >
        <option v-for="size in FONT_SIZES" :key="size" :value="size">
          {{ size }}
        </option>
      </select>
      <select
        v-model="blockType"
        class="rich-text-select rich-text-select--block"
        :disabled="editingDisabled"
      >
        <option value="paragraph">
          {{ t('components.richTextEditor.paragraph') }}
        </option>
        <option value="h1">
          {{ t('components.richTextEditor.heading1') }}
        </option>
        <option value="h2">
          {{ t('components.richTextEditor.heading2') }}
        </option>
        <option value="h3">
          {{ t('components.richTextEditor.heading3') }}
        </option>
        <option value="blockquote">
          {{ t('components.richTextEditor.blockquote') }}
        </option>
      </select>

      <span class="rich-text-separator"></span>

      <button
        type="button"
        :class="{ 'is-active': isAlignActive('left') }"
        :title="t('components.richTextEditor.alignLeft')"
        @click="setAlign('left')"
      >
        <AlignLeft :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isAlignActive('center') }"
        :title="t('components.richTextEditor.alignCenter')"
        @click="setAlign('center')"
      >
        <AlignCenter :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isAlignActive('right') }"
        :title="t('components.richTextEditor.alignRight')"
        @click="setAlign('right')"
      >
        <AlignRight :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isAlignActive('justify') }"
        :title="t('components.richTextEditor.alignJustify')"
        @click="setAlign('justify')"
      >
        <AlignJustify :size="17" />
      </button>

      <span class="rich-text-break"></span>

      <button
        type="button"
        :title="t('components.richTextEditor.decreaseIndent')"
        @click="decreaseIndent"
      >
        <IndentDecrease :size="17" />
      </button>
      <button
        type="button"
        :title="t('components.richTextEditor.increaseIndent')"
        @click="increaseIndent"
      >
        <IndentIncrease :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isActive('orderedList') }"
        :title="t('components.richTextEditor.orderedList')"
        @click="editor.chain().focus().toggleOrderedList().run()"
      >
        <ListOrdered :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isActive('bulletList') }"
        :title="t('components.richTextEditor.bulletList')"
        @click="editor.chain().focus().toggleBulletList().run()"
      >
        <List :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isActive('code') }"
        :title="t('components.richTextEditor.code')"
        @click="editor.chain().focus().toggleCode().run()"
      >
        <span class="rich-text-tx">T<sub>x</sub></span>
      </button>
      <button
        type="button"
        :title="t('components.richTextEditor.insertLink')"
        :class="{ 'is-active': isActive('link') }"
        :disabled="editingDisabled || sourceMode"
        @click="addLink"
      >
        <Link2 :size="17" />
      </button>

      <label
        class="rich-text-select-wrap rich-text-select-wrap--table"
        :title="t('components.richTextEditor.table')"
      >
        <Table2 :size="17" />
        <select :disabled="editingDisabled" @change="runTableCommand">
          <option value="">{{ t('components.richTextEditor.table') }}</option>
          <option value="insertTable">
            {{ t('components.richTextEditor.insertTable') }}
          </option>
          <option value="addColumnBefore">
            {{ t('components.richTextEditor.addColumnBefore') }}
          </option>
          <option value="addColumnAfter">
            {{ t('components.richTextEditor.addColumnAfter') }}
          </option>
          <option value="deleteColumn">
            {{ t('components.richTextEditor.deleteColumn') }}
          </option>
          <option value="addRowBefore">
            {{ t('components.richTextEditor.addRowBefore') }}
          </option>
          <option value="addRowAfter">
            {{ t('components.richTextEditor.addRowAfter') }}
          </option>
          <option value="deleteRow">
            {{ t('components.richTextEditor.deleteRow') }}
          </option>
          <option value="deleteTable">
            {{ t('components.richTextEditor.deleteTable') }}
          </option>
        </select>
      </label>

      <span class="rich-text-separator"></span>

      <button
        type="button"
        :title="t('components.richTextEditor.fullscreen')"
        @click="fullscreen = !fullscreen"
      >
        <Minimize2 v-if="fullscreen" :size="17" />
        <Maximize2 v-else :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': sourceMode }"
        :title="t('components.richTextEditor.sourceCode')"
        @click="toggleSourceMode"
      >
        <Code2 :size="17" />
      </button>
      <button
        type="button"
        :title="t('components.richTextEditor.clearFormat')"
        @click="clearFormat"
      >
        <Eraser :size="17" />
      </button>
      <button
        type="button"
        :class="{ 'is-active': isActive('blockquote') }"
        :title="t('components.richTextEditor.blockquote')"
        @click="editor.chain().focus().toggleBlockquote().run()"
      >
        <Quote :size="17" />
      </button>
      <div
        v-if="$slots['toolbar-append']"
        class="rich-text-toolbar-extension"
        @mousedown.stop
      >
        <slot name="toolbar-append"></slot>
      </div>
      <template v-for="tool in resolvedRichTextTools" :key="tool.key">
        <div
          v-if="tool.component"
          class="rich-text-toolbar-extension"
          :title="tool.label"
          @mousedown.stop
        >
          <component
            :is="tool.component"
            v-bind="tool.props"
            :context="richTextToolContext"
            :disabled="isToolDisabled(tool)"
          />
        </div>
        <button
          v-else
          type="button"
          :title="tool.label"
          :disabled="isToolDisabled(tool)"
          @click="runRichTextTool(tool)"
        >
          <component v-if="tool.icon" :is="tool.icon" :size="17" />
          <span v-else>{{ tool.label }}</span>
        </button>
      </template>
    </div>

    <textarea
      v-if="sourceMode"
      v-model="sourceValue"
      class="rich-text-source"
      :readonly="editingDisabled"
      :style="{ '--rich-text-max-height': maxHeight }"
      @blur="applySourceValue"
    ></textarea>
    <EditorContent
      v-else
      :editor="editor"
      class="rich-text-content"
      :style="{ '--rich-text-max-height': maxHeight }"
    />
    <ElDialog
      v-model="imageDialogVisible"
      :title="t('components.richTextEditor.imageSizeTitle')"
      width="min(420px, 92vw)"
      append-to-body
      destroy-on-close
      :z-index="fullscreen ? 3100 : undefined"
      :close-on-click-modal="false"
      @opened="imageWidthInput?.focus()"
      @closed="closeImageTarget"
    >
      <ElForm label-position="top" @submit.prevent="saveImageSize">
        <ElFormItem
          :label="t('components.richTextEditor.imageWidth')"
          :error="imageSizeErrors.width"
        >
          <ElInput
            ref="imageWidthInput"
            v-model="imageSizeForm.width"
            :aria-label="t('components.richTextEditor.imageWidth')"
            :placeholder="t('components.richTextEditor.imageSizeAuto')"
            maxlength="32"
            @input="imageSizeErrors.width = ''"
          />
        </ElFormItem>
        <ElFormItem
          :label="t('components.richTextEditor.imageHeight')"
          :error="imageSizeErrors.height"
        >
          <ElInput
            v-model="imageSizeForm.height"
            :aria-label="t('components.richTextEditor.imageHeight')"
            :placeholder="t('components.richTextEditor.imageSizeAuto')"
            maxlength="32"
            @input="imageSizeErrors.height = ''"
          />
        </ElFormItem>
        <p class="rich-text-image-size-hint">
          {{ t('components.richTextEditor.imageSizeHint') }}
        </p>
        <button type="submit" hidden></button>
      </ElForm>
      <template #footer>
        <ElButton @click="resetImageSize">
          {{ t('components.richTextEditor.imageSizeReset') }}
        </ElButton>
        <ElButton @click="imageDialogVisible = false">
          {{ t('common.cancel') }}
        </ElButton>
        <ElButton
          type="primary"
          :disabled="editingDisabled || sourceMode"
          @click="saveImageSize"
        >
          {{ t('components.richTextEditor.save') }}
        </ElButton>
      </template>
    </ElDialog>
    <ElDialog
      v-model="linkDialogVisible"
      :title="t('components.richTextEditor.linkDialogTitle')"
      width="min(480px, 92vw)"
      append-to-body
      destroy-on-close
      :z-index="fullscreen ? 3100 : undefined"
      :close-on-click-modal="false"
      @opened="linkUrlInput?.focus()"
    >
      <ElForm label-position="top" @submit.prevent="saveLink">
        <ElFormItem
          :label="t('components.richTextEditor.linkUrl')"
          :error="linkError"
        >
          <ElInput
            ref="linkUrlInput"
            v-model="linkForm.url"
            @input="linkError = ''"
          />
        </ElFormItem>
        <ElFormItem :label="t('components.richTextEditor.linkText')">
          <ElInput v-model="linkForm.text" />
        </ElFormItem>
        <ElFormItem :label="t('components.richTextEditor.linkTitle')">
          <ElInput v-model="linkForm.title" />
        </ElFormItem>
        <ElFormItem :label="t('components.richTextEditor.linkTarget')">
          <ElSelect v-model="linkForm.target" style="width: 100%">
            <ElOption
              value="_self"
              :label="t('components.richTextEditor.linkCurrentWindow')"
            />
            <ElOption
              value="_blank"
              :label="t('components.richTextEditor.linkNewWindow')"
            />
          </ElSelect>
        </ElFormItem>
        <button type="submit" hidden></button>
      </ElForm>
      <template #footer>
        <ElButton v-if="isActive('link')" @click="removeLink">
          {{ t('components.richTextEditor.removeLink') }}
        </ElButton>
        <ElButton @click="linkDialogVisible = false">
          {{ t('common.cancel') }}
        </ElButton>
        <ElButton
          type="primary"
          :disabled="editingDisabled || sourceMode"
          @click="saveLink"
        >
          {{ t('components.richTextEditor.save') }}
        </ElButton>
      </template>
    </ElDialog>
  </div>
</template>

<style scoped lang="scss">
.rich-text-editor {
  width: 100%;
  overflow: hidden;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 3%);

  &.is-fullscreen {
    position: fixed;
    inset: 16px;
    z-index: 3000;
    display: flex;
    flex-direction: column;
    box-shadow: var(--el-box-shadow-dark);

    .rich-text-source {
      flex: 1;
      min-height: 0;
      max-height: none;
      overflow-y: auto;
    }

    :deep(.rich-text-content) {
      flex: 1 1 0;
      min-height: 0;
      overflow-x: hidden;
      overflow-y: auto;
    }

    :deep(.tiptap-editor-content) {
      min-height: 100%;
      max-height: none;
      overflow: visible;
    }
  }
}

.rich-text-file-input {
  display: none;
}

.rich-text-image-size-hint {
  margin: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

:deep(.tiptap-editor-content[contenteditable='true'] img) {
  cursor: pointer;
}

:deep(.rich-text-image-resize) {
  position: relative;
  max-width: 100%;
  margin: 8px 0;
  vertical-align: middle;

  [data-resize-wrapper] {
    min-width: 0;
    max-width: 100%;
    line-height: 0;
  }

  [data-resize-wrapper] > img {
    display: block;
    margin: 0;
  }

  [data-resize-handle] {
    z-index: 2;
    width: 10px;
    height: 10px;
    pointer-events: none;
    touch-action: none;
    opacity: 0;

    &::after {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 8px;
      height: 8px;
      content: '';
      background: var(--el-bg-color);
      border: 1px solid var(--el-color-primary);
      border-radius: 2px;
      transform: translate(-50%, -50%);
    }
  }

  [data-resize-handle='top-left'] {
    cursor: nwse-resize;
    transform: translate(-50%, -50%);
  }

  [data-resize-handle='top-right'] {
    cursor: nesw-resize;
    transform: translate(50%, -50%);
  }

  [data-resize-handle='bottom-left'] {
    cursor: nesw-resize;
    transform: translate(-50%, 50%);
  }

  [data-resize-handle='bottom-right'] {
    cursor: nwse-resize;
    transform: translate(50%, 50%);
  }

  [data-resize-handle='top'],
  [data-resize-handle='bottom'] {
    width: auto;
    cursor: ns-resize;
  }

  [data-resize-handle='top'] {
    transform: translateY(-50%);
  }

  [data-resize-handle='bottom'] {
    transform: translateY(50%);
  }

  [data-resize-handle='left'],
  [data-resize-handle='right'] {
    height: auto;
    cursor: ew-resize;
  }

  [data-resize-handle='left'] {
    transform: translateX(-50%);
  }

  [data-resize-handle='right'] {
    transform: translateX(50%);
  }

  &.ProseMirror-selectednode [data-resize-wrapper],
  &[data-resize-state='true'] [data-resize-wrapper] {
    outline: 1px solid var(--el-color-primary);
  }

  &.ProseMirror-selectednode [data-resize-handle],
  &[data-resize-state='true'] [data-resize-handle] {
    pointer-events: auto;
    opacity: 1;
  }

  /* 键盘缩放时需要看得见焦点，句柄默认只在节点选中后可见。 */
  [data-resize-handle]:focus-visible {
    pointer-events: auto;
    opacity: 1;
    outline: 2px solid var(--color-primary, var(--el-color-primary));
    outline-offset: 1px;
  }
}

:deep(.tiptap-editor-content[contenteditable='false'] [data-resize-handle]) {
  display: none;
}

.rich-text-toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
  padding: 6px;
  background: var(--el-fill-color-light);
  border-bottom: 1px solid var(--el-border-color-lighter);
  box-shadow: inset 0 -1px 0 var(--el-border-color-extra-light);

  button,
  :deep(.rich-text-image-upload-button),
  .rich-text-color,
  .rich-text-select-wrap {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    height: 32px;
    padding: 0 7px;
    color: var(--el-text-color-regular);
    cursor: pointer;
    background: transparent;
    border: 0;
    border-radius: 6px;
    transition:
      background 0.15s,
      box-shadow 0.15s,
      color 0.15s,
      transform 0.15s;

    &:hover {
      color: var(--el-text-color-primary);
      background: var(--el-fill-color-blank);
      box-shadow: 0 1px 3px rgb(15 23 42 / 8%);
    }

    &.is-active {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
      box-shadow: inset 0 0 0 1px var(--el-color-primary-light-5);
    }

    &:active {
      transform: translateY(1px);
    }

    &:disabled {
      cursor: not-allowed;
      opacity: 0.45;
      transform: none;
    }
  }

  svg {
    stroke-width: 1.9;
  }
}

.rich-text-toolbar-extension {
  display: flex;
  align-items: center;
  padding-left: 4px;
  border-left: 1px solid var(--el-border-color-lighter);
}

.rich-text-break {
  flex-basis: 100%;
  height: 1px;
  margin: 2px 0;
  background: var(--el-border-color-extra-light);
}

.rich-text-separator {
  width: 1px;
  height: 24px;
  margin: 0 3px;
  background: var(--el-border-color-lighter);
}

.rich-text-select {
  height: 32px;
  padding: 0 30px 0 11px;
  font-size: 13px;
  color: var(--el-text-color-primary);
  appearance: none;
  cursor: pointer;
  outline: none;
  background-color: var(--el-fill-color-blank);
  background-image:
    linear-gradient(45deg, transparent 50%, var(--el-text-color-secondary) 50%),
    linear-gradient(135deg, var(--el-text-color-secondary) 50%, transparent 50%);
  background-repeat: no-repeat;
  background-position:
    calc(100% - 14px) 13px,
    calc(100% - 9px) 13px;
  background-size:
    5px 5px,
    5px 5px;
  border: 1px solid var(--el-border-color-extra-light);
  border-radius: 6px;
  transition:
    background-color 0.15s,
    border-color 0.15s,
    box-shadow 0.15s;

  &:hover {
    background-color: var(--el-bg-color);
    border-color: var(--el-border-color);
  }

  &:focus {
    border-color: var(--el-color-primary-light-5);
    box-shadow: 0 0 0 2px var(--el-color-primary-light-9);
  }

  &:disabled {
    color: var(--el-disabled-text-color);
    cursor: not-allowed;
    background-color: var(--el-disabled-bg-color);
    border-color: var(--el-disabled-border-color);
  }

  &--font {
    width: 148px;
  }

  &--size {
    width: 92px;
  }

  &--block {
    width: 132px;
  }
}

.rich-text-select option,
.rich-text-select-wrap option {
  color: var(--el-text-color-primary);
  background-color: var(--el-bg-color-overlay);
}

.rich-text-color {
  overflow: hidden;

  input[type='color'] {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
    opacity: 0;
  }
}

.rich-text-select-wrap {
  gap: 5px;

  select {
    width: 16px;
    color: transparent;
    cursor: pointer;
    outline: none;
    background: transparent;
    border: 0;
  }

  &--line {
    min-width: 54px;
  }

  &--table {
    min-width: 48px;
  }
}

.rich-text-tx {
  font-family: Georgia, serif;
  font-size: 16px;
  font-style: italic;

  sub {
    font-size: 10px;
  }
}

.rich-text-source {
  width: 100%;
  min-height: 120px;
  max-height: var(--rich-text-max-height, 400px);
  padding: 14px 16px;
  overflow: auto;
  font-family: Consolas, 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.6;
  color: var(--el-text-color-primary);
  resize: vertical;
  outline: none;
  background: var(--el-fill-color-blank);
  border: 0;
}

:deep(.tiptap-editor-content) {
  min-height: 120px;
  max-height: var(--rich-text-max-height, 400px);
  padding: 14px 16px;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.7;
  color: var(--el-text-color-regular);
  outline: none;

  p.is-editor-empty:first-child::before {
    float: left;
    height: 0;
    color: var(--el-text-color-placeholder);
    pointer-events: none;
    content: attr(data-placeholder);
  }

  h1 {
    margin: 0.8em 0 0.4em;
    font-size: 1.6em;
    font-weight: 700;
  }

  h2 {
    margin: 0.6em 0 0.3em;
    font-size: 1.3em;
    font-weight: 600;
  }

  h3 {
    margin: 0.5em 0 0.2em;
    font-size: 1.1em;
    font-weight: 600;
  }

  blockquote {
    padding: 4px 12px;
    margin: 8px 0;
    color: var(--el-text-color-secondary);
    border-left: 3px solid var(--el-color-primary-light-3);
  }

  pre {
    padding: 12px 16px;
    overflow-x: auto;
    font-family: 'Fira Code', Consolas, monospace;
    font-size: 13px;
    background: var(--el-fill-color);
    border-radius: var(--el-border-radius-base);

    code {
      padding: 0;
      background: none;
    }
  }

  code {
    padding: 1px 4px;
    font-size: 0.9em;
    background: var(--el-fill-color);
    border-radius: 3px;
  }

  img {
    max-width: 100%;
    height: auto;
    margin: 8px 0;
    border-radius: var(--el-border-radius-base);
  }

  a {
    color: var(--el-color-primary);
    text-decoration: underline;
  }

  hr {
    margin: 16px 0;
    border: none;
    border-top: 1px solid var(--el-border-color-lighter);
  }

  ul,
  ol {
    padding-left: 1.5em;
    margin: 4px 0;
  }

  .tableWrapper {
    overflow-x: auto;
  }

  table {
    width: 100%;
    margin: 10px 0;
    table-layout: fixed;
    border-collapse: collapse;

    th,
    td {
      min-width: 80px;
      padding: 8px;
      vertical-align: top;
      border: 1px solid var(--el-border-color);

      > * {
        margin: 0;
      }
    }

    th {
      font-weight: 600;
      background: var(--el-fill-color-light);
    }
  }

  .selectedCell::after {
    position: absolute;
    inset: 0;
    z-index: 2;
    pointer-events: none;
    content: '';
    background: var(--el-color-primary-light-9);
  }

  .column-resize-handle {
    position: absolute;
    top: 0;
    right: -2px;
    bottom: -2px;
    width: 4px;
    pointer-events: none;
    background-color: var(--el-color-primary);
  }

  &.resize-cursor {
    cursor: ew-resize;
  }
}
</style>
