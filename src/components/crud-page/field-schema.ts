import type {
  FieldPropsResolver,
  SchemaFormItem,
} from '../schema-form/schema-form.type';
import type { SearchFormItem } from '../search-form/index.type';
import type { CrudPageField } from './index.type';

const SEARCH_FIELD_KEYS = new Set([
  'apiOptions',
  'anchor',
  'children',
  'component',
  'copyable',
  'defaultValue',
  'description',
  'dictCode',
  'disabled',
  'hidden',
  'label',
  'newRow',
  'options',
  'optionSource',
  'placeholder',
  'props',
  'readonly',
  'required',
  'rules',
  'span',
  'tip',
  'type',
]);

type FieldProps = FieldPropsResolver | Record<string, any> | undefined;

/** 延迟到 SchemaForm 渲染时解析，所有回调共享当前表单的完整上下文。 */
function mergeFieldProps(...layers: FieldProps[]): FieldProps {
  const configured = layers.filter((layer) => layer !== undefined);
  if (configured.length === 0) return undefined;
  if (configured.length === 1) return configured[0];

  if (configured.some((layer) => typeof layer === 'function')) {
    return (ctx) =>
      Object.assign(
        {},
        ...configured.map((layer) =>
          typeof layer === 'function' ? layer(ctx) : layer,
        ),
      );
  }
  return Object.assign({}, ...configured);
}

/**
 * 查询项只保留查询语义：多语言编辑属于表单侧，`hideOnCreate`、`hideOnEdit` 说的是
 * 抽屉的新建与编辑，而查询区默认按 create 渲染，沿用会让字段静默消失。分组连子项处理。
 */
function toSearchShape(entry: Record<string, any>): Record<string, any> {
  const {
    hideOnCreate: _hideOnCreate,
    hideOnEdit: _hideOnEdit,
    translateConfig: _translateConfig,
    ...rest
  } = entry;
  const children = rest.children;
  if (!Array.isArray(children)) return rest;
  return { ...rest, children: children.map((child) => toSearchShape(child)) };
}

export function resolveFormField(field: CrudPageField): null | SchemaFormItem {
  const { form, search: _search, table: _table, view: _view, ...base } = field;
  if (form === false) return null;
  if (typeof form !== 'object') return base;
  if (base.type === 'group') {
    const override = 'props' in form ? (form.props as FieldProps) : undefined;
    if (!override) return { ...base, ...form } as SchemaFormItem;
    return {
      ...base,
      ...form,
      props: mergeFieldProps(
        'props' in base ? (base.props as FieldProps) : undefined,
        override,
      ),
    } as SchemaFormItem;
  }

  return {
    ...base,
    ...form,
    props: mergeFieldProps(
      base.props,
      'props' in form ? form.props : undefined,
    ),
  } as SchemaFormItem;
}

/**
 * 查看态的字段。详情看的是整行，所以只在列表出现的只读列（单号、创建人、时间）
 * 也要进抽屉；`form: false` 且 `table: false` 的字段两边都不展示，属于内部数据。
 * 插槽列在抽屉里没有只读形态，除非宿主用 `view` 显式给出可读类型。
 */
export function resolveViewField(field: CrudPageField): null | SchemaFormItem {
  const { form, search: _search, table, view, ...own } = field;
  if (view === false) return null;
  const override = typeof view === 'object' ? view : undefined;
  if (form === false && table === false && !override) return null;

  // `form: false` 时取字段自身，列表列的可读配置照样进得了详情
  const shaped = (
    form === false ? own : resolveFormField(field)
  ) as SchemaFormItem;
  if (!override) {
    return shaped.type === 'slot' ? null : shaped;
  }

  const { props: overrideProps, ...plain } = override as Record<string, any>;
  const merged = {
    ...shaped,
    ...plain,
    props: mergeFieldProps(
      ('props' in shaped ? shaped.props : undefined) as FieldProps,
      overrideProps,
    ),
  } as SchemaFormItem;
  // 插槽列只有换成可读类型才有意义
  return merged.type === 'slot' ? null : merged;
}

export function resolveSearchField(
  field: CrudPageField,
): null | SearchFormItem {
  const { form: _form, search, table: _table, view: _view, ...base } = field;
  if (!search) return null;
  const override = typeof search === 'object' ? search : {};
  const fieldConfig = Object.fromEntries(
    Object.entries(override).filter(([key]) => SEARCH_FIELD_KEYS.has(key)),
  );

  if (base.type === 'group') {
    return toSearchShape({
      ...base,
      ...fieldConfig,
      children: Array.isArray(override.children)
        ? override.children
        : base.children,
      props: mergeFieldProps(
        'props' in base ? (base.props as FieldProps) : undefined,
        'props' in override ? (override.props as FieldProps) : undefined,
      ),
      hidden: override.hidden ?? false,
    }) as SearchFormItem;
  }

  const controlProps = Object.fromEntries(
    Object.entries(override).filter(([key]) => !SEARCH_FIELD_KEYS.has(key)),
  );
  return toSearchShape({
    ...base,
    ...fieldConfig,
    props: mergeFieldProps(
      base.props,
      Object.keys(controlProps).length ? controlProps : undefined,
      'props' in override ? (override.props as FieldProps) : undefined,
    ),
    hidden: override.hidden ?? false,
    readonly: override.readonly ?? false,
    required: override.required ?? false,
    rules: override.rules ?? [],
  }) as SearchFormItem;
}
