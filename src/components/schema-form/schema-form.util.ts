import type { AsyncSelectFetchParams } from '@/components/async-select/async-select.type';
import type { FormItemRule } from 'element-plus';

import type {
  FieldCondition,
  FieldContext,
  ResolvedEntry,
  ResolvedField,
  ResolvedGroup,
  SchemaFormItem,
} from './schema-form.type';

import { $t as t } from '@/runtime/i18n';
import { createSubTableRow } from '@/components/editable-sub-table/column.util';

/** 本地候选行，static 与 dict 选项都收敛到这个结构 */
export type LocalOptionRow = {
  flag?: string;
  label: string;
  value: number | string;
};

/** 选择类控件的提示语与校验时机与输入类不同 */
const CHOICE_TYPES = new Set([
  'async-select',
  'cascader',
  'checkbox',
  'date',
  'datetime',
  'file',
  'picture',
  'radio',
  'rich-text',
  'select',
  'switch',
  'upload',
]);

export function isChoiceField(field: ResolvedField) {
  return CHOICE_TYPES.has(field.type);
}

/**
 * static / dict 选项的本地取数。回显补全带上 selectedValues 时必须按值命中，
 * 只返回首页会让落在首页之外的已选项永远解析不到 label，只能显示原始值。
 */
export function queryLocalOptions(
  rows: LocalOptionRow[],
  params: AsyncSelectFetchParams,
): { items: LocalOptionRow[]; total: number } {
  const selected = params.selectedValues;
  if (selected?.length) {
    const wanted = new Set(selected.map((value) => String(value)));
    const items = rows.filter((row) => wanted.has(String(row.value)));
    return { items, total: items.length };
  }

  const keyword = params.keyword?.trim().toLowerCase();
  const matched = keyword
    ? rows.filter(
        (row) =>
          row.label.toLowerCase().includes(keyword) ||
          String(row.value).toLowerCase().includes(keyword),
      )
    : rows;
  const start = (params.page - 1) * params.per_page;
  return {
    items: matched.slice(start, start + params.per_page),
    total: matched.length,
  };
}

/** 级联候选节点：宿主给的是 ElCascaderOption 形态，仓库内没有声明 children */
export type CascaderOptionNode = {
  children?: CascaderOptionNode[];
  label?: unknown;
  value?: any;
};

/** 单值形态（`emitPath: false`）只有末端 code，要自己把祖先链摸回来 */
function findCascaderPath(
  options: CascaderOptionNode[],
  value: unknown,
): CascaderOptionNode[] | null {
  for (const option of options) {
    if (String(option.value) === String(value)) return [option];
    const nested = option.children
      ? findCascaderPath(option.children, value)
      : null;
    if (nested) return [option, ...nested];
  }
  return null;
}

/** 逐层下钻一条完整路径，中途断了就返回 null，用来区分「一条路径」和「多条取值」 */
function walkCascaderPath(
  options: CascaderOptionNode[],
  values: unknown[],
): string[] | null {
  const labels: string[] = [];
  let level: CascaderOptionNode[] | undefined = options;

  for (const value of values) {
    const matched: CascaderOptionNode | undefined = level?.find(
      (option) => String(option.value) === String(value),
    );
    if (!matched) return null;
    labels.push(String(matched.label ?? matched.value ?? ''));
    level = matched.children;
  }

  return labels.filter((label) => label !== '');
}

function labelCascaderEntry(
  options: CascaderOptionNode[],
  entry: unknown,
): string {
  if (Array.isArray(entry)) {
    // 路径断在中间时仍按路径拼，命中的层给标签，查不到的层留原值。
    const labels = walkCascaderPath(options, entry);
    return (labels ?? entry.map((value) => String(value ?? ''))).join(' / ');
  }

  const path = findCascaderPath(options, entry) ?? [
    { label: entry, value: entry },
  ];
  return path
    .map((node) => String(node.label ?? node.value ?? ''))
    .filter((label) => label !== '')
    .join(' / ');
}

/**
 * 级联详情态把裸 code 还原成路径标签。
 * `emitPath` 与 `multiple` 组合出「裸值 / 路径 / 路径数组」三种形态，候选里查不到的值
 * 原样留在文本里，查不到就整条留白比显示错值更难排查。
 */
export function resolveCascaderLabels(
  options: CascaderOptionNode[],
  value: unknown,
): string[] {
  if (value === null || value === undefined || value === '') return [];

  const entries = Array.isArray(value) ? value : [value];
  if (entries.length > 1 && !entries.some((entry) => Array.isArray(entry))) {
    const path = walkCascaderPath(options, entries);
    if (path) return [path.join(' / ')];
  }

  return entries.map((entry) => labelCascaderEntry(options, entry));
}

export function isGroup(entry: ResolvedEntry): entry is ResolvedGroup {
  return entry.type === 'group';
}

/**
 * 详情态里占整行且标签在上的内容类型：图集、附件、明细表、富文本自带宽度，
 * 和 104px 标签列并排会把内容挤成一条缝。
 */
const DETAIL_STACK_TYPES = new Set([
  'array',
  'file',
  'picture',
  'rich-text',
  'upload',
]);

export function isDetailStacked(field: ResolvedField): boolean {
  return DETAIL_STACK_TYPES.has(field.type) || field.span === 24;
}

/** 多行输入或值里带换行的字段在详情态截断到三行，其余一行省略 */
export function resolveDetailLines(field: ResolvedField, value: unknown) {
  if (field.type === 'textarea') return 3;
  return String(value ?? '').includes('\n') ? 3 : 1;
}

/**
 * 把宿主传入的 schema 放宽成内部使用的 ResolvedEntry 形态。联合类型在模板里无法按
 * `optionSource` 收窄，逐分支断言会重复十几遍，所以集中在这一处断言；分组与非分组
 * 分开处理，新增 `type` 未同步进 `FieldType` 时会在这里报错而不是静默落到只读分支。
 */
export function toResolvedEntries(schema?: SchemaFormItem[]): ResolvedEntry[] {
  return (schema ?? []).map((entry) => {
    if (entry.type !== 'group') return entry as ResolvedField;
    return {
      ...entry,
      children: entry.children as unknown as ResolvedField[],
    } satisfies ResolvedGroup;
  });
}

/** 分组只是布局容器，取值与默认值都按平铺后的叶子字段处理 */
export function flattenFields(entries: ResolvedEntry[]): ResolvedField[] {
  return entries.flatMap((entry) =>
    isGroup(entry) ? entry.children : [entry],
  );
}

export function evalCondition(
  condition: FieldCondition | undefined,
  ctx: FieldContext,
) {
  return typeof condition === 'function' ? condition(ctx) : condition === true;
}

/** `ignoreModeVisibility` 供查询区复用：hideOnCreate/hideOnEdit 描述的是抽屉表单 */
export function isFieldHidden(
  entry: ResolvedEntry,
  ctx: FieldContext,
  ignoreModeVisibility = false,
) {
  if (!ignoreModeVisibility) {
    if (ctx.mode === 'create' && entry.hideOnCreate) return true;
    if (ctx.mode === 'edit' && entry.hideOnEdit) return true;
  }
  return evalCondition(entry.hidden, ctx);
}

export function resolvePlaceholder(field: ResolvedField) {
  if (field.placeholder) return field.placeholder;
  const name = field.label || field.prop;
  return isChoiceField(field)
    ? t('validation.selectField', { field: name })
    : t('validation.enterField', { field: name });
}

/** 宿主校验器声明了第四个参数就会读整表值，这份规则的结果不能按单语言值缓存 */
export const modelAwareRuleSets = new WeakSet<FormItemRule[]>();

export function resolveRules(
  field: ResolvedField,
  context: FieldContext,
): FormItemRule[] {
  const rules = field.rules ? [...field.rules] : [];
  const isArray = field.type === 'array';
  if (evalCondition(field.required, context)) {
    rules.unshift(
      isArray
        ? {
            // 空数组在 async-validator 里默认算已填，必须显式声明 array 类型
            message: t('schemaForm.requiredRows', {
              field: field.label || field.prop,
            }),
            required: true,
            trigger: 'change',
            type: 'array',
          }
        : {
            message: resolvePlaceholder(field),
            required: true,
            trigger: isChoiceField(field) ? 'change' : 'blur',
          },
    );
  }
  if (isArray && field.minRows) {
    const minRows = field.minRows;
    rules.push({
      message: t('components.editableSubTable.minRows', { count: minRows }),
      trigger: 'change',
      validator: (_rule, value, callback) => {
        const count = Array.isArray(value) ? value.length : 0;
        callback(
          count >= minRows
            ? undefined
            : new Error(
                t('components.editableSubTable.minRows', { count: minRows }),
              ),
        );
      },
    });
  }
  // Element Plus 会为每个 FormItem 单独创建校验器，因此 validator 的
  // 第四个参数默认只包含当前字段。这里统一替换为 SchemaForm 的完整模型。
  let readsModel = false;
  const resolved: FormItemRule[] = rules.map((rule) => {
    if (rule.asyncValidator) {
      const asyncValidator = rule.asyncValidator;
      if (asyncValidator.length >= 4) readsModel = true;
      return {
        ...rule,
        asyncValidator: (
          ruleItem: Parameters<typeof asyncValidator>[0],
          value: Parameters<typeof asyncValidator>[1],
          callback: Parameters<typeof asyncValidator>[2],
          _source: Parameters<typeof asyncValidator>[3],
          options: Parameters<typeof asyncValidator>[4],
        ) => asyncValidator(ruleItem, value, callback, context.values, options),
      };
    }

    if (rule.validator) {
      const validator = rule.validator;
      if (validator.length >= 4) readsModel = true;
      return {
        ...rule,
        validator: (
          ruleItem: Parameters<typeof validator>[0],
          value: Parameters<typeof validator>[1],
          callback: Parameters<typeof validator>[2],
          _source: Parameters<typeof validator>[3],
          options: Parameters<typeof validator>[4],
        ) => validator(ruleItem, value, callback, context.values, options),
      };
    }

    return rule;
  });
  if (readsModel) modelAwareRuleSets.add(resolved);
  return resolved;
}

/** 明细行字段要按 minRows 补空行，其余字段沿用显式默认值 */
export function needsSeedValue(field: ResolvedField): boolean {
  if (field.type === 'array') return !!field.minRows;
  return field.defaultValue !== undefined;
}

/**
 * 表格里的"新增一行"与"重置"都从这里取初值，列的 defaultValue 与 defaultRow
 * 只声明一次，行内默认不会因入口不同而漂移。
 */
export function seedFieldValue(field: ResolvedField): any {
  if (field.type === 'array') {
    const rows: Record<string, any>[] = [];
    for (let index = 0; index < (field.minRows ?? 0); index += 1) {
      rows.push(
        createSubTableRow(field.columns ?? [], index, field.defaultRow),
      );
    }
    return rows;
  }
  return field.defaultValue;
}
