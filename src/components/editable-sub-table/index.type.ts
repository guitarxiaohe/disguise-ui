import type { FormItemRule } from 'element-plus';
import type {
  FieldContext,
  FieldOption,
} from '../schema-form/schema-form.type';

/** 明细行单元格的控件类型，与 SchemaForm 的字段类型同名同义 */
export type SubTableColumnType =
  | 'async-select'
  | 'checkbox'
  | 'computed'
  | 'date'
  | 'datetime'
  | 'index'
  | 'number'
  | 'radio'
  | 'select'
  | 'slot'
  | 'switch'
  | 'text'
  | 'textarea';

export type SubTableRow = Record<string, any>;

/** 单元格回调能读到的上下文：当前值、所在行、整表行 */
export type SubTableCellContext = {
  column: SubTableColumn;
  index: number;
  row: SubTableRow;
  rows: SubTableRow[];
  value: any;
};

export type SubTableAggregate = 'avg' | 'count' | 'max' | 'min' | 'sum';

/** 一列明细字段：既是表头，也是单元格控件与校验规则的描述 */
export type SubTableColumn = {
  label: string;
  /** 行数据键；index、computed、slot 列可省略 */
  prop?: string;
  type?: SubTableColumnType;
  /** 列宽，透传 ElTableColumn */
  width?: number | string;
  /** 缺省按类型给一个可用宽度，避免控件挤成一团 */
  minWidth?: number | string;
  align?: 'center' | 'left' | 'right';
  fixed?: 'left' | 'right';
  /** 单元格下方的表头提示，渲染为标签后的问号气泡 */
  tip?: string;
  /** 新增一行时写入的初值，函数形态可读当前行号 */
  defaultValue?: ((index: number) => any) | any;
  /** 与函数形态取或后再与整表 disabled 取或 */
  disabled?: boolean | ((row: SubTableRow, index: number) => boolean);
  /** 只读呈现为文本，值仍在提交范围内 */
  readonly?: boolean | ((row: SubTableRow, index: number) => boolean);
  required?: boolean | ((row: SubTableRow, index: number) => boolean);
  placeholder?: string;
  /** 控件属性，函数形态可读当前行 */
  props?:
    ((ctx: SubTableCellContext) => Record<string, any>) | Record<string, any>;
  /** select / checkbox / radio 的静态候选 */
  options?: FieldOption[];
  /** 走运行时字典缓存，状态列一律用它而不是硬编码 */
  dictCode?: string;
  /** async-select 的实体键，需要宿主先 registerEntity */
  entityKey?: string;
  labelKey?: string;
  valueKey?: string;
  subtitleKey?: string;
  multiple?: boolean;
  /** 实体查询的附加条件 */
  params?: ((ctx: FieldContext) => Record<string, any>) | Record<string, any>;
  /** 单元格级校验规则，与 required 合并后交给内层 ElFormItem */
  rules?: FormItemRule[];
  /** computed 列的取值，也用于只读态改写展示 */
  compute?: (row: SubTableRow, index: number, rows: SubTableRow[]) => any;
  /** 展示格式化，不改写行数据 */
  format?: (value: any, row: SubTableRow, index: number) => any;
  /** 值变化后的行内联动，返回需要合并进当前行的字段 */
  onChange?: (ctx: SubTableCellContext) => SubTableRow | void;
  /**
   * 实体列选中记录后回填其它列，键是行数据字段、值是实体字段，
   * 例如选物料带出名称与规格：{ productName: 'name', spec: 'spec' }
   */
  fill?: Record<string, string>;
  /** 合计行呈现方式，未配置的列留空 */
  aggregate?: SubTableAggregate;
  /** 合计与数值展示的小数位 */
  precision?: number;
  /** type 为 slot 时的具名插槽，默认取 prop */
  slot?: string;
};

export type EditableSubTableProps = {
  columns: SubTableColumn[];
  modelValue?: SubTableRow[];
  /** 外层字段在表单里的 prop，用于拼单元格校验路径 */
  prop?: string;
  /** 透传给单元格内层字段的表单上下文，条件规则与实体查询会读它 */
  context?: FieldContext;
  disabled?: boolean;
  /** 查看态：单元格退化为文本，隐藏增删按钮 */
  readonly?: boolean;
  /** 新增一行的初值，优先级低于列自身的 defaultValue */
  defaultRow?: ((index: number) => SubTableRow) | SubTableRow;
  addable?: boolean;
  removable?: boolean;
  /** 允许复制上一行的内容另起一行 */
  copyable?: boolean;
  showIndex?: boolean;
  /** 合计行，默认只要有 aggregate 列就显示 */
  showSummary?: boolean;
  /** 达到上限后隐藏新增按钮 */
  maxRows?: number;
  /** 判断行身份，缺省按行下标；复制行时会剔除该键 */
  rowKey?: string;
  emptyText?: string;
  /** 单元格控件的尺寸，明细表默认用小尺寸提高屏效 */
  size?: 'default' | 'large' | 'small';
  /** 表体最大高度，超出后纵向滚动 */
  maxHeight?: number | string;
  /** 在表格上方显示的说明文案 */
  description?: string;
};

export type EditableSubTableExpose = {
  /** 追加一行，可传入这一行的初值 */
  addRow: (values?: SubTableRow) => void;
  getRows: () => SubTableRow[];
  removeRow: (index: number) => void;
};
