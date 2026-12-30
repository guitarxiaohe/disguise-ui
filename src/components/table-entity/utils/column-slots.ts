import type { Slots } from 'vue';

import type { ColumnsItem } from '../index.type';

import { defineAsyncComponent, h } from 'vue';

import DictTag from '@/components/dict-tag/index.vue';
import { useImageUrl } from '@/composables/use-image-url';

import { PriceCell } from '../cells';
import ListExpandCell from '../cells/list-expand-cell.vue';
const FileCell = defineAsyncComponent(() => import('../cells/file-cell.vue'));

const PictureCell = defineAsyncComponent(
  () => import('../cells/picture-cell.vue'),
);

const UserCell = defineAsyncComponent(() => import('../cells/avatar-cell.vue'));
import {
  colSlotName,
  formatColumnValue,
  readDateCellValue,
} from './column-utils';
import {
  listExpandColumnKey,
  listExpandStateKey,
  rowIdentity,
  toListExpandLabels,
} from './list-expand';

export type ColumnSlotListExpand = {
  expandedKeys: Set<string>;
  onToggle: (key: string) => void;
  rowKey: string;
  /** 当前生效的行高，用于让缩略图按行高缩放而不是反过来撑高行 */
  getRowHeight?: () => number;
};

const { resolveImageUrl } = useImageUrl();

/** 将图片列的值统一转换为可访问的 URL 数组。 */
function toPictureUrls(value: unknown): string[] {
  if (value == null || value === '') return [];
  const list = Array.isArray(value)
    ? value
    : typeof value === 'string'
      ? value.split(',')
      : [value];

  return list
    .map((item) =>
      item && typeof item === 'object'
        ? ((item as Record<string, any>).fileUrl ??
          (item as Record<string, any>).url)
        : item,
    )
    .map((item) => resolveImageUrl(item))
    .filter(Boolean);
}

/**
 * 未显式指定尺寸时，让缩略图按行高缩放：单元格上下各留 8px，
 * 否则默认 80px 的图会把行撑高、或在行高较小时被裁掉。
 */
function resolvePictureSize(
  cellProps: Record<string, any>,
  rowHeight?: number,
): Record<string, any> {
  const imageListProps = cellProps.imageListProps ?? {};
  const explicit = imageListProps.size ?? cellProps.size;
  if (explicit != null || !rowHeight) return imageListProps;
  return { ...imageListProps, size: Math.max(20, rowHeight - 16) };
}

const isFiles = (value: any) => {
  if (Array.isArray(value)) {
    return value.map((t) => ({
      fileUrl: t,
    }));
  } else {
    return {
      fileUrl: value,
    };
  }
};

/** 解析内置单元格透传属性，cellProps / props 支持函数形式按当前行返回。 */
function resolveCellProps(
  column: ColumnsItem,
  row: Record<string, any>,
  value: unknown,
  rowIndex: number,
): Record<string, any> {
  const rawCellProps = column.cellProps ?? column.props ?? {};
  return typeof rawCellProps === 'function'
    ? (rawCellProps({ row, value, rowIndex, column }) ?? {})
    : rawCellProps;
}

/** 按列 type 渲染内置单元格组件，未命中时返回 undefined。 */
function renderBuiltinCell(
  column: ColumnsItem,
  rowData: Record<string, any>,
  value: unknown,
  rowIndex: number,
  listExpand?: ColumnSlotListExpand,
) {
  const maxPreviewCount = column.maxPreviewCount ?? 3;
  const cellProps = resolveCellProps(column, rowData, value, rowIndex);
  switch (column.type) {
    case 'avatar': {
      return h(UserCell, {
        row: rowData,
        value,
        field: String(column.dataKey ?? column.dataIndex ?? column.key ?? ''),
        cellProps,
      });
    }
    case 'file': {
      return h(FileCell, {
        ...cellProps,
        attachments: isFiles(value) as any,
        maxPreviewCount,
      });
    }
    case 'picture': {
      return h(PictureCell, {
        ...cellProps,
        urls: toPictureUrls(value),
        maxPreviewCount,
        imageListProps: resolvePictureSize(
          cellProps,
          listExpand?.getRowHeight?.(),
        ),
      });
    }
    case 'price': {
      return h(PriceCell, {
        ...cellProps,
        price: String(value || '0'),
        oldPrice: rowData[cellProps?.oldPrice] ?? null,
        style: cellProps?.style,
        oldPriceStyle: cellProps?.oldPriceStyle,
      });
    }
    case 'listExpand': {
      const stateKey = listExpandStateKey(
        rowIdentity(rowData, rowIndex, listExpand?.rowKey ?? 'id'),
        listExpandColumnKey(column),
      );
      return h(ListExpandCell, {
        items: toListExpandLabels(value, cellProps.labelKey),
        max: cellProps.max,
        unit: cellProps.unit,
        expanded: listExpand?.expandedKeys.has(stateKey) ?? false,
        onToggle: () => listExpand?.onToggle(stateKey),
        html: cellProps.html ?? false,
      });
    }
    default: {
      return undefined;
    }
  }
}

/** ****************************** 列 cell 与插槽合并 ********************************/

/** 将列元数据中的垂直对齐方式转换为 cell 根节点的 flex 对齐方式。 */
function getVerticalAlignStyle(column: ColumnsItem) {
  const alignSelf = {
    bottom: 'flex-end',
    center: 'center',
    top: 'flex-start',
  } as const;
  const verticalAlign = column.verticalAlign;

  return verticalAlign
    ? {
        alignSelf: alignSelf[verticalAlign],
        width: '100%',
      }
    : undefined;
}

// 为每列包一层 cellRenderer：插槽优先，否则展示纯文本
export function applyColumnSlots(
  cols: ColumnsItem[],
  slots: Slots,
  listExpand?: ColumnSlotListExpand,
): ColumnsItem[] {
  return cols.map((col) => {
    if (col.key === '__sel__' || col.key === '__fill__') return col;

    // 自定义 cellRenderer 也包一层，确保 verticalAlign 对插槽和自定义内容生效。
    if (col.cellRenderer) {
      const originalCellRenderer = col.cellRenderer;
      const verticalAlignStyle = getVerticalAlignStyle(col);
      if (!verticalAlignStyle) return col;

      return {
        ...col,
        cellRenderer: (ctx: Parameters<typeof originalCellRenderer>[0]) =>
          h(
            'div',
            {
              class: 'table-entity__cell',
              style: verticalAlignStyle,
            },
            originalCellRenderer(ctx),
          ),
      };
    }

    const dk = col.dataKey;
    if (dk == null || dk === '') return col;

    const name = colSlotName(String(dk));

    return {
      ...col,
      cellRenderer: (ctx: {
        rowData: Record<string, any>;
        rowIndex: number;
        cellData: unknown;
        column: ColumnsItem;
      }) => {
        const { rowData, rowIndex, cellData } = ctx;
        const currentColumn = ctx.column ?? col;
        const currentAlign = currentColumn.align ?? col.align ?? 'left';
        const verticalAlignStyle = getVerticalAlignStyle(currentColumn);
        const valueType = currentColumn.valueType ?? col.valueType;
        const value =
          valueType === 'date' || valueType === 'datetime'
            ? readDateCellValue(rowData, String(dk), cellData)
            : cellData === undefined
              ? rowData?.[dk as string]
              : cellData;
        const text = formatColumnValue(value, valueType);
        const slotTitle =
          value !== null && typeof value === 'object' ? undefined : text;

        const slotFn = slots[name];
        if (slotFn) {
          return h(
            'div',
            {
              class: 'table-entity__col-slot',
              title: slotTitle,
              style: {
                textAlign: currentAlign,
                ...verticalAlignStyle,
              },
            },
            slotFn({
              row: rowData,
              value,
              cellData: value,
              column: currentColumn,
              rowIndex,
            }),
          );
        }
        const builtinCell = renderBuiltinCell(
          currentColumn,
          rowData,
          value,
          rowIndex,
          listExpand,
        );
        if (builtinCell) {
          const isPicture =
            currentColumn.type === 'picture' || col.type === 'picture';
          const isListExpand =
            currentColumn.type === 'listExpand' || col.type === 'listExpand';
          return h(
            'div',
            {
              class: isListExpand
                ? 'table-entity__list-expand'
                : 'table-entity__col-slot',
              style: {
                textAlign: currentAlign,
                ...(isPicture
                  ? {
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent:
                        currentAlign === 'center'
                          ? 'center'
                          : currentAlign === 'right'
                            ? 'flex-end'
                            : 'flex-start',
                    }
                  : {}),
                ...verticalAlignStyle,
              },
            },
            builtinCell,
          );
        }
        if (value === undefined || value === null || value === '') {
          return h(
            'span',
            {
              class: 'table-entity__col-text',
              title: text,
              style: {
                textAlign: currentAlign,
                ...verticalAlignStyle,
              },
            },
            text,
          );
        }
        if (currentColumn.type === 'dict') {
          const dictCode =
            currentColumn.dictCode ?? currentColumn.dictType ?? '';
          return h(
            'div',
            {
              class: 'table-entity__col-slot',
              title: text,
              style: {
                textAlign: currentAlign,
                ...verticalAlignStyle,
              },
            },
            h(DictTag, {
              code: dictCode,
              value,
            }),
          );
        }
        return h(
          'span',
          {
            class: 'table-entity__col-text',
            title: text,
            style: {
              textAlign: currentAlign,
              ...verticalAlignStyle,
            },
          },
          text,
        );
      },
    };
  });
}
