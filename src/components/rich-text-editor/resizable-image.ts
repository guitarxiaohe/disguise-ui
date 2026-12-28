import { ResizableNodeView } from '@tiptap/core';
import Image from '@tiptap/extension-image';

/** 保留导入样式，并将拖拽尺寸同时写入节点属性与 HTML 样式。 */
export const ResizableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      imageUploadId: {
        default: null,
        rendered: false,
        parseHTML: () => null,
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
      const onResize = view.onResize;
      view.onResize = (width, height) => {
        onResize?.(width, height);
        dom.dataset.imageSize = `${Math.round(width)} × ${Math.round(height)}`;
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
        const parent = dom.parentElement;
        if (parent) {
          const css = getComputedStyle(parent);
          view.maxSize = {
            width: Math.max(
              24,
              parent.clientWidth -
                Number.parseFloat(css.paddingLeft || '0') -
                Number.parseFloat(css.paddingRight || '0'),
            ),
          };
        }
      };
      dom.addEventListener('mousedown', onResizeStart, true);
      dom.addEventListener('touchstart', onResizeStart, true);
      const destroy = view.destroy.bind(view);
      view.destroy = () => {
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
    minWidth: 24,
    minHeight: 24,
  },
});
