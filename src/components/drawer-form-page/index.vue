<script setup lang="ts">
import type { DrawerFormPageProps, DrawerFormValues } from './index.type';

import { computed, nextTick, ref, useSlots, watch } from 'vue';

import { Close, FullScreen, ScaleToOriginal } from '@element-plus/icons-vue';
import { ElButton, ElDrawer, ElTooltip } from 'element-plus';

import { $t as t } from '@/runtime/i18n';

import EllipsisText from '../schema-form/ellipsis-text.vue';
import SchemaForm from '../schema-form/schema-form.vue';
import { resolveDrawerSize } from './size.util';

const props = withDefaults(defineProps<DrawerFormPageProps>(), {
  modelValue: false,
  title: '',
  mode: 'create',
  schema: () => [],
  formValues: () => ({}),
  // 缺省宽度在 drawerSize 里按 schema 推导，这里不能写死，否则宿主传 undefined 也拿不到推导值
  size: undefined,
  direction: 'rtl',
  fullscreenButton: true,
  fullscreen: false,
  normalColumns: undefined,
  fullscreenColumns: undefined,
  showFooter: true,
  showCancelButton: true,
  showSubmitButton: true,
  loading: false,
  submitting: false,
  disabled: false,
  destroyOnClose: false,
  closeOnClickModal: true,
  closeOnPressEscape: true,
  appendToBody: true,
  lockScroll: true,
  drawerProps: () => ({}),
  schemaFormProps: () => ({}),
});

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
  'update:formValues': [value: DrawerFormValues];
  'update:fullscreen': [value: boolean];
  submit: [value: DrawerFormValues];
  cancel: [];
  open: [];
  closed: [];
}>();
const groupModel = ref(0);
const slots = useSlots();
const formRef = ref<InstanceType<typeof SchemaForm>>();
const contentRef = ref<HTMLElement>();
const internalFullscreen = ref(props.fullscreen);

const visible = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

/**
 * `drawerProps` 里只有显隐与关闭按钮归组件自己管：宿主透传的宽度、方向、遮罩
 * 等要能盖过这里的默认值，否则透传等于没传。
 */
const drawerAttrs = computed(() => {
  const {
    modelValue: _modelValue,
    showClose: _showClose,
    ...rest
  } = props.drawerProps ?? {};
  return rest;
});

const formValues = computed({
  get: () => props.formValues ?? {},
  set: (value: DrawerFormValues) => emit('update:formValues', value),
});

const isFullscreen = computed(() => internalFullscreen.value);
const isView = computed(() => props.mode === 'view');
const drawerSize = computed(() =>
  resolveDrawerSize({
    fields: props.schema,
    fullscreen: isFullscreen.value,
    size: props.size,
  }),
);
/* 查看态的密度由 schema-form 的容器断点决定，columns 只影响编辑态排布 */
const formColumns = computed(() => {
  if (isFullscreen.value) {
    return (
      props.fullscreenColumns ??
      Math.max(3, props.schemaFormProps?.columns ?? 1)
    );
  }
  return props.normalColumns ?? props.schemaFormProps?.columns ?? 1;
});
const shouldShowSubmit = computed(
  () => props.showSubmitButton && !isView.value,
);
const statusTexts = {
  create: 'components.drawerFormPage.creating',
  edit: 'components.drawerFormPage.editing',
  view: 'components.drawerFormPage.viewing',
} as const;
const resolvedStatusText = computed(
  () => props.statusText ?? t(statusTexts[props.mode]),
);
/** 宿主显式传文案时仍以宿主为准，缺省时走当前语言 */
const resolvedCancelText = computed(
  () => props.cancelText ?? t('common.cancel'),
);
const resolvedSubmitText = computed(
  () => props.submitText ?? t('common.confirm'),
);
const fullscreenToggleText = computed(() =>
  isFullscreen.value
    ? t('components.drawerFormPage.exitFullscreen')
    : t('components.drawerFormPage.fullscreen'),
);
const fieldSlotNames = computed(() =>
  Object.keys(slots).filter(
    (name) => !['default', 'footer', 'header'].includes(name),
  ),
);
const anchorGroups = computed(() =>
  props.schema
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => entry.type === 'group' && entry.anchor),
);

watch(
  () => props.fullscreen,
  (value) => {
    internalFullscreen.value = value;
  },
);

function toggleFullscreen() {
  internalFullscreen.value = !internalFullscreen.value;
  emit('update:fullscreen', internalFullscreen.value);
}

async function scrollToAnchor(index: number) {
  await nextTick();
  const target = contentRef.value?.querySelector<HTMLElement>(
    `[data-form-anchor="${index}"]`,
  );
  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function close() {
  if (props.submitting) return;
  visible.value = false;
}

function handleCancel() {
  close();
  emit('cancel');
}

async function validate() {
  return (await formRef.value?.validate()) ?? false;
}

function getValues() {
  return formRef.value?.getValues() ?? {};
}

async function submit() {
  if (props.mode === 'view' || props.submitting || props.loading) return false;
  if (!(await validate())) return false;

  emit('submit', getValues());
  return true;
}

function resetFields() {
  formRef.value?.resetFields();
}

function handleClosed() {
  formRef.value?.clearValidate();
  emit('closed');
}

function handleOpen() {
  groupModel.value = anchorGroups.value[0]?.index ?? 0;
  emit('open');
}

function handleContentScroll() {
  const root = contentRef.value;
  if (!root) return;
  const rootTop = root.getBoundingClientRect().top;
  let current = anchorGroups.value[0]?.index ?? 0;
  for (const { index } of anchorGroups.value) {
    const target = root.querySelector<HTMLElement>(
      `[data-form-anchor="${index}"]`,
    );
    if (target && target.getBoundingClientRect().top <= rootTop + 80) {
      current = index;
    }
  }
  groupModel.value = current;
}

defineExpose({
  close,
  getValues,
  resetFields,
  submit,
  toggleFullscreen,
  validate,
});
</script>

<template>
  <ElDrawer
    v-model="visible"
    :size="drawerSize"
    :direction="props.direction"
    :show-close="false"
    :destroy-on-close="props.destroyOnClose"
    :close-on-click-modal="props.closeOnClickModal"
    :close-on-press-escape="props.closeOnPressEscape"
    :append-to-body="props.appendToBody"
    :lock-scroll="props.lockScroll"
    v-bind="drawerAttrs"
    class="drawer-form-page"
    :class="{ 'drawer-form-page--fullscreen': isFullscreen }"
    @open="handleOpen"
    @closed="handleClosed"
  >
    <template #header>
      <slot
        name="header"
        :fullscreen="isFullscreen"
        :title="props.title"
        :toggle-fullscreen="toggleFullscreen"
      >
        <div class="drawer-form-page__header">
          <div class="drawer-form-page__header-main">
            <div class="drawer-form-page__title-stack">
              <span
                v-if="props.breadcrumb"
                class="drawer-form-page__breadcrumb"
              >
                <EllipsisText :text="props.breadcrumb" />
              </span>
              <span class="drawer-form-page__title">
                <EllipsisText :text="props.title" />
              </span>
            </div>
          </div>
          <div class="drawer-form-page__header-actions">
            <span class="drawer-form-page__status">
              <i aria-hidden="true"></i>
              {{ resolvedStatusText }}
            </span>
            <ElTooltip
              v-if="props.fullscreenButton"
              :content="fullscreenToggleText"
              placement="bottom"
            >
              <ElButton
                link
                :icon="isFullscreen ? ScaleToOriginal : FullScreen"
                :aria-label="fullscreenToggleText"
                @click="toggleFullscreen"
              />
            </ElTooltip>
            <ElTooltip :content="t('common.close')" placement="bottom">
              <ElButton
                link
                class="drawer-form-page__close"
                :icon="Close"
                :aria-label="t('common.close')"
                @click="close"
              />
            </ElTooltip>
          </div>
          <nav
            v-if="anchorGroups.length"
            class="drawer-form-page__anchors"
            :aria-label="t('components.drawerFormPage.formSections')"
          >
            <button
              v-for="{ entry, index } in anchorGroups"
              :key="`${entry.label}-${index}`"
              type="button"
              class="drawer-form-page__anchor"
              :class="{ 'is-active': groupModel === index }"
              :aria-current="groupModel === index ? 'true' : undefined"
              @click="
                groupModel = index;
                scrollToAnchor(index);
              "
            >
              {{ entry.label }}
            </button>
          </nav>
        </div>
      </slot>
    </template>

    <div
      ref="contentRef"
      class="drawer-form-page__content"
      :class="{ 'drawer-form-page__content--detail': isView }"
      v-loading="props.loading"
      @scroll.passive="handleContentScroll"
    >
      <SchemaForm
        ref="formRef"
        v-bind="props.schemaFormProps"
        v-model="formValues"
        :schema="props.schema"
        :mode="props.mode"
        :columns="formColumns"
        :disabled="props.disabled"
        :loading="props.loading"
      >
        <template
          v-for="slotName in fieldSlotNames"
          :key="slotName"
          #[slotName]="slotProps"
        >
          <slot :name="slotName" v-bind="slotProps"></slot>
        </template>
      </SchemaForm>

      <slot></slot>
    </div>

    <template v-if="props.showFooter" #footer>
      <slot
        name="footer"
        :cancel="handleCancel"
        :submit="submit"
        :submitting="props.submitting"
      >
        <div class="drawer-form-page__footer">
          <ElButton
            v-if="props.showCancelButton"
            :disabled="props.submitting"
            @click="handleCancel"
          >
            {{ resolvedCancelText }}
          </ElButton>
          <ElButton
            v-if="shouldShowSubmit"
            type="primary"
            :disabled="props.loading"
            :loading="props.submitting"
            @click="submit"
          >
            {{ resolvedSubmitText }}
          </ElButton>
        </div>
      </slot>
    </template>
  </ElDrawer>
</template>

<style scoped lang="scss">
.drawer-form-page {
  :deep(.el-drawer__header) {
    padding: 0;
    margin-bottom: 0;
    background: var(--el-bg-color);
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  :deep(.el-drawer__body) {
    display: flex;
    flex-direction: column;
    min-height: 0;
    padding: 0;
  }

  :deep(.el-drawer__footer) {
    padding: 12px 20px;
    border-top: 1px solid var(--el-border-color-lighter);
  }
}

.drawer-form-page__header {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
}

.drawer-form-page__footer {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: flex-end;
}

.drawer-form-page__header-main {
  display: flex;
  flex: 1;
  gap: 10px;
  align-items: center;
  min-width: 0;
  min-height: 56px;
  padding-left: 20px;
}

.drawer-form-page__title-stack {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.drawer-form-page__breadcrumb {
  min-width: 0;
  font-size: 12px;
  line-height: 16px;
  color: var(--el-text-color-placeholder);
}

.drawer-form-page__title {
  min-width: 0;
  font-size: 18px;
  font-weight: 600;
  line-height: 24px;
}

.drawer-form-page__header-actions {
  display: flex;
  gap: 4px;
  align-items: center;
  margin-left: 16px;
  padding-right: 20px;
}

.drawer-form-page__close {
  --el-button-text-color: #666;
  --el-button-hover-text-color: #666;
  --el-button-active-text-color: #666;

  width: 22px;
  height: 22px;
  padding: 0;
  font-size: 22px;
  color: #666;

  :deep(.el-icon) {
    width: 22px;
    height: 22px;
    font-size: 22px;
  }
}

.drawer-form-page__status {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  margin-right: 10px;
  font-size: 12px;
  color: var(--el-text-color-secondary);
  white-space: nowrap;
}

.drawer-form-page__status i {
  width: 6px;
  height: 6px;
  background: var(--el-color-success);
  border-radius: 50%;
  box-shadow: 0 0 0 3px var(--el-color-success-light-9);
}

/* 不写 width：栅格项默认就是铺满，content-box 下再加 padding 会撑出抽屉 */
.drawer-form-page__anchors {
  display: flex;
  grid-column: 1 / -1;
  gap: 28px;
  align-items: center;
  height: 44px;
  padding: 0 24px;
  overflow-x: auto;
  background: var(--el-bg-color);
  border-top: 1px solid var(--el-border-color-lighter);
}

.drawer-form-page__anchor {
  position: relative;
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  height: 100%;
  padding: 0 1px;
  font: inherit;
  font-size: 13px;
  color: var(--el-text-color-regular);
  white-space: nowrap;
  cursor: pointer;
  background: transparent;
  border: 0;
}

.drawer-form-page__anchor::after {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 20px;
  height: 2px;
  content: '';
  background: transparent;
  border-radius: 2px;
  transform: translateX(-50%);
}

.drawer-form-page__anchor:hover,
.drawer-form-page__anchor.is-active {
  color: var(--el-color-primary);
}

.drawer-form-page__anchor.is-active {
  font-weight: 600;
}

.drawer-form-page__anchor.is-active::after {
  background: var(--el-color-primary);
}

.drawer-form-page__content {
  flex: 1;
  min-width: 0;
  min-height: 0;
  overflow-x: hidden;
  overflow-y: auto;
}

/* 查看态把分区卡片摊在页面底色上，白底边框留给卡片自己 */
.drawer-form-page__content--detail {
  padding: 20px 24px 8px;
  background: var(--drawer-form-page-detail-bg, var(--el-bg-color-page));
}
</style>
