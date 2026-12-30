import { ResizableNodeView } from '@tiptap/core';
import Image from '@tiptap/extension-image';

import { resolveImageSrc } from './media-policy';
import { $t as t } from '@/runtime/i18n';

/** 方向键缩放步长；Shift 使用加速步长。 */
const KEYBOARD_STEP = 8;
const KEYBOARD_STEP_FAST = 40;
const MIN_SIZE = 24;
const KEYBOARD_DIRECTIONS: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** 保留导入样式，并将拖拽尺寸同时写入节点属性与 HTML 样式。 */
export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      src: {
        default: null,
        // 粘贴或宿主回填的 HTML 可能带非法协议，解析阶段就挡在门外。
        parseHTML: (element: HTMLElement) =>
          resolveImageSrc(element.getAttribute('src')),
      },
      imageUploadId: {
        default: null,
        // 必须往返持久化，重新解析后「删除已完成图片」才仍能定位节点。
        parseHTML: (element: HTMLElement) => {
          const raw = element.getAttribute('data-image-upload-id');
          if (raw === null) return null;
          const value = Number(raw);
          return Number.isInteger(value) && value >= 0 ? value : null;
        },
        renderHTML: (attributes: Record<string, any>) =>
          Number.isInteger(attributes.imageUploadId)
            ? { 'data-image-upload-id': String(attributes.imageUploadId) }
            : null,
      },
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
  addNodeView() {
    const render = this.parent?.();
    if (!render) return null;

    return (props) => {
      const view = render(props);
      if (!(view instanceof ResizableNodeView)) return view;
      const { editor, getPos } = props;
      const dom = view.dom;
      dom.classList.add('rich-text-image-resize');
      const style = document.createElement('span').style;

      // 内联样式优先于 width/height 属性；更新、撤销、重做时都重新同步。
      const syncSize = () => {
        style.cssText = view.node.attrs.style || '';
        for (const dimension of ['width', 'height'] as const) {
          const value = view.node.attrs[dimension];
          const fallback = value ? `${value}` : '';
          view.element.style.setProperty(
            dimension,
            style.getPropertyValue(dimension) ||
              (/^\d+(\.\d+)?$/.test(fallback) ? `${fallback}px` : fallback),
            style.getPropertyPriority(dimension),
          );
        }
      };
      syncSize();
      const onUpdate = view.onUpdate;
      view.onUpdate = (...args) => {
        const updated = onUpdate?.(...args) ?? true;
        if (updated) syncSize();
        return updated;
      };

      // 可编辑区域宽度是拖拽与键盘缩放的共同上限。
      const applyMaxSize = () => {
        const parent = dom.parentElement;
        if (!parent) return;
        const css = getComputedStyle(parent);
        view.maxSize = {
          width: Math.max(
            MIN_SIZE,
            parent.clientWidth -
              Number.parseFloat(css.paddingLeft || '0') -
              Number.parseFloat(css.paddingRight || '0'),
          ),
        };
      };
      view.onCommit = (width, height) => {
        const position = getPos();
        if (position === undefined || !editor.isEditable) return;
        const node = editor.state.doc.nodeAt(position);
        if (node?.type.name !== this.name) return;
        style.cssText = node.attrs.style || '';
        style.setProperty('width', `${width}px`);
        style.setProperty('height', `${height}px`);
        editor
          .chain()
          .setNodeSelection(position)
          .updateAttributes(this.name, { width, height, style: style.cssText })
          .setNodeSelection(position)
          .run();
      };

      const stepBy = (handle: HTMLElement, deltaX: number, deltaY: number) => {
        applyMaxSize();
        const direction = handle.dataset.resizeHandle ?? '';
        const width = view.element.offsetWidth;
        const height = view.element.offsetHeight;
        let nextWidth = width;
        let nextHeight = height;
        if (direction.includes('right')) nextWidth = width + deltaX;
        if (direction.includes('left')) nextWidth = width - deltaX;
        if (direction.includes('bottom')) nextHeight = height + deltaY;
        if (direction.includes('top')) nextHeight = height - deltaY;
        nextWidth = Math.max(view.minSize.width, nextWidth);
        nextHeight = Math.max(view.minSize.height, nextHeight);
        if (view.maxSize?.width)
          nextWidth = Math.min(view.maxSize.width, nextWidth);
        if (view.maxSize?.height)
          nextHeight = Math.min(view.maxSize.height, nextHeight);
        view.onResize?.(nextWidth, nextHeight);
        view.onCommit(Math.round(nextWidth), Math.round(nextHeight));
      };

      const onKeyDown = (event: KeyboardEvent) => {
        const movement = KEYBOARD_DIRECTIONS[event.key];
        if (!movement) return;
        event.preventDefault();
        event.stopPropagation();
        if (!editor.isEditable) return;
        const handle =
          event.target instanceof HTMLElement ? event.target : null;
        if (!handle) return;
        const step = event.shiftKey ? KEYBOARD_STEP_FAST : KEYBOARD_STEP;
        stepBy(handle, movement[0] * step, movement[1] * step);
      };

      // 句柄会在可编辑状态切换时重建，因此用观察者持续补齐无障碍属性。
      const decorateHandles = () => {
        dom
          .querySelectorAll<HTMLElement>('[data-resize-handle]')
          .forEach((handle) => {
            if (handle.hasAttribute('tabindex')) return;
            handle.tabIndex = 0;
            handle.setAttribute('role', 'button');
            handle.setAttribute(
              'aria-label',
              t('components.richTextEditor.imageResizeHandle'),
            );
            handle.addEventListener('keydown', onKeyDown);
          });
      };
      decorateHandles();
      const observer = new MutationObserver(decorateHandles);
      observer.observe(view.wrapper, { childList: true });

      const onResizeStart = (event: Event) => {
        const handle = (event.target as HTMLElement).closest<HTMLElement>(
          '[data-resize-handle]',
        );
        if (!handle) return;
        if (!editor.isEditable) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        // 角点等比缩放，边缘独立调节宽高；Shift 可临时锁定边缘比例。
        view.preserveAspectRatio =
          Boolean(handle.dataset.resizeHandle?.includes('-')) ||
          Boolean((event as MouseEvent).shiftKey);
        applyMaxSize();
      };
      dom.addEventListener('mousedown', onResizeStart, true);
      dom.addEventListener('touchstart', onResizeStart, true);
      const destroy = view.destroy.bind(view);
      view.destroy = () => {
        observer.disconnect();
        dom.removeEventListener('mousedown', onResizeStart, true);
        dom.removeEventListener('touchstart', onResizeStart, true);
        destroy();
      };
      return view;
    };
  },
}).configure({
  allowBase64: true,
  inline: true,
  resize: {
    enabled: true,
    directions: [
      'top-left',
      'top',
      'top-right',
      'right',
      'bottom-right',
      'bottom',
      'bottom-left',
      'left',
    ],
    minWidth: MIN_SIZE,
    minHeight: MIN_SIZE,
  },
});
