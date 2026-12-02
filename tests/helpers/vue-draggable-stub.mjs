import { defineComponent, h } from 'vue';

export const VueDraggable = defineComponent({
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () => h('div', attrs, slots.default?.());
  },
});
