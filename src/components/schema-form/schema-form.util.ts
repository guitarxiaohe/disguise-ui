import type { AsyncSelectFetchParams } from '@/components/async-select/async-select.type';
import type { FormItemRule } from 'element-plus';

import type {
  FieldCondition,
  FieldContext,
  ResolvedEntry,
  ResolvedField,
  ResolvedGroup,
} from './schema-form.type';

import { $t as t } from '@/runtime/i18n';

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

export function isGroup(entry: ResolvedEntry): entry is ResolvedGroup {
  return entry.type === 'group';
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

export function isFieldHidden(entry: ResolvedEntry, ctx: FieldContext) {
  if (ctx.mode === 'create' && entry.hideOnCreate) return true;
  if (ctx.mode === 'edit' && entry.hideOnEdit) return true;
  return evalCondition(entry.hidden, ctx);
}

export function resolvePlaceholder(field: ResolvedField) {
  if (field.placeholder) return field.placeholder;
  const name = field.label || field.prop;
  return isChoiceField(field)
    ? t('validation.selectField', { field: name })
    : t('validation.enterField', { field: name });
}

export function resolveRules(
  field: ResolvedField,
  context: FieldContext,
): FormItemRule[] {
  const rules = field.rules ? [...field.rules] : [];
  if (evalCondition(field.required, context)) {
    rules.unshift({
      required: true,
      message: resolvePlaceholder(field),
      trigger: isChoiceField(field) ? 'change' : 'blur',
    });
  }
  // Element Plus 会为每个 FormItem 单独创建校验器，因此 validator 的
  // 第四个参数默认只包含当前字段。这里统一替换为 SchemaForm 的完整模型。
  return rules.map((rule) => {
    if (rule.asyncValidator) {
      const asyncValidator = rule.asyncValidator;
      return {
        ...rule,
        asyncValidator: (rule, value, callback, _source, options) =>
          asyncValidator(rule, value, callback, context.values, options),
      };
    }

    if (rule.validator) {
      const validator = rule.validator;
      return {
        ...rule,
        validator: (rule, value, callback, _source, options) =>
          validator(rule, value, callback, context.values, options),
      };
    }

    return rule;
  });
}
