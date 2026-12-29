import { defineComponent, h } from 'vue';

import { ElCheckbox, ElInput, ElTooltip } from 'element-plus';

/**
 * 自定义表单控件：值属性是 `checked`、更新事件是 `update:checked`，
 * 用来演示 registerSchemaFormComponents 的对象注册协议（默认的 `component`
 * 写法按 v-model:modelValue 绑定，非标准协议需要显式声明这两个键）。
 */
export const ScenarioAgreeCheckbox = defineComponent({
  name: 'ScenarioAgreeCheckbox',
  props: {
    checked: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
  },
  emits: ['update:checked'],
  setup(props, { emit }) {
    return () =>
      h(
        ElCheckbox,
        {
          modelValue: props.checked,
          disabled: props.disabled,
          'onUpdate:modelValue': (value: unknown) =>
            emit('update:checked', Boolean(value)),
        },
        () => '我已核对参数真实性',
      );
  },
});

/**
 * 富文本工具栏的 `component` 形态工具。
 * 组件会收到 `context`（编辑器上下文 + 表单上下文）与 `disabled`。
 */
export const ScenarioWordCountTool = defineComponent({
  name: 'ScenarioWordCountTool',
  props: {
    context: { type: Object, default: () => ({}) },
    disabled: { type: Boolean, default: false },
  },
  setup(props) {
    return () => {
      const text = String((props.context as any)?.value ?? '')
        .replace(/<[^>]+>/g, '')
        .replace(/\s+/g, '');
      return h(ElTooltip, { content: '统计正文字数，不含标签与空白' }, () =>
        h('span', { class: 'scenario-word-count' }, `${text.length} 字`),
      );
    };
  },
});

/**
 * 自定义控件的 `valueExtractor` 形态：控件里输入的是「元」，
 * 写回表单值时换算成「分」，避免后端字段类型来回转换。
 */
export const ScenarioPriceInYuanInput = defineComponent({
  name: 'ScenarioPriceInYuanInput',
  props: {
    modelValue: { type: [Number, String], default: undefined },
    disabled: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h(ElInput, {
        modelValue:
          props.modelValue === undefined || props.modelValue === null
            ? ''
            : String(Number(props.modelValue) / 100),
        disabled: props.disabled,
        type: 'number',
        placeholder: '以元为单位输入',
        'onUpdate:modelValue': (value: string) =>
          emit('update:modelValue', Math.round(Number(value || 0) * 100)),
      });
  },
});
