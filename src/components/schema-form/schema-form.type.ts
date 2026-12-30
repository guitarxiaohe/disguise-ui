import type { CascaderComponentProps, FormItemRule } from 'element-plus';
import type {
  EditableSubTableProps,
  SubTableColumn,
  SubTableRow,
} from '../editable-sub-table/index.type';
import type { RichTextEditorProps } from '../rich-text-editor/index.type';

import type {
  SchemaFormComponent,
  SchemaFormComponentConfig,
} from './schema-form-registry';

/** ****************************** 基础 ********************************/

export type SchemaFormMode = 'create' | 'edit' | 'view';

export type FieldOption = { flag?: string; label: string; value: any };

export type SchemaFormProps = {
  /** 整体栅格列数，字段可用 span 单独覆盖 */
  columns?: number;
  disabled?: boolean;
  /** 为 true 时输入框只显示下边框；不传则使用全边框 */
  underline?: boolean;
  /** 标签文字在 label 宽度内的对齐 */
  labelAlign?: 'center' | 'left' | 'right';
  /** 表单项之间的纵向间距 */
  itemGap?: number | string;
  /** 分组相对其他表单项额外增加的上下间距 */
  groupGap?: number | string;
  /** 标签与控件之间的间距 */
  labelGap?: number | string;
  /** 标签相对控件的位置 */
  labelPosition?: 'left' | 'right' | 'top';
  labelWidth?: number | string;
  loading?: boolean;
  mode?: SchemaFormMode;
  schema?: SchemaFormItem[];
  /** 为 true 时忽略 hideOnCreate/hideOnEdit，只认 hidden；查询区复用表单引擎时开启 */
  ignoreModeVisibility?: boolean;
};

/** 布尔属性的函数形态可以拿到当前模式与全量表单值，用于字段联动 */
export type FieldContext = {
  mode: SchemaFormMode;
  values: Record<string, any>;
};

export type FieldCondition = ((ctx: FieldContext) => boolean) | boolean;
export type FieldOptionsResolver = (ctx: FieldContext) => FieldOption[];
export type FieldPropsContext = FieldContext & {
  updateValue: (value: any) => void;
};
export type FieldPropsResolver<
  TProps extends Record<string, any> = Record<string, any>,
> = (ctx: FieldPropsContext) => TProps;

export type TranslateLanguage = { code: string; label: string };
export type TranslateCommand = 'polish' | 'translate';
export type TranslateLanguageValues = Record<string, unknown>;
export type TranslateHandlerContext = {
  /**
   * 精翻 普翻
   */
  command: TranslateCommand;
  fieldProp: string;
  fieldValue: TranslateLanguageValues;
  sourceLanguage: string;
  sourceValue: unknown;
  targetLanguage: string;
  targetLanguages: string[];
  /** 当前字段的翻译前值；回调返回的对象会与此值合并 */
  before: TranslateLanguageValues;
} & FieldContext;
export const DEFAULT_TRANSLATE_LANGUAGES: TranslateLanguage[] = [
  { code: 'en', label: 'English' },
  { code: 'zh_cn', label: '简体中文' },
  { code: 'ar', label: 'Arabic' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Espanol' },
  { code: 'tr', label: 'Turkish' },
  { code: 'ru', label: 'Русский' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'ko', label: '한국어' },
  { code: 'ja', label: 'Japanese' },
  { code: 'it', label: 'Italiano' },
  { code: 'fr', label: 'French' },
];
export type TranslateConfig = {
  /** 覆盖 setupDisguise.translateLanguages；未传或为空时使用全局语言列表 */
  language?: TranslateLanguage[];
  /** 多语言输入布局；rich-text、text、textarea 默认都使用 tabs */
  layout?: 'grid' | 'tabs';
  /** 未配置时使用显式提示的模拟翻译（复制源文到目标语言） */
  translate?: (
    ctx: TranslateHandlerContext,
  ) =>
    | Partial<TranslateLanguageValues>
    | Promise<Partial<TranslateLanguageValues> | undefined>
    | undefined;
};

/**
 * 表单侧支持的字段类型。`listExpand` 是表格列类型（折叠展示列表），
 * 表单侧没有专用控件，命中 `schema-form-item` 的兜底分支按只读文本渲染。
 */
export type FieldType =
  | 'array'
  | 'async-select'
  | 'cascader'
  | 'checkbox'
  | 'component'
  | 'date'
  | 'datetime'
  | 'file'
  | 'listExpand'
  | 'number'
  | 'picture'
  | 'radio'
  | 'rich-text'
  | 'select'
  | 'slot'
  | 'switch'
  | 'text'
  | 'textarea'
  | 'upload';

/**
 * 透传给底层控件的属性集合。控件种类多且各自不同，这里保持宽松；
 * 已有明确类型的字段用 `SchemaCascaderProps`、`SchemaRichTextEditorProps` 约束。
 */
export type SchemaFieldProps = Record<string, any>;

/** ****************************** 字段 ********************************/

type BaseField<TProps extends SchemaFieldProps = SchemaFieldProps> = {
  /** 覆盖内置控件，或配合 type: 'component' 使用注册的自定义组件 */
  component?: SchemaFormComponent | SchemaFormComponentConfig | string;
  /** 只读态是否附带复制按钮，默认跟随 readonly */
  copyable?: boolean;
  defaultValue?: any;
  disabled?: FieldCondition;
  /** 新建时隐藏，等价于 hidden: ({ mode }) => mode === 'create' */
  hideOnCreate?: boolean;
  hideOnEdit?: boolean;
  hidden?: FieldCondition;
  /** 顶层字段必填；分组子项可不写，只用于占位符和校验文案 */
  label?: string;
  /** 在 ElRow 中强制另起一行，仍可使用 span 控制宽度 */
  newRow?: boolean;
  placeholder?: string;
  /** 透传给底层控件的额外属性 */
  props?: FieldPropsResolver<TProps> | TProps;
  prop: string;
  /** 渲染为纯文本而非输入控件 */
  readonly?: boolean;
  /** 自动生成必填规则，与 rules 合并；多语言字段逐语言校验 */
  required?: FieldCondition;
  /** validator 的第四个参数为当前 SchemaForm 的全量表单值；多语言字段的 value 为当前语言的值 */
  rules?: FormItemRule[];
  /** 24 栅格占位，默认按表单的 columns 均分 */
  span?: number;
  /** 控件下方的灰色提示 */
  tip?: string;
  /** 为 text、textarea、rich-text 字段启用多语言编辑 */
  translateConfig?: TranslateConfig;
};

/** SchemaForm 为富文本工具补充的表单上下文。 */
export type SchemaRichTextToolContext = {
  /** 当前字段元数据。 */
  field: ResolvedField;
  /** 当前整张表单的最新值。 */
  formData: Record<string, any>;
  /** 弹窗或异步操作完成后获取最新表单值。 */
  getFormData: () => Record<string, any>;
  /** 多语言富文本当前正在编辑的语言代码。 */
  language?: string;
  mode: SchemaFormMode;
};

/** type: 'rich-text' 字段 props 的完整类型。 */
export type SchemaRichTextEditorProps = Omit<
  RichTextEditorProps<SchemaRichTextToolContext>,
  'modelValue' | 'toolContext'
>;

/** type: 'cascader' 字段 props 的完整类型。 */
export type SchemaCascaderProps = Omit<CascaderComponentProps, 'modelValue'>;

/**
 * type: 'array' 字段透传给明细行表格的呈现配置。列定义、行初值与行数约束属于
 * 表单语义，直接放在字段顶层，所以这里排除掉。
 */
export type SchemaSubTableProps = Omit<
  EditableSubTableProps,
  | 'columns'
  | 'context'
  | 'defaultRow'
  | 'maxRows'
  | 'minRows'
  | 'modelValue'
  | 'prop'
>;

export type ApiFieldOptions = {
  entityKey: string;
  labelKey?: string;
  multiple?: boolean;
  /** 附加查询条件；函数形态可读取当前模式与实时表单值 */
  params?: ((ctx: FieldContext) => Record<string, any>) | Record<string, any>;
  subtitleKey?: string;
  valueKey?: string;
};

/** type: 'array' 字段：一列明细行，值就是行数组 */
export type SchemaFormArrayField = BaseField<SchemaSubTableProps> & {
  /** 明细列定义，数组顺序即列顺序 */
  columns: SubTableColumn[];
  defaultRow?: ((index: number) => SubTableRow) | SubTableRow;
  /** 达到上限后不再允许新增 */
  maxRows?: number;
  /** 少于该行数时校验不通过，与 required 独立 */
  minRows?: number;
  type: 'array';
};

export type SchemaFormField = (
  | (BaseField &
      (
        | {
            apiOptions: ApiFieldOptions;
            optionSource?: 'api';
            type: 'async-select';
          }
        | {
            component: SchemaFormComponent | SchemaFormComponentConfig | string;
            type: 'component';
          }
        | {
            dictCode: string;
            optionSource: 'dict';
            type: 'async-select';
          }
        | {
            dictCode: string;
            optionSource: 'dict';
            type: 'checkbox' | 'radio' | 'select';
          }
        | {
            options: FieldOption[] | FieldOptionsResolver;
            optionSource?: 'static';
            type: 'checkbox' | 'radio' | 'select';
          }
        | {
            type:
              | 'date'
              | 'datetime'
              | 'file'
              | 'listExpand'
              | 'number'
              | 'picture'
              | 'slot'
              | 'switch'
              | 'text'
              | 'textarea'
              | 'upload';
          }
      ))
  | (BaseField<SchemaCascaderProps> & {
      type: 'cascader';
    })
  | (BaseField<SchemaRichTextEditorProps> & {
      type: 'rich-text';
    })
  | SchemaFormArrayField
) & { label: string };

/** Omit 作用在联合类型上会丢掉各分支特有字段，分组子项必须按成员展开 */
type DistributiveOmit<T, K extends PropertyKey> = T extends any
  ? Omit<T, K>
  : never;

/** ****************************** 分组 ********************************/

/**
 * 一个 label 下并排多个控件（如重量加单位）。容器自身没有 prop，
 * 值仍由 children 平铺在表单对象里，它只负责标签与布局。
 */
export type SchemaFormGroupChild = DistributiveOmit<
  SchemaFormField,
  'label'
> & {
  label?: string;
};

export type SchemaFormGroup = {
  /** 组内控件，按声明顺序横向排列，不支持再嵌套分组 */
  children: SchemaFormGroupChild[];
  /** 锚点分组标题下方的辅助说明 */
  description?: string;
  /** 整组禁用，与子项自身的 disabled 取或 */
  disabled?: FieldCondition;
  hideOnCreate?: boolean;
  hideOnEdit?: boolean;
  hidden?: FieldCondition;
  label: string;
  /** 在长表单顶部显示锚点导航 */
  anchor?: boolean;
  /** 在 ElRow 中强制另起一行，仍可使用 span 控制宽度 */
  newRow?: boolean;
  /** 24 栅格占位，默认按表单的 columns 均分 */
  span?: number;
  tip?: string;
  type: 'group';
};

/** schema 的顶层元素：普通字段或分组容器 */
export type SchemaFormItem = SchemaFormField | SchemaFormGroup;

/**
 * 组件内部使用的宽松形态：联合类型在模板里无法按 optionSource 收窄，
 * 统一在入口处断言一次，避免每个分支重复断言。
 */
export type ResolvedField = BaseField & {
  apiOptions?: ApiFieldOptions;
  columns?: SubTableColumn[];
  defaultRow?: ((index: number) => SubTableRow) | SubTableRow;
  dictCode?: string;
  maxRows?: number;
  minRows?: number;
  optionSource?: 'api' | 'dict' | 'static';
  options?: FieldOption[] | FieldOptionsResolver;
  type: FieldType;
};

export type ResolvedGroup = Omit<SchemaFormGroup, 'children'> & {
  children: ResolvedField[];
};

export type ResolvedEntry = ResolvedField | ResolvedGroup;

/** ****************************** 插槽 ********************************/

export type SchemaFormSlotProps = {
  disabled: boolean;
  field: ResolvedField;
  updateValue: (value: any) => void;
  value: any;
};

/** ****************************** 实例方法 ********************************/

/** SchemaForm 通过 defineExpose 提供给宿主（含 SearchForm、DrawerFormPage）的方法。 */
export type SchemaFormExpose = {
  /** 清空校验态，不动表单值 */
  clearValidate: () => void;
  /** 提交用的值：可见字段取当前值，隐藏字段仅在用户改动过时提交，非 schema 键原样保留 */
  getValues: () => Record<string, any>;
  /** 复位到组件自管的初值快照并清空校验态；不复用 ElForm 的挂载快照，避免抽屉复用时回到上一行 */
  resetFields: () => void;
  /** 校验全表，失败时定位并激活第一个错误项 */
  validate: () => Promise<boolean>;
};
