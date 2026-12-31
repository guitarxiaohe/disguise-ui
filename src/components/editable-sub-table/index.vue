<script setup lang="ts">
import type {
  FieldContext,
  ResolvedField,
} from '../schema-form/schema-form.type';
import type {
  EditableSubTableExpose,
  EditableSubTableProps,
  SubTableColumn,
  SubTableRow,
} from './index.type';

import { computed, defineAsyncComponent } from 'vue';

import { ElButton, ElTable, ElTableColumn, ElTooltip } from 'element-plus';
import { CircleHelp, Plus } from 'lucide-vue-next';

import { $t as t } from '@/runtime/i18n';

import {
  aggregateCell,
  buildCellContext,
  buildFillPatch,
  createSubTableRow,
  isColumnRequired,
  resolveActionColumnWidth,
  resolveColumnAlign,
  resolveColumnMinWidth,
  resolveColumnProp,
  resolveColumnValue,
  toCellField,
} from './column.util';

type CellMode = 'computed' | 'control' | 'slot';

type CellPlan = {
  column: SubTableColumn;
  disabled: boolean;
  field: ResolvedField | null;
  mode: CellMode;
  text: any;
  value: any;
};

/** 纯展示单元格不会用到 field，模板需要一个非空占位满足类型 */
const UNUSED_CELL_FIELD = {
  label: '',
  prop: '',
  type: 'text',
} as ResolvedField;

type RenderedColumn = {
  column: SubTableColumn;
  kind: 'action' | 'data' | 'index';
};

const props = withDefaults(defineProps<EditableSubTableProps>(), {
  addable: true,
  copyable: false,
  modelValue: () => [],
  removable: true,
  // 显式声明 undefined：Boolean 缺省会落到 false，`??` 的自动探测就再也进不来
  showSummary: undefined,
  showIndex: true,
  size: 'small',
});
const emit = defineEmits<{
  add: [row: SubTableRow, index: number];
  change: [rows: SubTableRow[]];
  remove: [row: SubTableRow, index: number];
  'update:modelValue': [rows: SubTableRow[]];
}>();

/** 单元格复用 SchemaForm 的字段渲染：字典缓存、实体下拉、只读格式化都不用重写一遍 */
const SchemaFormItem = defineAsyncComponent(
  () => import('../schema-form/schema-form-item.vue'),
);

const rows = computed<SubTableRow[]>(() =>
  Array.isArray(props.modelValue) ? props.modelValue : [],
);
const readonlyMode = computed(() => !!props.readonly);
const editable = computed(() => !props.disabled && !readonlyMode.value);
const canAdd = computed(
  () =>
    editable.value &&
    props.addable &&
    (!props.maxRows || rows.value.length < props.maxRows),
);
const canRemove = computed(() => editable.value && props.removable);
const canCopy = computed(() => editable.value && props.copyable);
const showActions = computed(() => canRemove.value || canCopy.value);
/** 操作按钮的文案随语言变化，列宽得跟着当前文案算，写死会裁字 */
const actionWidth = computed(() =>
  resolveActionColumnWidth(
    [
      ...(canCopy.value ? [t('components.editableSubTable.copyRow')] : []),
      ...(canRemove.value ? [t('components.editableSubTable.deleteRow')] : []),
    ],
    props.size,
  ),
);
const summaryVisible = computed(
  () =>
    props.showSummary ??
    (rows.value.length > 0 && props.columns.some((c) => !!c.aggregate)),
);
/** 单元格内层字段要带 prop 路径才能挂进外层 ElForm；独立使用时只做呈现不做校验 */
const parentProp = computed(() => props.prop ?? '');
const cellContext = computed<FieldContext>(
  () => props.context ?? { mode: 'create', values: {} },
);
const toolbarHint = computed(() => {
  if (props.description) return props.description;
  return rows.value.length
    ? t('components.editableSubTable.rowCount', { count: rows.value.length })
    : '';
});

/** 合计与单元格都按列序取数，所以渲染顺序只在这里派生一次 */
const renderedColumns = computed<RenderedColumn[]>(() => {
  const columns: RenderedColumn[] = [];
  if (props.showIndex) {
    columns.push({
      column: { align: 'center', label: '#', type: 'index', width: 56 },
      kind: 'index',
    });
  }
  for (const column of props.columns) columns.push({ column, kind: 'data' });
  if (showActions.value) {
    columns.push({
      column: {
        align: 'center',
        fixed: 'right',
        label: t('components.tableEntity.action'),
        width: actionWidth.value,
      },
      kind: 'action',
    });
  }
  return columns;
});

function cellMode(column: SubTableColumn): CellMode {
  if (column.type === 'slot') return 'slot';
  if (
    column.type === 'computed' ||
    column.type === 'index' ||
    !column.prop ||
    !!column.compute
  ) {
    return 'computed';
  }
  return 'control';
}

function cellText(column: SubTableColumn, index: number) {
  const row = rows.value[index] ?? {};
  if (column.compute) return column.compute(row, index, rows.value);
  const value = column.prop ? row[column.prop] : undefined;
  return column.format ? column.format(value, row, index) : value;
}

function planCell(
  column: SubTableColumn,
  row: SubTableRow,
  index: number,
): CellPlan {
  const mode = cellMode(column);
  const value = column.prop ? row[column.prop] : undefined;
  const disabled =
    !!props.disabled || resolveColumnValue(column.disabled, row, index);
  const ctx = buildCellContext(
    cellContext.value,
    row,
    rows.value,
    index,
    column,
    value,
  );
  return {
    column,
    disabled,
    field:
      mode === 'control'
        ? {
            ...toCellField(column, {
              index,
              parentProp: parentProp.value,
              row,
              rows: rows.value,
            }),
            props: {
              size: props.size,
              ...resolveColumnProp(column.props, ctx),
            },
          }
        : null,
    mode,
    text: mode === 'computed' ? cellText(column, index) : undefined,
    value,
  };
}

const cellPlans = computed<CellPlan[][]>(() =>
  renderedColumns.value.map((item) =>
    item.kind === 'data'
      ? rows.value.map((row, index) => planCell(item.column, row, index))
      : [],
  ),
);

function commit(next: SubTableRow[]) {
  emit('update:modelValue', next);
  emit('change', next);
}

function setCell(
  index: number,
  column: SubTableColumn,
  value: any,
  records?: Record<string, any>[],
) {
  if (!column.prop) return;
  const next = [...rows.value];
  const row = {
    ...next[index],
    ...buildFillPatch(column, records),
    [column.prop]: value,
  };
  const patch = column.onChange?.({
    column,
    index,
    row,
    rows: next,
    value,
  });
  next[index] = patch ? { ...row, ...patch } : row;
  commit(next);
}

/** 带 fill 的实体列选中记录后要把其它列一并写进本行，其余列沿用 update:model-value */
function fillCell(
  index: number,
  column: SubTableColumn,
  value: any,
  records?: Record<string, any>[],
) {
  if (!column.fill) return;
  setCell(index, column, value, records);
}

function addRow(values?: SubTableRow) {
  if (!canAdd.value) return;
  const index = rows.value.length;
  const row = {
    ...createSubTableRow(props.columns, index, props.defaultRow),
    ...values,
  };
  commit([...rows.value, row]);
  emit('add', row, index);
}

function copyRow(index: number) {
  if (!canCopy.value) return;
  const clone: SubTableRow = { ...rows.value[index] };
  // 复制出来的行在服务端是新记录，带上原主键会被当成更新或撞唯一索引
  if (props.rowKey) delete clone[props.rowKey];
  const next = [...rows.value];
  next.splice(index + 1, 0, clone);
  commit(next);
  emit('add', clone, index + 1);
}

function removeRow(index: number) {
  if (!canRemove.value) return;
  const next = [...rows.value];
  const [removed] = next.splice(index, 1);
  commit(next);
  if (removed) emit('remove', removed, index);
}

/** 未落库的行没有主键，退回行下标保证 ElTable 的 key 不重复 */
function rowKeyMethod(row: SubTableRow) {
  const key = props.rowKey ? row[props.rowKey] : undefined;
  if (key !== null && key !== undefined && key !== '') return String(key);
  return `row-${rows.value.indexOf(row)}`;
}

function summaryMethod({
  columns,
}: {
  columns: { columnKey?: null | string }[];
}) {
  const defs = renderedColumns.value;
  return columns.map((item, index) => {
    if (index === 0) return t('components.editableSubTable.summary');
    const column = defs[Number(item.columnKey ?? index)]?.column;
    return column ? aggregateCell(column, rows.value) : '';
  });
}

function resolveEmptyText() {
  if (props.emptyText) return props.emptyText;
  // 加不了行的时候（只读或整表禁用）别提示「点击添加一行」
  return editable.value
    ? t('components.editableSubTable.empty')
    : t('schemaForm.empty');
}

defineExpose<EditableSubTableExpose>({
  addRow,
  getRows: () => rows.value,
  removeRow,
});
</script>

<template>
  <div
    class="editable-sub-table"
    :class="{ 'editable-sub-table--readonly': readonlyMode }"
  >
    <div v-if="toolbarHint || canAdd" class="editable-sub-table__toolbar">
      <span class="editable-sub-table__hint">{{ toolbarHint }}</span>
      <ElButton
        v-if="canAdd"
        class="editable-sub-table__add"
        plain
        size="small"
        type="primary"
        :icon="Plus"
        @click="addRow()"
      >
        {{ t('components.editableSubTable.addRow') }}
      </ElButton>
    </div>

    <ElTable
      class="editable-sub-table__table"
      :data="rows"
      :empty-text="resolveEmptyText()"
      :max-height="maxHeight"
      :row-key="rowKeyMethod"
      :show-summary="summaryVisible"
      :size="size"
      :summary-method="summaryMethod"
      :border="!readonlyMode"
    >
      <ElTableColumn
        v-for="(item, columnIndex) in renderedColumns"
        :key="`${item.kind}-${columnIndex}`"
        v-bind="resolveColumnMinWidth(item.column)"
        :align="resolveColumnAlign(item.column, readonlyMode)"
        :column-key="String(columnIndex)"
        :fixed="item.column.fixed"
        :prop="item.column.prop"
      >
        <template #header>
          <span
            class="editable-sub-table__header"
            :class="{
              'is-required':
                !readonlyMode &&
                item.kind === 'data' &&
                isColumnRequired(item.column, rows),
            }"
          >
            {{ item.column.label }}
            <ElTooltip
              v-if="item.column.tip"
              :content="item.column.tip"
              placement="top"
            >
              <CircleHelp class="editable-sub-table__tip-icon" :size="14" />
            </ElTooltip>
          </span>
        </template>

        <template #default="{ $index }">
          <span v-if="item.kind === 'index'" class="editable-sub-table__plain">
            {{ $index + 1 }}
          </span>

          <span
            v-else-if="item.kind === 'action'"
            class="editable-sub-table__actions"
          >
            <ElButton
              v-if="canCopy"
              link
              size="small"
              type="primary"
              @click="copyRow($index)"
            >
              {{ t('components.editableSubTable.copyRow') }}
            </ElButton>
            <ElButton
              v-if="canRemove"
              link
              size="small"
              type="danger"
              @click="removeRow($index)"
            >
              {{ t('components.editableSubTable.deleteRow') }}
            </ElButton>
          </span>

          <slot
            v-else-if="cellPlans[columnIndex][$index].mode === 'slot'"
            :column="item.column"
            :disabled="cellPlans[columnIndex][$index].disabled"
            :index="$index"
            :name="item.column.slot ?? item.column.prop"
            :row="rows[$index]"
            :update-value="(value: any) => setCell($index, item.column, value)"
            :value="cellPlans[columnIndex][$index].value"
          ></slot>

          <span
            v-else-if="cellPlans[columnIndex][$index].mode !== 'control'"
            class="editable-sub-table__plain"
          >
            {{ cellPlans[columnIndex][$index].text }}
          </span>

          <SchemaFormItem
            v-else
            :field="cellPlans[columnIndex][$index].field ?? UNUSED_CELL_FIELD"
            :context="cellContext"
            :detail="readonlyMode"
            :hide-label="true"
            :model-value="cellPlans[columnIndex][$index].value"
            :disabled="cellPlans[columnIndex][$index].disabled"
            :readonly="readonlyMode"
            @change="
              (value: any, records?: any[]) =>
                fillCell($index, item.column, value, records)
            "
            @update:model-value="setCell($index, item.column, $event)"
          />
        </template>
      </ElTableColumn>
    </ElTable>

    <div
      v-if="maxRows && rows.length >= maxRows && editable"
      class="editable-sub-table__limit"
    >
      {{ t('components.editableSubTable.maxRows', { count: maxRows }) }}
    </div>
  </div>
</template>

<style scoped lang="scss">
.editable-sub-table {
  width: 100%;

  &__toolbar {
    display: flex;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  &__hint {
    min-width: 0;
    font-size: 12px;
    line-height: 20px;
    color: var(--el-text-color-secondary);
  }

  &__add {
    flex: 0 0 auto;
  }

  &__header {
    display: inline-flex;
    gap: 4px;
    align-items: center;

    &.is-required::before {
      margin-right: 2px;
      color: var(--el-color-danger);
      content: '*';
    }
  }

  &__tip-icon {
    color: var(--el-text-color-placeholder);
    cursor: help;
  }

  &__plain {
    font-size: 13px;
    line-height: 24px;
    color: var(--el-text-color-primary);
  }

  &__actions {
    display: inline-flex;
    align-items: center;
    white-space: nowrap;

    /* 按钮间距只留 Element Plus 自己的 margin-left，列宽才算得准；叠一层 gap 会估小 */
    gap: 0;

    /* 列宽估短时宁可裁末尾，也别把两个按钮压成两行把行高撑开 */
    :deep(.el-button) {
      flex: 0 0 auto;
    }
  }

  &__limit {
    margin-top: 6px;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  :deep(.el-table__cell) {
    padding: 4px 0;
    vertical-align: top;
  }

  :deep(.el-table__footer .cell) {
    font-weight: 600;
  }

  /* 单元格内的表单项去掉外边距与标签占位，错误信息由 ElFormItem 自己呈现 */
  :deep(.schema-form-item) {
    --el-form-item-margin-bottom: 0;

    margin-bottom: 0;
  }

  :deep(.el-form-item__error) {
    position: static;
    padding-top: 2px;
  }

  /* 只读呈现：去行悬停，表头小字浅灰底，行高固定 44px */
  &--readonly {
    :deep(.el-table th.el-table__cell) {
      font-size: 12px;
      font-weight: 400;
      color: var(--el-text-color-secondary);
      background: var(--el-fill-color-lighter);
    }

    :deep(.el-table__cell) {
      padding: 10px 0;
      vertical-align: middle;
    }

    :deep(.el-table__body tr:hover > td.el-table__cell) {
      background: transparent;
    }
  }
}
</style>
