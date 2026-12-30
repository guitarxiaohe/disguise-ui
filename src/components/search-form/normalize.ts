import type { SearchFormValues } from './index.type';

/** 日期区间归一后的固定后缀：按下标对齐，`${prop}Start` 收早的一端、`${prop}End` 收晚的一端 */
const RANGE_SUFFIXES = ['Start', 'End'] as const;

/** 只认日期形态的值，避免把两个数字 id 的多选当成区间 */
const DATE_LIKE = /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/;

function isBlank(value: unknown) {
  return value === '' || value === null || value === undefined;
}

function isDateLike(value: unknown) {
  if (value instanceof Date) return true;
  return typeof value === 'string' && DATE_LIKE.test(value.trim());
}

/** 区间控件的两端值：两端都必须是日期或空值，且至少一端有值 */
function isDateRange(value: unknown): value is [unknown, unknown] {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const [start, end] = value;
  if (!isDateLike(start) && !isDateLike(end)) return false;
  return (
    (isDateLike(start) || isBlank(start)) && (isDateLike(end) || isBlank(end))
  );
}

/**
 * 查询条件归一化：字符串两端去空白、剔除空值、日期区间拆成固定字段名。
 * SearchForm 内置查询与 CrudPage 的 `search` 插槽共用这一份规则，保证两条路径
 * 交给接口的 payload 一致。
 */
export function normalizeSearchQuery(
  values?: null | SearchFormValues | undefined,
): SearchFormValues {
  const normalized: SearchFormValues = {};

  for (const [key, raw] of Object.entries(values ?? {})) {
    const value = typeof raw === 'string' ? raw.trim() : raw;
    if (isBlank(value)) continue;

    if (Array.isArray(value)) {
      if (isDateRange(value)) {
        RANGE_SUFFIXES.forEach((suffix, index) => {
          const edge =
            typeof value[index] === 'string'
              ? (value[index] as string).trim()
              : value[index];
          if (!isBlank(edge)) normalized[`${key}${suffix}`] = edge;
        });
        continue;
      }

      const items = value
        .map((item) => (typeof item === 'string' ? item.trim() : item))
        .filter((item) => !isBlank(item));
      if (items.length > 0) normalized[key] = items;
      continue;
    }

    normalized[key] = value;
  }

  return normalized;
}
