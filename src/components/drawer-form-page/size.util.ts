import type { SubTableColumn } from '../editable-sub-table/index.type';

import { $t } from '@/runtime/i18n';

import {
  resolveActionColumnWidth,
  resolveColumnMinWidth,
} from '../editable-sub-table/column.util';

/** 明细行表格十几列，塞进窄抽屉只能看到前两列 */
export const NARROW_DRAWER_PX = 560;
export const NARROW_DRAWER_SIZE = `${NARROW_DRAWER_PX}px`;
export const WIDE_DRAWER_SIZE = '80%';

/** 序号列定宽 56，其余列宽全部走 resolveColumnMinWidth，和表格渲染共用一份口径 */
const INDEX_COLUMN_WIDTH = 56;
/**
 * 明细表两侧被抽屉吃掉的宽度：栅格负边距 16、纵向滚动条约 15，再给宿主自己的
 * 内边距留余量。算少了表格会横向滚动，算多了只是宽几十像素。
 */
const DETAIL_TABLE_CHROME = 88;

/** 明细表的操作开关，宿主也能把 props 写成读上下文的函数，那种形态取不到值 */
type DetailTableProps = {
  copyable?: boolean;
  removable?: boolean;
  showIndex?: boolean;
  size?: string;
};

/** 只取宽窄判断用得上的字段，避免和 schema 的联合类型纠缠 */
type WideFieldLike = {
  children?: WideFieldLike[];
  columns?: SubTableColumn[];
  props?: DetailTableProps | unknown;
  type?: string;
};

/** 分组里的明细表摊平后同样是宽字段，所以连 children 一起看 */
export function hasWideField(fields: readonly WideFieldLike[] = []): boolean {
  return fields.some(
    (field) =>
      field.type === 'array' ||
      (!!field.children && hasWideField(field.children)),
  );
}

/** 列声明齐了才算得出宽度，缺列时返回 0 退回 80% 由宿主自己调 */
function measureDetailTableWidth(field: WideFieldLike): number {
  if (field.type !== 'array' || !field.columns?.length) return 0;
  const props =
    typeof field.props === 'object' && field.props !== null
      ? (field.props as DetailTableProps)
      : {};
  const total = field.columns.reduce(
    (sum, column) => {
      const declared = resolveColumnMinWidth(column);
      const px = Number(declared.width ?? declared.minWidth ?? 0);
      // 百分比这类宽度换算不出像素，整表退回 80% 别猜
      return Number.isFinite(px) ? sum + px : Number.NaN;
    },
    props.showIndex === false ? 0 : INDEX_COLUMN_WIDTH,
  );
  if (!Number.isFinite(total)) return 0;
  const labels = [
    ...(props.copyable ? [$t('components.editableSubTable.copyRow')] : []),
    ...(props.removable === false
      ? []
      : [$t('components.editableSubTable.deleteRow')]),
  ];
  const size =
    props.size === 'default' || props.size === 'large' ? props.size : 'small';
  return total + resolveActionColumnWidth(labels, size);
}

function widestDetailTable(fields: readonly WideFieldLike[] = []): number {
  return fields.reduce(
    (widest, field) =>
      Math.max(
        widest,
        measureDetailTableWidth(field),
        field.children ? widestDetailTable(field.children) : 0,
      ),
    0,
  );
}

export function resolveDrawerSize(options: {
  fields?: readonly WideFieldLike[];
  fullscreen?: boolean;
  size?: number | string;
}): number | string {
  if (options.fullscreen) return '100%';
  if (options.size) return options.size;
  const needed = widestDetailTable(options.fields);
  if (!needed) {
    return hasWideField(options.fields) ? WIDE_DRAWER_SIZE : NARROW_DRAWER_SIZE;
  }
  // 屏幕不够宽时退到满屏，剩下的交给表格自己横向滚动
  return `min(100%, ${Math.max(NARROW_DRAWER_PX, needed + DETAIL_TABLE_CHROME)}px)`;
}
