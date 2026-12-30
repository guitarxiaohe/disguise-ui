import { effectScope, ref, watch, type ObjectDirective, type Scope } from 'vue';

/**
 * 宿主侧的权限编码集合（「已收回」语义）。
 * 库本身只暴露 setupDisguise({ hasAccess }) 这个判定入口，DOM 级的显隐由宿主实现，
 * 所以文档站把这份集合同时喂给运行时注入和下面的 v-access 指令示例。
 */
export const revokedAccessCodes = ref<string[]>([]);

export function hasAccessByCodes(codes: string[]) {
  return codes.every((code) => !revokedAccessCodes.value.includes(code));
}

export function toggleAccessCode(code: string) {
  const index = revokedAccessCodes.value.indexOf(code);
  if (index >= 0) revokedAccessCodes.value.splice(index, 1);
  else revokedAccessCodes.value.push(code);
}

export function restoreAllAccessCodes() {
  revokedAccessCodes.value.splice(0, revokedAccessCodes.value.length);
}

function toCodes(value: string | string[] | undefined) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

type AccessElement = HTMLElement & {
  _accessCodes?: string;
  _accessScope?: Scope;
};

function applyAccess(el: AccessElement, codes: string[]) {
  const signature = codes.join('|');
  // 宿主组件每次重渲染都会走 updated，编码没变时不必重建副作用作用域。
  if (el._accessCodes === signature) return;
  el._accessCodes = signature;
  // 指令不在组件的渲染作用域里，权限集合变化必须自己用 watch 跟踪，否则按钮不会实时增减。
  const scope = effectScope();
  scope.run(() =>
    watch(
      () => hasAccessByCodes(codes),
      (allowed) => {
        // 用内联 display 而不是 hidden 属性：组件自带的 display 样式会盖掉 [hidden]。
        el.style.display = allowed ? '' : 'none';
      },
      { immediate: true },
    ),
  );
  el._accessScope?.stop();
  el._accessScope = scope;
}

/** v-access="['goods:remove']"：任一编码被收回就隐藏该元素。 */
export const accessDirective: ObjectDirective<
  AccessElement,
  string | string[] | undefined
> = {
  mounted(el, binding) {
    applyAccess(el, toCodes(binding.value));
  },
  updated(el, binding) {
    applyAccess(el, toCodes(binding.value));
  },
  unmounted(el) {
    el._accessScope?.stop();
    el._accessScope = undefined;
    el._accessCodes = undefined;
  },
};
