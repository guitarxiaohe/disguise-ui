/** 明细行表格十几列，塞进窄抽屉只能看到前两列 */
export const NARROW_DRAWER_SIZE = '560px';
export const WIDE_DRAWER_SIZE = '80%';

/** 只取宽窄判断用得上的两个字段，避免和 schema 的联合类型纠缠 */
type WideFieldLike = { children?: WideFieldLike[]; type?: string };

/** 分组里的明细表摊平后同样是宽字段，所以连 children 一起看 */
export function hasWideField(fields: readonly WideFieldLike[] = []): boolean {
  return fields.some(
    (field) =>
      field.type === 'array' ||
      (!!field.children && hasWideField(field.children)),
  );
}

export function resolveDrawerSize(options: {
  fields?: readonly WideFieldLike[];
  fullscreen?: boolean;
  size?: number | string;
}): number | string {
  if (options.fullscreen) return '100%';
  if (options.size) return options.size;
  return hasWideField(options.fields) ? WIDE_DRAWER_SIZE : NARROW_DRAWER_SIZE;
}
