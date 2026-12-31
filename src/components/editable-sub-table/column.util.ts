import type {
  FieldContext,
  ResolvedField,
} from '../schema-form/schema-form.type';
import type {
  SubTableAggregate,
  SubTableColumn,
  SubTableRow,
} from './index.type';

/** 由组件自己呈现、不需要内层控件的列 */
const PLAIN_TYPES = new Set(['computed', 'index', 'slot']);

const CONTROL_MIN_WIDTH: Record<string, number> = {
  'async-select': 180,
  date: 150,
  datetime: 180,
  number: 120,
  select: 140,
  switch: 90,
  text: 140,
  textarea: 200,
};

export function isPlainColumn(column: SubTableColumn) {
  return PLAIN_TYPES.has(column.type ?? 'text');
}

/** 有 prop 且不是纯展示列，才参与初值、合计与校验 */
export function isDataColumn(column: SubTableColumn) {
  return !!column.prop && !isPlainColumn(column);
}

export function resolveColumnValue(
  value: boolean | ((row: SubTableRow, index: number) => boolean) | undefined,
  row: SubTableRow,
  index: number,
) {
  return typeof value === 'function' ? !!value(row, index) : !!value;
}

export function resolveColumnProp(
  props: ((ctx: any) => Record<string, any>) | Record<string, any> | undefined,
  ctx: any,
) {
  return typeof props === 'function' ? props(ctx) : (props ?? {});
}

/**
 * 明细列描述转成 SchemaForm 的字段形态，单元格直接复用 schema-form-item，
 * 字典缓存、实体下拉、日期格式和只读文本因此不用重写一遍。
 */
export function toCellField(
  column: SubTableColumn,
  ctx: {
    index: number;
    parentProp?: string;
    row: SubTableRow;
    rows: SubTableRow[];
  },
): ResolvedField {
  const type = column.type ?? 'text';
  /** 没有外层 prop 就拼不出校验路径，此时只做呈现，不出必填星号也不报红 */
  const validatable = !!ctx.parentProp && !!column.prop;
  const field = {
    label: column.label,
    prop: validatable ? `${ctx.parentProp}[${ctx.index}].${column.prop}` : '',
    placeholder: column.placeholder,
    required: validatable
      ? resolveColumnValue(column.required, ctx.row, ctx.index)
      : false,
    readonly: resolveColumnValue(column.readonly, ctx.row, ctx.index),
    rules: validatable ? column.rules : undefined,
    type,
  } as ResolvedField;

  if (column.entityKey) {
    field.type = 'async-select';
    field.optionSource = 'api';
    field.apiOptions = {
      entityKey: column.entityKey,
      labelKey: column.labelKey,
      multiple: column.multiple,
      params: column.params,
      subtitleKey: column.subtitleKey,
      valueKey: column.valueKey,
    };
  } else if (column.dictCode) {
    field.optionSource = 'dict';
    field.dictCode = column.dictCode;
  } else if (column.options) {
    field.optionSource = 'static';
    field.options = column.options;
  }

  return field;
}

/** 实体列的记录回填：只覆盖配置里声明的字段，取不到的字段保持原值 */
export function buildFillPatch(
  column: SubTableColumn,
  records?: Record<string, any>[],
): SubTableRow | undefined {
  const record = records?.[0];
  if (!column.fill || !record) return undefined;
  const patch: SubTableRow = {};
  for (const [prop, source] of Object.entries(column.fill)) {
    if (record[source] !== undefined) {
      patch[prop] = record[source];
    }
  }
  return Object.keys(patch).length > 0 ? patch : undefined;
}

/** 新增一行的初值：defaultRow 打底，列自身的 defaultValue 覆盖同名字段 */
export function createSubTableRow(
  columns: SubTableColumn[],
  index: number,
  defaultRow?: ((index: number) => SubTableRow) | SubTableRow,
): SubTableRow {
  const base =
    typeof defaultRow === 'function' ? defaultRow(index) : defaultRow;
  const row: SubTableRow = { ...(base ?? {}) };
  for (const column of columns) {
    if (!column.prop || column.defaultValue === undefined) continue;
    row[column.prop] =
      typeof column.defaultValue === 'function'
        ? column.defaultValue(index)
        : column.defaultValue;
  }
  return row;
}

export function aggregateNumbers(
  mode: SubTableAggregate,
  values: number[],
): null | number {
  if (mode === 'count' || values.length === 0) {
    return mode === 'count' ? values.length : null;
  }
  const total = values.reduce((sum, value) => sum + value, 0);
  if (mode === 'sum') return total;
  if (mode === 'avg') return total / values.length;
  return mode === 'max' ? Math.max(...values) : Math.min(...values);
}

/** 合计行的一格；未参与合计的列返回空串，由组件填合计标题 */
export function aggregateCell(
  column: SubTableColumn,
  rows: SubTableRow[],
): string {
  if (!column.aggregate || !column.prop) return '';
  if (column.aggregate === 'count') return String(rows.length);

  // 空单元格不参与平均，否则留白会被当成 0 把均值拉低
  const values = rows
    .map((row) => row[column.prop as string])
    .filter((raw) => raw !== null && raw !== undefined && raw !== '')
    .map((raw) => Number(raw))
    .filter((value) => Number.isFinite(value));
  const result = aggregateNumbers(column.aggregate, values);
  if (result === null) return '';
  return Number.isInteger(result) && column.precision === undefined
    ? String(result)
    : result.toFixed(column.precision ?? 2);
}

/**
 * 列宽解析。序号列与冻结列按声明宽度定死，其余列把声明宽度当下限，
 * 剩余空间交给 ElTable 摊给数据列——每列都定死时表格右侧会空出一条填充列，
 * 合计行也跟着断在那儿，看起来就像少了一列。
 */
export function resolveColumnMinWidth(column: SubTableColumn) {
  const declared = column.width ?? column.minWidth;
  if (column.type === 'index' || column.fixed) {
    return { width: declared ?? (column.type === 'index' ? 56 : undefined) };
  }
  const preset = CONTROL_MIN_WIDTH[column.type ?? 'text'];
  const extra = column.aggregate ? 20 : 0;
  return { minWidth: declared ?? (preset ? preset + extra : 140) };
}

/** 按钮字号与 is-link 左右内边距，均按 Element Plus 的实际样式取 */
const ACTION_FONT_SIZE = 12;
const ACTION_BUTTON_INSET = 4;
/** 相邻按钮的 margin-left：操作列里两个链接按钮之间就是这段间距 */
const ACTION_BUTTON_GAP = 12;
/** 单元格 .cell 的左右内边距随表格尺寸变化（small 8、default 12、large 16） */
const ACTION_CELL_INSET: Record<string, number> = {
  default: 24,
  large: 32,
  small: 16,
};
const ACTION_MIN_WIDTH = 72;

/** 中日韩与全角标点实测比 1em 宽一点（12px 下四个字 51px），其余按 0.62em 估 */
const WIDE_CHAR =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60\uffe0-\uffe6]/;

export function estimateTextWidth(text: string, fontSize = ACTION_FONT_SIZE) {
  let width = 0;
  for (const char of text) {
    width += WIDE_CHAR.test(char) ? fontSize * 1.1 : fontSize * 0.62;
  }
  return Math.ceil(width);
}

/**
 * 操作列宽度按按钮文案算：写死 128px 时中文「删除该行」末位会被裁掉，
 * 英文 Copy this row / Delete this row 更是不够一半。ElTable 只吃数值宽度，
 * 所以按文案估，内边距与间距照 Element Plus 的实际样式取，宁宽勿窄。
 */
export function resolveActionColumnWidth(
  labels: string[],
  size: 'default' | 'large' | 'small' = 'small',
  min = ACTION_MIN_WIDTH,
) {
  if (!labels.length) return 0;
  const buttons = labels.reduce(
    (total, label) => total + estimateTextWidth(label) + ACTION_BUTTON_INSET,
    0,
  );
  const inset = ACTION_CELL_INSET[size] ?? ACTION_CELL_INSET.default;
  return Math.max(
    min,
    buttons + ACTION_BUTTON_GAP * (labels.length - 1) + inset,
  );
}

/** 表头的必填星号按整表判断，行级条件必填无法在表头体现 */
export function isColumnRequired(column: SubTableColumn, rows: SubTableRow[]) {
  if (typeof column.required !== 'function') return !!column.required;
  const required = column.required;
  return rows.some((row, index) => required(row, index));
}

/**
 * 只读态把数值列右对齐：金额、数量按位对齐才能一眼比大小。
 * 编辑态仍是左对齐，输入框里的数字靠右会让人误以为占位符空着。
 */
export function resolveColumnAlign(
  column: SubTableColumn,
  readonly: boolean,
): 'center' | 'left' | 'right' {
  if (column.align) return column.align;
  if (readonly && (column.type === 'number' || !!column.aggregate)) {
    return 'right';
  }
  return 'left';
}

/** 实体查询条件需要表单上下文，这里把行号信息一并留在闭包里 */
export function buildCellContext(
  context: FieldContext | undefined,
  row: SubTableRow,
  rows: SubTableRow[],
  index: number,
  column: SubTableColumn,
  value: any,
) {
  return {
    ...(context ?? { mode: 'create' as const, values: {} }),
    column,
    index,
    row,
    rows,
    value,
  };
}
