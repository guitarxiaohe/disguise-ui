import { defineComponent, h, onUnmounted } from 'vue';

/**
 * vue-draggable-plus 的替身：真实实现由 Sortable 在拖拽结束时原地改绑定的数组，
 * 再把同一个引用 emit 出去，所以这里也保持「原地修改 + emit 同一引用」的语义，
 * 测试通过 dragFromTo 触发，而不是手工构造一个新数组。
 */
const instances = new Map();
let seq = 0;

export const VueDraggable = defineComponent({
  name: 'VueDraggable',
  inheritAttrs: false,
  props: {
    disabled: { type: Boolean, default: false },
    itemKey: { type: [Function, String], default: undefined },
    modelValue: { type: Array, default: () => [] },
  },
  emits: ['update:modelValue'],
  setup(props, { attrs, slots, emit }) {
    const id = `draggable-${(seq += 1)}`;
    instances.set(id, { props, emit });
    onUnmounted(() => instances.delete(id));
    return () =>
      h('div', { ...attrs, 'data-draggable': id }, slots.default?.());
  },
});

/** 模拟一次拖拽：返回是否真的发生了排序（disabled 时应为 false）。 */
export function dragFromTo(node, from, to) {
  const instance = instances.get(node.props['data-draggable']);
  if (!instance || instance.props.disabled) return false;
  const list = instance.props.modelValue;
  const [moved] = list.splice(from, 1);
  list.splice(to, 0, moved);
  instance.emit('update:modelValue', list);
  return true;
}

/** 找到渲染树里的拖拽容器节点。 */
export function findDraggable(root, className) {
  const matches = [];
  const walk = (el) => {
    if (el.props?.['data-draggable']) matches.push(el);
    (el.children ?? []).forEach(walk);
  };
  walk(root);
  return className
    ? matches.find((el) =>
        String(el.props.class ?? '')
          .split(/\s+/)
          .includes(className),
      )
    : matches[0];
}

export function resetDraggables() {
  instances.clear();
}
