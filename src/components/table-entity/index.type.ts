import type { ImportDialogProps } from '@/components/import-dialog/index.type';
import type { Column } from 'element-plus';

import type { Component, VNode } from 'vue';

/** ****************************** 列扩展配置 ********************************/

/**
 * TableEntity accepts the same column options as ElTableV2, but width is
 * optional because the component calculates a fallback width automatically.
 * dataIndex is kept as a compatibility alias for regular ElTable columns.
 */
export type ColumnsItem = {
  width?: number;
  dataKey?: string;
  dataIndex?: string;
  headerAlign?: 'center' | 'left' | 'right';
  /** 单元格内容垂直对齐方式 */
  verticalAlign?: 'bottom' | 'center' | 'top';
  /**
   * 单元格内置渲染类型
   * - dict：按字典编码展示标签
   * - picture：图片缩略图，值为 URL 字符串（可逗号分隔）、URL 数组或 `{ fileUrl }` 数组
   * - file：附件图标，值为 AttachmentData 或其数组
   * - avatar：用户头像信息，注入 userLookupFields 的列按当前值查用户，其余读取行内用户字段
   * - listExpand：折叠展示字符串或对象列表，参数通过 cellProps 配置
   */
  type?: TableEntityCellType;
  /** 字典编码，type 为 dict 时使用 */
  dictCode?: string;
  /** 同 dictCode，兼容 dict-tag 的旧命名 */
  dictType?: string;
  /** 最多展示的缩略图 / 文件图标数量，type 为 picture 或 file 时使用，默认 3 */
  maxPreviewCount?: number;
  /** 内置单元格组件透传属性，picture 会继续透传给 ImagesView；也可传函数按当前行返回 */
  cellProps?: TableEntityCellProps;
  /** 兼容使用 props 作为内置单元格透传配置 */
  props?: TableEntityCellProps;
  /** 是否允许点击表头进行服务端排序 */
  sortable?: boolean;
  /** 初始排序方向 */
  sortOrder?: TableEntitySortOrder;
  /** 按日期展示单元格。date 为 YYYY-MM-DD，datetime 含时分秒 */
  valueType?: 'date' | 'datetime';
} & Omit<Column, 'dataKey' | 'type' | 'width'>;
export type TableEntityCellType =
  'avatar' | 'dict' | 'file' | 'listExpand' | 'picture' | 'price';

/** cellProps 函数形式的入参 */
export type TableEntityCellPropsContext = {
  /** 当前行完整数据 */
  row: Record<string, any>;
  /** 当前单元格取值 */
  value: unknown;
  /** 当前行索引 */
  rowIndex: number;
  /** 当前列配置 */
  column: ColumnsItem;
};
/** 内置单元格透传属性：对象，或按当前行数据返回对象的函数 */
export type TableEntityCellProps =
  | ((ctx: TableEntityCellPropsContext) => Record<string, any>)
  | Record<string, any>;

export type TableEntityRowKey = number | string | symbol;
export type TableEntitySortOrder = 'asc' | 'desc';
export type TableEntityChangePayload = {
  [key: string]: any;
  sortField?: string;
  sortOrder?: TableEntitySortOrder;
};
export type TableEntityQueryParams = Record<string, any>;
export type TableEntityRecord = Record<string, any>;

export type TableEntityDataResult<
  TRecord extends TableEntityRecord = TableEntityRecord,
> = {
  rows: TRecord[];
  total: number;
};
export type TableEntityDataFetcher<
  TRecord extends TableEntityRecord = TableEntityRecord,
> = (params: {
  [key: string]: any;
  query?: TableEntityQueryParams;
  sortField?: string;
  sortOrder?: TableEntitySortOrder;
}) => Promise<TableEntityDataResult<TRecord>>;

/** ****************************** 列宽拖拽 ********************************/

export type ColumnResizeState = {
  /** 正在拖拽的列 key */
  activeKey: null | string;
  /** 拖拽起始 X 坐标 */
  startX: number;
  /** 拖拽起始列宽 */
  startWidth: number;
};

/** ****************************** 列插槽作用域 ********************************/

// 插槽名：`{dataKey}Col`，与列 dataKey 对应
export type TableEntityColSlotProps = {
  row: Record<string, any>;
  value: unknown;
  cellData: unknown;
  column: ColumnsItem;
  rowIndex: number;
};

/** ****************************** 操作列 ********************************/

/** 内置操作列支持的按钮 */
export type TableEntityActionName = 'copy' | 'delete' | 'edit' | 'view';

/** 操作列按钮配置 */
export type TableEntityActionConfig = {
  name: TableEntityActionName;
  label: string;
  type?: 'danger' | 'info' | 'primary' | 'success' | 'warning';
};

/** 自定义追加的操作按钮 */
export type TableEntityPushAction = {
  /** 唯一标识，无 component 时用于 emit 回传 */
  name?: string;
  /** 按钮文字，无 component 时生效 */
  label?: string;
  /** 按钮颜色类型，无 component 时生效，默认 'primary' */
  type?: 'danger' | 'info' | 'primary' | 'success' | 'warning';
  /** 按行决定是否出现，返回 false 时该按钮不占位；不传视为始终显示 */
  show?: (row: Record<string, any>) => boolean;
  /**
   * 自定义渲染，传入后忽略 name/label/type。
   * - 传入 Vue 组件：接收 `{ row }` props，组件自行处理事件
   * - 传入函数：签名为 `(ctx: { row }) => VNode`
   */
  component?: ((ctx: { row: Record<string, any> }) => VNode) | Component;
};

/** 操作列点击事件载荷 */
export type TableEntityActionPayload = {
  action: string;
  row: Record<string, any>;
};

/** ****************************** 组件 Props ********************************/

/** 导入弹窗（ImportDialog）配置：import-dialog 需要传入什么，就在这里传什么（弹窗显隐由表格内部控制，故不含 modelValue） */
export type TableEntityImportDialogConfig = Omit<
  ImportDialogProps,
  'modelValue'
>;

export type TableEntityProps<
  TRecord extends TableEntityRecord = TableEntityRecord,
> = {
  columns?: ColumnsItem[];
  data?: TRecord[] | TableEntityDataFetcher<TRecord>;
  height?: number | `${number}%`;
  rowHeight?: number;
  /** 覆盖全局持久化配置的唯一标识；不传则使用注入配置，空字符串关闭当前表持久化 */
  storageKey?: string;
  /** 虚拟列表在可视区外预渲染的行数，值越小滚动渲染压力越低 */
  cache?: number;
  width?: number;
  selectable?: boolean;
  multiple?: boolean;
  rowKey?: string;
  selectedKeys?: any[];
  tree?: boolean;
  treeChildrenKey?: string;
  expandColumnKey?: string;
  expandedRowKeys?: TableEntityRowKey[];
  defaultExpandedRowKeys?: TableEntityRowKey[];
  indentSize?: number;
  iconSize?: number;
  total?: number;
  per_page?: number;
  current_page?: number;
  query?: TableEntityQueryParams;
  showPagination?: boolean;
  /** 是否显示内置操作列 */
  showActions?: boolean;
  /** @deprecated 操作超过一个时会统一收进更多菜单，仅为兼容保留 */
  maxVisibleActions?: number;
  /** 覆盖操作列宽度；缺省时按表头标题与按钮文案推导 */
  actionColumnWidth?: number;
  /** 操作列标题，默认 '操作' */
  actionColumnTitle?: string;
  /** 要显示的操作按钮，默认 ['view', 'edit', 'copy', 'delete'] */
  actions?: TableEntityActionName[];
  /** 自定义操作按钮，追加到内置按钮之后 */
  pushActions?: TableEntityPushAction[];
  /** 是否允许拖拽行排序，默认 false。树形表格仅允许同级节点互换顺序 */
  rowDraggable?: boolean;
  /**
   * 拖拽把手选择器，限定在行内部。
   * 不传时表格会插入一列拖拽把手。
   */
  rowDragHandle?: string;
  /** 返回 true 的行不可拖动，也不能作为放置目标 */
  rowDragDisabled?: (row: TRecord) => boolean;
  /** 是否允许拖拽调整列宽，默认 false */
  resizable?: boolean;
  /** 列宽最小值，默认 50 */
  minColumnWidth?: number;
  /** 是否显示列设置面板（排序/显隐），默认 false */
  showColumnSettings?: boolean;
  permissionCode?: string;
  /** 导入弹窗配置：传入后点击“导入”按钮打开 ImportDialog 弹窗 */
  importDialog?: TableEntityImportDialogConfig;
};

/** @deprecated 请使用 TableEntityProps。 */
export type TableEntlty = TableEntityProps;

export type TableEntityRowSortPayload<
  TRecord extends TableEntityRecord = TableEntityRecord,
> = {
  /** 当前拖动层级内的新位置；树形表格为同级数组中的位置 */
  newIndex: number;
  /** 当前拖动层级内的原位置；树形表格为同级数组中的位置 */
  oldIndex: number;
  /** 树形表格重排后的完整树；非树形表格为当前数据行 */
  rows: TRecord[];
  /** 树形表格被排序节点的父节点 key；根节点排序时为 null */
  parentRowKey?: TableEntityRowKey | null;
};

export type TableEntityExpose<
  TRecord extends TableEntityRecord = TableEntityRecord,
> = {
  clearSelection: () => void;
  getSelectedRows: () => TRecord[];
  getSelectedCount: () => number;
  setSelectedKeys: (keys: any[]) => void;
  openImport: () => boolean;
  reload: (page?: number) => Promise<void>;
};
