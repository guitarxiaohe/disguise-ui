import type { ColumnsItem } from '../index.type';

/** 对象项没配 labelKey 时按顺序取第一个有值的字段；点号表示嵌套取值。 */
export const LIST_EXPAND_FALLBACK_KEYS = [
  'name',
  'title',
  'product_name',
  'description.name',
  'product.description.name',
  'product.name',
  'sku',
] as const;

function readFieldPath(record: Record<string, any>, path: string) {
  return path
    .split('.')
    .reduce<unknown>(
      (current, part) =>
        current === null || current === undefined
          ? undefined
          : (current as Record<string, any>)[part],
      record,
    );
}

function pickFallbackLabel(record: Record<string, any>) {
  for (const path of LIST_EXPAND_FALLBACK_KEYS) {
    const value = readFieldPath(record, path);
    if (value !== null && value !== undefined && value !== '')
      return String(value);
  }
  return '';
}

export function listExpandColumnKey(column: {
  dataIndex?: ColumnsItem['dataIndex'];
  dataKey?: ColumnsItem['dataKey'];
  key?: ColumnsItem['key'];
}) {
  return String(column.key ?? column.dataKey ?? column.dataIndex ?? '');
}

export function listExpandStateKey(rowId: unknown, columnKey: string) {
  return `${String(rowId)}::${columnKey}`;
}

/**
 * 行主键缺失时退回行序号，否则整页行会共用同一份折叠状态。
 * 主键重复仍会共享状态，这属于宿主的数据约束。
 */
export function rowIdentity(
  row: Record<string, any> | undefined,
  index: number,
  rowKey: string,
) {
  const raw = row?.[rowKey];
  return raw === null || raw === undefined || raw === ''
    ? `#${index}`
    : String(raw);
}

/** 把单元格的值收成可展示的文案列表。 */
export function toListExpandLabels(
  value: unknown,
  labelKey = 'name',
): string[] {
  const list = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value
          .split(/\r?\n/)
          .map((item) => item.trim())
          .filter(Boolean)
      : value == null || value === ''
        ? []
        : [value];

  return list
    .map((item) => {
      if (item == null || item === '') return '';
      if (typeof item !== 'object') return String(item);
      const record = item as Record<string, any>;
      const labeled = record[labelKey];
      if (labeled != null && labeled !== '') return String(labeled);
      return pickFallbackLabel(record);
    })
    .filter(Boolean);
}
