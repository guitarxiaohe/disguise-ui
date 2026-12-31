import {
  estimateTextWidth,
  resolveActionColumnWidth,
} from '@/components/editable-sub-table/column.util';

export type ActionSpec = {
  component?: any;
  label?: string;
  name?: string;
  type?: 'danger' | 'info' | 'primary' | 'success' | 'warning';
};

/** 可见操作超过 1 个时只画这个占位按钮，真实文案收在下拉菜单里 */
export const ACTION_MORE_LABEL = '...';
/** 操作列历史上就是 50px，收窄会让既有页面挤一下，所以按它兜底 */
export const ACTION_COLUMN_MIN_WIDTH = 50;
/** TableV2 的单元格内边距固定 0 8px，不像 ElTable 随表格尺寸联动 */
const CELL_INSET = 16;
/** 表头是 14px 粗体，比单元格里的 12px 链接按钮宽一截 */
const HEADER_FONT_SIZE = 14;

/**
 * 一行操作实际摊开出来的文案：多个操作折叠成占位按钮，单个自定义组件估不出宽度。
 * 与单元格渲染器共用同一份判断，列宽才不会和画出来的按钮对不上。
 */
export function visibleActionLabels(specs: ActionSpec[]) {
  if (specs.length > 1) return [ACTION_MORE_LABEL];
  if (specs.length === 1 && !specs[0].component) return [specs[0].label ?? ''];
  return [];
}

/**
 * 操作列宽度要同时装下表头标题和每行真正渲染的按钮。写死 50px 时英文 Actions
 * 被裁掉近三成、权限过滤到只剩一个 Delete 时按钮缺角，宿主自定义的长文案同理。
 * 整列取所有行的最大值，宽度仍是一个常量，布局不会随行数跳动。
 */
export function resolveActionColumnWidthForV2(options: {
  headerTitle: string;
  /** 宿主显式声明的列宽，优先于估算值 */
  override?: number;
  rows: ActionSpec[][];
  /** 操作列被 actionsCol 插槽整列接管，内容宽度无从推算 */
  slotControlled?: boolean;
}) {
  const { headerTitle, override, rows } = options;
  if (
    typeof override === 'number' &&
    Number.isFinite(override) &&
    override > 0
  ) {
    return Math.round(override);
  }
  if (options.slotControlled) return ACTION_COLUMN_MIN_WIDTH;

  let width = Math.max(
    ACTION_COLUMN_MIN_WIDTH,
    estimateTextWidth(headerTitle, HEADER_FONT_SIZE) + CELL_INSET,
  );
  for (const specs of rows) {
    width = Math.max(
      width,
      resolveActionColumnWidth(
        visibleActionLabels(specs),
        'small',
        ACTION_COLUMN_MIN_WIDTH,
      ),
    );
  }
  return width;
}
