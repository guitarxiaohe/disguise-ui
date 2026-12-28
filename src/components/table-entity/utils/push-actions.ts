import type { TableEntityPushAction } from '../index.type';

/**
 * 行级开关先于渲染判断，被隐藏的操作不在下拉菜单里留下空项。
 */
export function filterPushActions(
  items: TableEntityPushAction[] | undefined,
  row: Record<string, any>,
): TableEntityPushAction[] {
  return (items ?? []).filter((item) => !item.show || item.show(row));
}
