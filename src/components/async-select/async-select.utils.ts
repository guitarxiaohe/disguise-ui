export interface AsyncSelectResolvedOption {
  value: number | string;
}

export interface LoadMissingSelectedOptionsParams<
  Row extends Record<string, any>,
  Option extends AsyncSelectResolvedOption,
> {
  activeValues: Array<number | string>;
  selectedValues: Array<number | string>;
  loadRows: (missingValues: Array<number | string>) => Promise<Row[]>;
  resolveValue: (row: Row) => number | string;
  toOption: (row: Row) => Option;
}

/** ****************************** AsyncSelect 工具方法 ********************************/

/**
 * 已选值不在候选项里时，element-plus 会把标签回退成原始值本身（字符串/数字），
 * 命中候选时才是 toOption 产出的对象。统一取回可展示文本，避免渲染成空标签。
 */
export function resolveSelectedLabel(label: unknown): string {
  if (label == null) return '';
  if (typeof label === 'object')
    return String((label as { label?: unknown }).label ?? '');
  return String(label);
}

// 从候选数据里补齐缺失的已选项，确保回显不依赖用户先展开下拉
export async function loadMissingSelectedOptions<
  Row extends Record<string, any>,
  Option extends AsyncSelectResolvedOption,
>({
  activeValues,
  selectedValues,
  loadRows,
  resolveValue,
  toOption,
}: LoadMissingSelectedOptionsParams<Row, Option>): Promise<Option[]> {
  const missingValues = activeValues.filter(
    (value) => !selectedValues.some((item) => String(item) === String(value)),
  );

  if (missingValues.length === 0) {
    return [];
  }

  const missingValueSet = new Set(missingValues.map(String));
  const rows = await loadRows(missingValues);
  const options: Option[] = [];

  for (const row of rows) {
    const value = resolveValue(row);
    if (!missingValueSet.has(String(value))) {
      continue;
    }

    const option = toOption(row);
    if (!options.find((item) => item.value === option.value)) {
      options.push(option);
    }
  }

  return options;
}
