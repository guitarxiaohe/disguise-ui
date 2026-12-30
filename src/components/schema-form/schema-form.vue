<script setup lang="ts">
import type { FormInstance } from 'element-plus';

import type {
  FieldContext,
  ResolvedEntry,
  ResolvedField,
  ResolvedGroup,
  SchemaFormExpose,
  SchemaFormProps,
} from './schema-form.type';

import { computed, nextTick, ref, shallowRef, watch } from 'vue';

import { ElCol, ElForm, ElFormItem, ElRow } from 'element-plus';

import { $t as t } from '@/runtime/i18n';

import EllipsisText from './ellipsis-text.vue';
import SchemaFormItem from './schema-form-item.vue';
import {
  evalCondition,
  isFieldHidden,
  isGroup,
  needsSeedValue,
  seedFieldValue,
  toResolvedEntries,
} from './schema-form.util';

const props = withDefaults(defineProps<SchemaFormProps>(), {
  columns: 1,
  disabled: false,
  groupGap: 0,
  ignoreModeVisibility: false,
  itemGap: 30,
  labelAlign: undefined,
  labelGap: 20,
  labelPosition: 'top',
  labelWidth: 'auto',
  loading: false,
  mode: 'create',
  schema: () => [],
  underline: false,
});
const emit = defineEmits<{
  'field-change': [field: ResolvedField, value: any];
}>();

const model = defineModel<Record<string, any>>({ default: () => ({}) });

const formRef = ref<FormInstance>();
const fieldRefs = new Map<string, InstanceType<typeof SchemaFormItem>>();

function setFieldRef(prop: string, instance: unknown) {
  if (instance) {
    fieldRefs.set(prop, instance as InstanceType<typeof SchemaFormItem>);
  } else {
    fieldRefs.delete(prop);
  }
}
const scrollIntoViewOptions: ScrollIntoViewOptions = {
  behavior: 'smooth',
  block: 'center',
};

const entries = computed(() => toResolvedEntries(props.schema));

/** 平铺后的全部叶子字段，分组只是布局容器 */
const flatFields = computed(() =>
  entries.value.flatMap((entry) => (isGroup(entry) ? entry.children : [entry])),
);

/** 只扫描需要补初值的字段（显式默认值或带行数下限的明细行），避免每次写入都遍历整张表 */
const fieldsWithDefaults = computed(() =>
  flatFields.value.filter(needsSeedValue),
);

const context = computed<FieldContext>(() => ({
  mode: props.mode,
  values: model.value ?? {},
}));

const visibleEntries = computed(() =>
  entries.value.filter((entry) => {
    if (isFieldHidden(entry, context.value)) return false;
    if (isGroup(entry)) return visibleChildren(entry).length > 0;
    return true;
  }),
);

/** 派生值按可见属性收敛，隐藏字段只在被改过时参与提交 */
const visibleProps = computed(
  () =>
    new Set(
      visibleEntries.value.flatMap((entry) =>
        isGroup(entry)
          ? visibleChildren(entry).map((child) => child.prop)
          : [entry.prop],
      ),
    ),
);

function visibleChildren(group: ResolvedGroup) {
  return group.children.filter((child) => !isFieldHidden(child, context.value));
}

/** 校验失败时按可见顺序定位第一项 */
const visibleFields = computed(() =>
  flatFields.value.filter((field) => visibleProps.value.has(field.prop)),
);

const hiddenFields = computed(() =>
  flatFields.value.filter((field) => !visibleProps.value.has(field.prop)),
);

const schemaProps = computed(
  () => new Set(flatFields.value.map((field) => field.prop)),
);

const defaultSpan = computed(() => Math.floor(24 / props.columns));

const formClass = computed(() => ({
  [`schema-form--label-align-${props.labelAlign}`]: !!props.labelAlign,
  'schema-form--underline': props.underline,
}));
const isView = computed(() => props.mode === 'view');
const effectiveLabelPosition = computed(() =>
  isView.value ? 'left' : props.labelPosition,
);

function toCssSize(value: number | string) {
  return typeof value === 'number' ? `${value}px` : value;
}

const formStyle = computed(() => ({
  '--schema-form-group-gap': toCssSize(props.groupGap),
  '--schema-form-item-gap': toCssSize(props.itemGap),
  '--schema-form-label-gap': toCssSize(props.labelGap),
}));

/**
 * 分组没有 prop，用首次出现时登记的 id 作 key：写死下标会让前序分组隐藏时
 * 后续分组整体重挂载，异步下拉和富文本会被重新初始化。
 */
const groupIds = new WeakMap<ResolvedGroup, string>();
let groupIdSeed = 0;

function entryKey(entry: ResolvedEntry) {
  if (!isGroup(entry)) return entry.prop;
  const existing = groupIds.get(entry);
  if (existing) return existing;
  const created = `group-${++groupIdSeed}`;
  groupIds.set(entry, created);
  return created;
}

/** 组内子项按 span 作为 flex 权重横向分配，不写则等分 */
function childStyle(child: ResolvedField, alignToColumns = false) {
  if (alignToColumns) {
    return {
      gridColumn: child.newRow
        ? '1 / -1'
        : `span ${child.span ?? defaultSpan.value}`,
    };
  }
  return { flex: `${child.span ?? 1} 1 0` };
}

/** 子项的必填星号由容器标签统一呈现 */
function isGroupRequired(group: ResolvedGroup) {
  return visibleChildren(group).some((child) =>
    evalCondition(child.required, context.value),
  );
}

function anchorGroupNumber(group: ResolvedGroup) {
  const groups = visibleEntries.value.filter(
    (entry): entry is ResolvedGroup => isGroup(entry) && !!entry.anchor,
  );
  return String(groups.indexOf(group) + 1).padStart(2, '0');
}

function isDisabled(field: ResolvedField, group?: ResolvedGroup) {
  return (
    props.disabled ||
    evalCondition(group?.disabled, context.value) ||
    evalCondition(field.disabled, context.value)
  );
}

/** 详情态与字段级 readonly 走同一条呈现路径：直接给文本、图片、附件，不摆禁用控件 */
function isReadonly(field: ResolvedField) {
  return isView.value || !!field.readonly;
}

/**
 * 详情态的分区：分组各自成卡，散落的顶层字段合并成一段无标题的描述列表。
 * 卡片顺序与锚点索引都跟着 schema 原顺序，抽屉的锚点栏按 schema 下标找元素。
 */
type DetailBlock = {
  children: ResolvedField[];
  group?: ResolvedGroup;
  key: string;
};

const detailBlocks = computed<DetailBlock[]>(() => {
  const blocks: DetailBlock[] = [];
  for (const entry of visibleEntries.value) {
    if (isGroup(entry)) {
      const children = visibleChildren(entry);
      if (children.length > 0) {
        blocks.push({ children, group: entry, key: entryKey(entry) });
      }
      continue;
    }
    const last = blocks[blocks.length - 1];
    if (last && !last.group) last.children.push(entry);
    else blocks.push({ children: [entry], key: entryKey(entry) });
  }
  return blocks;
});

/** 用户改过的字段：被联动隐藏的字段只有改过才提交，显式清空才不会被旧行值盖回 */
const touchedProps = new Set<string>();

function setValue(field: ResolvedField, value: any) {
  const values = model.value ?? {};
  if (Object.is(values[field.prop], value)) return;
  touchedProps.add(field.prop);
  // 仍然整体替换：宿主可能用普通对象接 update:modelValue，就地写入收不到通知
  commitModel({ ...values, [field.prop]: value });
  emit('field-change', field, value);
}

/**
 * ElForm 的 resetFields 复位到「每个表单项挂载那一刻」的快照，抽屉复用不重新挂载时
 * 编辑第二行点重置会回到第一行，所以初值由组件自己采集。
 */
const initialSnapshot = shallowRef<Record<string, any>>({});
/** 组件自己写入的内容；宿主把它复制成新对象回传时内容一致，不能当成换行 */
let ownWrite: null | Record<string, any> = null;

function sameContent(left: Record<string, any>, right: Record<string, any>) {
  const keys = Object.keys(left);
  return (
    keys.length === Object.keys(right).length &&
    keys.every((key) => Object.is(left[key], right[key]))
  );
}

function commitModel(next: Record<string, any>) {
  ownWrite = next;
  model.value = next;
}

/** 只在宿主设入新的一行或回填详情时重采初值，否则初值会跟着用户输入漂移 */
function captureSnapshot(values: Record<string, any>) {
  if (ownWrite && (values === ownWrite || sameContent(values, ownWrite)))
    return;
  initialSnapshot.value = { ...values };
  touchedProps.clear();
}

// 仅在键缺失时补默认值，用户主动清空后的空值不会被重新填充
watch(
  [entries, model],
  () => {
    const values = model.value ?? {};
    captureSnapshot(values);
    const patch: Record<string, any> = {};
    for (const field of fieldsWithDefaults.value) {
      if (!(field.prop in values)) patch[field.prop] = seedFieldValue(field);
    }
    if (Object.keys(patch).length > 0) {
      commitModel({ ...values, ...patch });
      // 默认值属于初值，重置后不该丢
      initialSnapshot.value = { ...initialSnapshot.value, ...patch };
    }
  },
  { immediate: true },
);

function resetFields() {
  commitModel({ ...initialSnapshot.value });
  touchedProps.clear();
  formRef.value?.clearValidate();
}

/**
 * 提交值：可见字段取当前值；被联动隐藏的字段仅在用户改过后提交，否则交给宿主按原行
 * 合并；非 schema 键（defaultValues 里的那些）不会被丢掉。
 */
function getValues() {
  const values = model.value ?? {};
  const next: Record<string, any> = {};
  for (const [key, value] of Object.entries(values)) {
    if (!schemaProps.value.has(key)) next[key] = value;
  }
  for (const field of visibleFields.value)
    next[field.prop] = values[field.prop];
  for (const field of hiddenFields.value) {
    if (touchedProps.has(field.prop)) next[field.prop] = values[field.prop];
  }
  return next;
}

async function validate() {
  if (!formRef.value) return false;
  try {
    await formRef.value.validate();
    return true;
  } catch (invalidFields) {
    const failedProps = new Set(
      invalidFields && typeof invalidFields === 'object'
        ? Object.keys(invalidFields)
        : [],
    );
    const firstFailedProp =
      visibleFields.value.find((field) => failedProps.has(field.prop))?.prop ??
      failedProps.values().next().value;

    if (firstFailedProp) {
      for (const prop of failedProps) fieldRefs.get(prop)?.activateFirstError();
      await nextTick();
      formRef.value?.scrollToField(firstFailedProp);
    }

    return false;
  }
}

defineExpose<SchemaFormExpose>({
  validate,
  clearValidate: () => formRef.value?.clearValidate(),
  resetFields,
  getValues,
});
</script>

<template>
  <div v-loading="loading" class="schema-form-root">
    <!--
      详情态渲染成描述列表而不是「控件 + 禁用」：没有 ElForm，也就没有校验、
      必填星号和整表共享的 label 宽度池，列宽全部交给栅格。
    -->
    <div v-if="isView" class="schema-form-detail" :style="formStyle">
      <section
        v-for="block in detailBlocks"
        :key="block.key"
        class="schema-form-detail__section"
        :class="{ 'schema-form-detail__section--plain': !block.group }"
        :data-form-anchor="
          block.group?.anchor ? entries.indexOf(block.group) : undefined
        "
      >
        <header v-if="block.group" class="schema-form-detail__header">
          <h3 class="schema-form-detail__title">
            <EllipsisText :text="block.group.label" />
          </h3>
          <small
            v-if="block.group.description"
            class="schema-form-detail__desc"
          >
            <EllipsisText :text="block.group.description" />
          </small>
        </header>

        <div class="schema-form-detail__grid">
          <SchemaFormItem
            v-for="child in block.children"
            :key="child.prop"
            :ref="(instance) => setFieldRef(child.prop, instance)"
            detail
            :field="child"
            :context="context"
            :label-position="effectiveLabelPosition"
            :model-value="model[child.prop]"
            :disabled="isDisabled(child, block.group)"
            readonly
          >
            <template #default="slotProps">
              <slot :name="child.prop" v-bind="slotProps"></slot>
            </template>
          </SchemaFormItem>
        </div>
      </section>
    </div>

    <ElForm
      v-else
      ref="formRef"
      class="schema-form"
      :class="formClass"
      :style="formStyle"
      :model="model"
      :label-width="labelWidth"
      :label-position="effectiveLabelPosition"
      :scroll-into-view-options="scrollIntoViewOptions"
    >
      <ElRow :gutter="16">
        <template
          v-for="(entry, index) in visibleEntries"
          :key="entryKey(entry)"
        >
          <div
            v-if="entry.newRow"
            class="schema-form__row-break"
            aria-hidden="true"
          ></div>

          <ElCol
            :span="
              entry.span ??
              (entry.type === 'group' || entry.type === 'array'
                ? 24
                : defaultSpan)
            "
            :class="{
              'schema-form-col--anchor-group':
                entry.type === 'group' && entry.anchor,
              'schema-form-col--group-divider':
                entry.type === 'group' && index > 0,
            }"
          >
            <ElFormItem
              v-if="entry.type === 'group'"
              class="schema-form-group"
              :class="{
                'schema-form-group--anchor': entry.anchor,
              }"
              :data-form-anchor="
                entry.anchor ? entries.indexOf(entry) : undefined
              "
              :label="entry.label"
              :label-width="entry.anchor ? '100%' : undefined"
            >
              <template #label>
                <div v-if="entry.anchor" class="schema-form-group__header">
                  <span class="schema-form-group__index">
                    {{ anchorGroupNumber(entry) }}
                  </span>
                  <span class="schema-form-group__heading">
                    <strong>{{ entry.label }}</strong>
                    <small v-if="entry.description">
                      {{ entry.description }}
                    </small>
                  </span>
                  <span
                    v-if="isGroupRequired(entry)"
                    class="schema-form-group__required-note"
                  >
                    {{ t('schemaForm.requiredNote') }}
                  </span>
                </div>
                <span v-else>{{ entry.label }}</span>
              </template>
              <div
                class="schema-form-group__body"
                :class="{ 'schema-form-group__body--grid': entry.anchor }"
              >
                <SchemaFormItem
                  v-for="child in visibleChildren(entry)"
                  :key="child.prop"
                  :ref="(instance) => setFieldRef(child.prop, instance)"
                  :style="childStyle(child, entry.anchor)"
                  :hide-label="!entry.anchor"
                  :field="child"
                  :context="context"
                  :label-position="effectiveLabelPosition"
                  :model-value="model[child.prop]"
                  :disabled="isDisabled(child, entry)"
                  :readonly="isReadonly(child)"
                  @update:model-value="setValue(child, $event)"
                >
                  <template #default="slotProps">
                    <slot :name="child.prop" v-bind="slotProps"></slot>
                  </template>
                </SchemaFormItem>
              </div>

              <div v-if="entry.tip" class="schema-form-group__tip">
                {{ entry.tip }}
              </div>
            </ElFormItem>

            <SchemaFormItem
              v-else
              :ref="(instance) => setFieldRef(entry.prop, instance)"
              :field="entry"
              :context="context"
              :label-position="effectiveLabelPosition"
              :model-value="model[entry.prop]"
              :disabled="isDisabled(entry)"
              :readonly="isReadonly(entry)"
              @update:model-value="setValue(entry, $event)"
            >
              <template #default="slotProps">
                <slot :name="entry.prop" v-bind="slotProps"></slot>
              </template>
            </SchemaFormItem>
          </ElCol>
        </template>
      </ElRow>
    </ElForm>
  </div>
</template>

<style scoped lang="scss">
.schema-form :deep([data-form-anchor]) {
  scroll-margin-top: 58px;
}

.schema-form {
  width: 100%;

  /* EP 在 .el-form-item 上写死 18px，需在项上覆盖变量与 margin */
  :deep(.el-form-item) {
    --el-form-item-margin-bottom: var(--schema-form-item-gap);

    margin-bottom: var(--schema-form-item-gap);
  }

  :deep(.schema-form-group) {
    margin-top: var(--schema-form-group-gap);
    margin-bottom: calc(
      var(--schema-form-item-gap) + var(--schema-form-group-gap)
    );
  }

  &.schema-form--label-align-left :deep(.el-form-item__label) {
    justify-content: flex-start;
    text-align: left;
  }

  &.schema-form--label-align-center :deep(.el-form-item__label) {
    justify-content: center;
    text-align: center;
  }

  &.schema-form--label-align-right :deep(.el-form-item__label) {
    justify-content: flex-end;
    text-align: right;
  }

  &.el-form--label-left :deep(.el-form-item__label) {
    // padding-right: var(--schema-form-label-gap);
  }

  &.el-form--label-right :deep(.el-form-item__label) {
    padding-left: var(--schema-form-label-gap);
  }

  &.el-form--label-top :deep(.el-form-item__label) {
    // padding-bottom: var(--schema-form-label-gap);
  }

  // Element Plus 使用 box-shadow 绘制外框；仅在传入 underline 时改为底部边框。
  &.schema-form--underline {
    :deep(.el-input__wrapper),
    :deep(.el-textarea__inner),
    :deep(.el-select__wrapper) {
      border: 0;
      border-bottom: 1px solid #e5e7eb;
      border-radius: 0;
      box-shadow: none !important;

      &:hover {
        border-bottom-color: var(--el-border-color-hover);
      }

      &:focus,
      &.is-focus,
      &.is-focused {
        border-bottom-color: var(--el-color-primary);
      }
    }

    :deep(.el-input-group__append),
    :deep(.el-input-group__prepend) {
      border-bottom: 1px solid #e5e7eb;
      border-radius: 0;
      box-shadow: none;
    }

    :deep(.el-input-number__decrease),
    :deep(.el-input-number__increase) {
      border-right: 0;
      border-left: 0;
      border-radius: 0;
    }

    :deep(.is-error .el-input__wrapper),
    :deep(.is-error .el-textarea__inner),
    :deep(.is-error .el-select__wrapper) {
      border-bottom-color: var(--el-color-danger);
    }

    :deep(.el-input.is-disabled .el-input__wrapper),
    :deep(.el-textarea.is-disabled .el-textarea__inner),
    :deep(.el-select__wrapper.is-disabled),
    :deep(.el-range-editor.is-disabled) {
      border-bottom-color: var(--el-disabled-border-color);
    }
  }
}

/* ElRow 为 flex 布局，占满一行宽度即可强制换行 */
.schema-form__row-break {
  flex-basis: 100%;
  width: 0;
  height: 0;
  padding: 0;
  margin: 0;
}

.schema-form-col--group-divider {
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}

.schema-form-group__body {
  display: flex;
  gap: 8px;
  width: 100%;

  /* 子项的间距由容器统一控制，避免出现双倍行距 */
  :deep(.schema-form-item) {
    --el-form-item-margin-bottom: 0;

    min-width: 0;
    margin-bottom: 0;
  }
}

.schema-form-group__body--grid {
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  gap: var(--schema-form-item-gap) 16px;
}

.schema-form-group__body--grid :deep(.schema-form-item) {
  min-width: 0;
}

.schema-form :deep(.schema-form-group--anchor) {
  display: block;
  margin-top: var(--schema-form-group-gap);
  overflow: hidden;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  box-shadow:
    0 1px 2px rgb(31 35 41 / 3%),
    0 6px 20px rgb(31 35 41 / 3.5%);
}

/* 分组标题写死 label-width：EP 的 auto 会把标签宽度登记给整张表对齐，
   通栏的标题会把字段的内容列挤成 0 宽；同时它不再套 label-wrap，下面的 > 选择器才命中 */
.schema-form :deep(.schema-form-group--anchor > .el-form-item__label) {
  display: block;
  width: 100%;
  height: auto;
  padding: 0;
  margin: 0;
}

.schema-form :deep(.schema-form-group--anchor > .el-form-item__content) {
  display: block;
  width: 100%;
  padding: 22px;
  line-height: 1.5;
}

.schema-form-col--anchor-group.schema-form-col--group-divider {
  padding-top: 0;
  border-top: 0;
}

.schema-form-group__header {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  width: 100%;
  min-height: 66px;
  padding: 15px 22px 14px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.schema-form-group__index {
  display: grid;
  flex: 0 0 28px;
  place-items: center;
  width: 28px;
  height: 28px;
  margin-top: 1px;
  font-size: 11px;
  font-weight: 600;
  color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
  border: 1px solid var(--el-color-primary-light-7);
  border-radius: 6px;
}

.schema-form-group__heading {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.schema-form-group__heading strong {
  font-size: 16px;
  font-weight: 600;
  line-height: 24px;
  color: var(--el-text-color-primary);
}

.schema-form-group__heading small {
  margin-top: 2px;
  font-size: 12px;
  font-weight: 400;
  line-height: 18px;
  color: var(--el-text-color-secondary);
}

.schema-form-group__required-note {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 400;
  line-height: 24px;
  color: var(--el-text-color-secondary);
}

.schema-form-group__required-note::before {
  margin-right: 4px;
  color: var(--el-color-danger);
  content: '*';
}

.schema-form-group__tip {
  width: 100%;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}

/* -------------------------------- 详情态 -------------------------------- */

/*
 * 列数只随宽度变，尺度不变：标签列 104px、语言列 96px、缩略图 64px、附件行高
 * 34px 都是定值，展开抽屉是多排几列而不是把每样东西放大。
 * 用容器查询而不是视口断点：560px 抽屉嵌在 1920px 屏幕上仍只该排一列。
 * 断点比设计稿的抽屉宽度早 48px，量的是描述列表自身，抽屉左右内边距不在里面。
 */
.schema-form-detail :deep([data-form-anchor]) {
  scroll-margin-top: 12px;
}

.schema-form-detail {
  --schema-form-detail-label-width: 104px;

  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  font-size: 14px;
  line-height: 22px;
  color: var(--el-text-color-primary);
  container-type: inline-size;
}

.schema-form-detail__section {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 8px;
  box-shadow: 0 1px 2px rgb(31 35 41 / 4%);
}

/* 没有分组包装的顶层字段直接摊在抽屉正文上，不再套一层空标题卡片 */
.schema-form-detail__section--plain {
  background: transparent;
  border: 0;
  box-shadow: none;
}

.schema-form-detail__header {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 44px;
  padding: 0 24px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.schema-form-detail__title {
  position: relative;
  min-width: 0;
  padding-left: 11px;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
}

.schema-form-detail__title::before {
  position: absolute;
  top: 50%;
  left: 0;
  width: 3px;
  height: 12px;
  content: '';
  background: var(--el-color-primary);
  border-radius: 2px;
  transform: translateY(-50%);
}

.schema-form-detail__desc {
  min-width: 0;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.schema-form-detail__grid {
  --schema-form-detail-file-cols: 1;

  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px 40px;
  min-width: 0;
  padding: 20px 24px;
}

/* 断点按 .schema-form-detail 自身宽度取：抽屉体左右各 20px、详情容器左右各 24px，
   即设计稿抽屉宽度 760/1200/1600 各减 88px。 */
@container (min-width: 672px) {
  .schema-form-detail__grid {
    --schema-form-detail-file-cols: 2;

    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (min-width: 1112px) {
  .schema-form-detail__grid {
    --schema-form-detail-file-cols: 3;

    column-gap: 48px;
  }
}

@container (min-width: 1512px) {
  .schema-form-detail__grid {
    --schema-form-detail-file-cols: 4;

    grid-template-columns: repeat(3, minmax(0, 1fr));
    column-gap: 56px;
  }
}

.schema-form-detail__section--plain .schema-form-detail__grid {
  padding: 0;
}

.schema-form-detail__grid > .schema-form-item--stack {
  grid-column: 1 / -1;
}
</style>
