import { h, ref } from 'vue';

/**
 * 单元测试里的 Element Plus 替身。真组件在 setup / 指令里直接操作宿主节点
 * （setAttribute、addEventListener），记录渲染器的假节点撑不住；这里只把 attrs
 * 收下、把插槽渲染出来，让断言落在「渲染了哪个控件、传了什么值」上。
 * 布局与交互由浏览器验证覆盖，不在单元测试的职责里。
 */
const slotNodes = (slots) =>
  Object.keys(slots).flatMap((key) => slots[key]?.() ?? []);

const component = (name) => ({
  name,
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    return () =>
      h('div', { class: `stub-${name}`, ...attrs }, slotNodes(slots));
  },
});

export const ElAvatar = component('ElAvatar');
export const ElButton = component('ElButton');
export const ElCard = component('ElCard');
export const ElCascader = component('ElCascader');
export const ElCheckbox = component('ElCheckbox');
export const ElCheckboxGroup = component('ElCheckboxGroup');
export const ElCol = component('ElCol');
export const ElDatePicker = component('ElDatePicker');
export const ElDialog = component('ElDialog');
export const ElDrawer = component('ElDrawer');
export const ElDropdown = component('ElDropdown');
export const ElDropdownItem = component('ElDropdownItem');
export const ElDropdownMenu = component('ElDropdownMenu');
export const ElEmpty = component('ElEmpty');
export const ElForm = component('ElForm');
export const ElFormItem = component('ElFormItem');
export const ElIcon = component('ElIcon');
export const ElImage = component('ElImage');
export const ElImageViewer = component('ElImageViewer');
export const ElInput = component('ElInput');
export const ElInputNumber = component('ElInputNumber');
export const ElOption = component('ElOption');
export const ElPagination = component('ElPagination');
export const ElPopover = component('ElPopover');
export const ElProgress = component('ElProgress');
export const ElRadio = component('ElRadio');
export const ElRadioButton = component('ElRadioButton');
export const ElRadioGroup = component('ElRadioGroup');
export const ElRow = component('ElRow');
export const ElSelect = component('ElSelect');
export const ElSelectV2 = component('ElSelectV2');
export const ElSwitch = component('ElSwitch');
export const ElTabPane = component('ElTabPane');
export const ElTable = component('ElTable');
/** 列的默认插槽带作用域参数，替身按首行渲染一次，够断言单元格呈现形态 */
export const ElTableColumn = {
  inheritAttrs: false,
  name: 'ElTableColumn',
  setup(_props, { attrs, slots }) {
    return () => {
      const { default: cell, ...others } = slots;
      return h('div', { class: 'stub-ElTableColumn', ...attrs }, [
        ...Object.keys(others).flatMap((key) => others[key]?.() ?? []),
        ...(cell?.({ $index: 0, column: {}, row: {} }) ?? []),
      ]);
    };
  },
};
export const ElTableV2 = component('ElTableV2');
export const ElTabs = component('ElTabs');
export const ElTooltip = component('ElTooltip');
export const ElUpload = component('ElUpload');

const notify = Object.assign(() => Promise.resolve(), {
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
  closeAll: () => {},
});

export const ID_INJECTION_KEY = Symbol('v-id');
export const ElMessage = notify;
export const ElNotification = notify;
export const ElLoading = Object.assign(() => {}, {
  directive: { mounted() {}, unmounted() {} },
  service: () => ({ close: () => {}, setText: () => {} }),
});
export const ElMessageBox = {
  confirm: () => Promise.resolve(),
  alert: () => Promise.resolve(),
  prompt: () => Promise.resolve(),
};

export const useFormItem = () => ({
  form: ref(undefined),
  formItem: ref(undefined),
  isFirst: ref(true),
  isLast: ref(true),
});
export const useId = () => ref('stub-id');
export const useNamespace = (namespace) => ({
  namespace: ref(namespace),
  b: (block) => (block ? `${namespace}-${block}` : namespace),
  e: (element) => `${namespace}-${element}`,
  m: (modifier) => `is-${modifier}`,
  is: (state) => `is-${state}`,
  bm: (block, modifier) => `${namespace}-${block} is-${modifier}`,
  em: (element, modifier) => `${namespace}-${element} is-${modifier}`,
  cssVar: () => ({}),
});
