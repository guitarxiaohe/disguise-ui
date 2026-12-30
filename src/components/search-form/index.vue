<script setup lang="ts">
import type { FieldContext, SchemaFormMode } from '../schema-form';
import type {
  ResolvedEntry,
  ResolvedField,
  ResolvedGroup,
} from '../schema-form/schema-form.type';
import type { SearchFormItem, SearchFormValues } from './index.type';

import { computed, nextTick, ref, useSlots, watch } from 'vue';

import { ArrowDown, ArrowUp } from '@element-plus/icons-vue';
import { ElButton } from 'element-plus';

import { $t as t } from '@/runtime/i18n';

import {
  evalCondition,
  flattenFields,
  isGroup,
} from '../schema-form/schema-form.util';
import SchemaForm from '../schema-form/schema-form.vue';
import { normalizeSearchQuery } from './normalize';

const props = withDefaults(
  defineProps<{
    collapsedRows?: number;
    columns?: number;
    disabled?: boolean;
    labelAlign?: 'center' | 'left' | 'right';
    /** 标签与控件的间距，默认贴紧 */
    labelGap?: number | string;
    labelPosition?: 'left' | 'right' | 'top';
    labelWidth?: number | string;
    mode?: SchemaFormMode;
    schema?: SearchFormItem[];
    showActions?: boolean;
  }>(),
  {
    collapsedRows: 2,
    columns: 4,
    disabled: false,
    labelAlign: 'left',
    labelGap: 6,
    labelPosition: 'left',
    labelWidth: 'auto',
    mode: 'create',
    schema: () => [],
    showActions: true,
  },
);

const emit = defineEmits<{
  reset: [values: SearchFormValues];
  search: [values: SearchFormValues];
}>();

const model = defineModel<SearchFormValues>({ default: () => ({}) });
const slots = useSlots();
const expanded = ref(false);
const schemaFormRef = ref<InstanceType<typeof SchemaForm>>();
const autoSearchFieldTypes = new Set(['async-select', 'cascader', 'select']);

const formStyle = computed(() => ({
  '--search-form-label-gap':
    typeof props.labelGap === 'number' ? `${props.labelGap}px` : props.labelGap,
}));

const entries = computed(() => props.schema as ResolvedEntry[]);
const context = computed<FieldContext>(() => ({
  mode: props.mode,
  values: model.value ?? {},
}));
/**
 * 查询区只认 `hidden`：`hideOnCreate`/`hideOnEdit` 说的是抽屉表单的新建与编辑，
 * 而查询表单的 mode 默认就是 create，沿用会让这些字段在查询条件里静默消失。
 */
function isHiddenInSearch(entry: ResolvedEntry) {
  return evalCondition(entry.hidden, context.value);
}
const visibleEntries = computed(() =>
  entries.value.filter((entry) => {
    if (isHiddenInSearch(entry)) return false;
    if (isGroup(entry)) return visibleChildren(entry).length > 0;
    return true;
  }),
);
const maxCollapsedItems = computed(() =>
  Math.max(props.columns * props.collapsedRows, props.columns),
);
const shouldCollapse = computed(
  () =>
    props.showActions && visibleEntries.value.length > maxCollapsedItems.value,
);
const displaySchema = computed<SearchFormItem[]>(() => {
  const schema =
    !shouldCollapse.value || expanded.value
      ? visibleEntries.value
      : visibleEntries.value.slice(0, maxCollapsedItems.value);
  return schema as SearchFormItem[];
});
const slotNames = computed(() => Object.keys(slots));

function visibleChildren(group: ResolvedGroup) {
  return group.children.filter((child) => !isHiddenInSearch(child));
}

function allFields() {
  return flattenFields(entries.value);
}

function getDefaultValues() {
  return Object.fromEntries(
    allFields().map((field) => [field.prop, field.defaultValue]),
  );
}

/**
 * 交给接口的查询条件。整份 model 里有隐藏字段、空占位串和区间数组，
 * 直接透传会让「界面上没填」等于「查空值」，所以与 `search` 插槽共用同一份归一化。
 */
function getValues() {
  return normalizeSearchQuery(model.value);
}

function handleSubmit() {
  emit('search', getValues());
}

function handleEnterKeydown(event: KeyboardEvent) {
  if (event.isComposing) return;
  const target = event.target as HTMLElement | null;
  if (target?.tagName !== 'INPUT') return;
  if (
    target.closest('.async-select, .el-select, .el-cascader, .el-date-editor')
  ) {
    return;
  }

  event.preventDefault();
  handleSubmit();
}

async function handleFieldChange(field: ResolvedField) {
  if (!autoSearchFieldTypes.has(field.type)) return;
  await nextTick();
  handleSubmit();
}

function handleReset() {
  model.value = getDefaultValues();
  emit('reset', getValues());
}

async function validate() {
  return (await schemaFormRef.value?.validate()) ?? false;
}

watch(shouldCollapse, (collapsible) => {
  if (!collapsible) expanded.value = false;
});

defineExpose({
  getValues,
  validate,
  reset: handleReset,
  search: handleSubmit,
});
</script>

<template>
  <form
    class="search-form"
    :style="formStyle"
    @keydown.enter="handleEnterKeydown"
    @submit.prevent="handleSubmit"
  >
    <SchemaForm
      ref="schemaFormRef"
      v-model="model"
      class="search-form__schema"
      :columns="columns"
      :disabled="disabled"
      :schema="displaySchema"
      :mode="mode"
      :ignore-mode-visibility="true"
      :label-align="labelAlign"
      :label-position="labelPosition"
      :label-width="labelWidth"
      :item-gap="12"
      @field-change="handleFieldChange"
    >
      <template
        v-for="slotName in slotNames"
        :key="slotName"
        #[slotName]="slotProps"
      >
        <slot :name="slotName" v-bind="slotProps"></slot>
      </template>
    </SchemaForm>

    <div v-if="showActions" class="search-form__actions">
      <ElButton type="primary" native-type="submit">
        {{ t('components.searchForm.search') }}
      </ElButton>
      <ElButton native-type="button" @click="handleReset">
        {{ t('components.searchForm.reset') }}
      </ElButton>
      <ElButton
        v-if="shouldCollapse"
        link
        type="primary"
        native-type="button"
        :icon="expanded ? ArrowUp : ArrowDown"
        @click="expanded = !expanded"
      >
        {{
          expanded
            ? t('components.searchForm.collapse')
            : t('components.searchForm.expand')
        }}
      </ElButton>
    </div>
  </form>
</template>

<style scoped lang="scss">
.search-form {
  width: 100%;
}

.search-form__actions {
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: flex-end;
}

:deep(.el-form-item) {
  margin-bottom: 12px;
}

/* EP 会把标签对齐到最长标签，短标签被顶开几十字；查询条里标签贴紧控件 */
:deep(.el-form-item__label-wrap) {
  margin-right: 0 !important;
  margin-left: 0 !important;
}

:deep(.el-form-item--label-left .el-form-item__label),
:deep(.el-form-item--label-right .el-form-item__label) {
  padding-right: var(--search-form-label-gap);
}

:deep(.el-input),
:deep(.el-select),
:deep(.el-input-number),
:deep(.el-date-editor) {
  width: 100%;
}
</style>
