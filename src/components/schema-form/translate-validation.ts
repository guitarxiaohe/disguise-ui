import type { FormItemRule } from 'element-plus';

import type {
  FieldContext,
  ResolvedField,
  TranslateLanguageValues,
} from './schema-form.type';

import AsyncValidator from 'async-validator';

import { getTranslateLanguages } from '@/runtime/context';

import { DEFAULT_TRANSLATE_LANGUAGES } from './schema-form.type';
import {
  evalCondition,
  modelAwareRuleSets,
  resolvePlaceholder,
  resolveRules,
} from './schema-form.util';

export type TranslateErrors = Record<string, string>;

export function translateLanguages(field: ResolvedField) {
  const fieldLanguages = field.translateConfig?.language;
  if (fieldLanguages?.length) return fieldLanguages;
  const globalLanguages = getTranslateLanguages().value;
  return globalLanguages.length ? globalLanguages : DEFAULT_TRANSLATE_LANGUAGES;
}

export function translateValues(
  value: unknown,
  firstLanguage: string,
): TranslateLanguageValues {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return value as TranslateLanguageValues;
  }
  return typeof value === 'string' ? { [firstLanguage]: value } : {};
}

/** 详情态只列「真的有内容的语言」，判空与校验走同一套规则 */
export function hasTranslateContent(value: unknown, richText: boolean) {
  return hasContent(value, richText);
}

/**
 * 详情态默认展示哪种语言：先看界面语言，其次按语言前缀兜一层，
 * 都没有才落到列表第一项——直接取第一项会让中文界面显示成英文。
 */
export function resolveUiLanguage(
  languages: { code: string }[],
  locale?: string,
): string {
  const normalized = (locale ?? '').toLowerCase().replace(/-/g, '_');
  const codes = languages.map(({ code }) => code.toLowerCase());
  const exact = codes.indexOf(normalized);
  if (exact > -1) return languages[exact].code;
  const root = normalized.split('_')[0];
  const prefix = root ? codes.findIndex((code) => code.startsWith(root)) : -1;
  return prefix > -1 ? languages[prefix].code : (languages[0]?.code ?? '');
}

function hasContent(value: unknown, richText: boolean): boolean {
  if (typeof value === 'string') {
    if (richText) {
      // 空段落、换行和不换行空格不算富文本内容；图片等非文字内容仍有效。
      if (/<(?:img|video|audio|iframe|hr)\b/i.test(value)) return true;
      value = value
        .replace(/<[^>]*>/g, '')
        .replace(/&(?:nbsp|#160|#x0*a0);/gi, ' ');
    }
    return (value as string).trim().length > 0;
  }
  return typeof value === 'number' || typeof value === 'boolean';
}

/** 每个表单项一份：规则重建时代次与校验器实例都保留，异步结果才不会互相盖回。 */
type TranslatePass = {
  /** 值没变的语言直接复用上次结论，远程校验器才不会每次键入都跑满 N 种语言 */
  cache: Map<string, { message: string; value: unknown }>;
  prop: string;
  revision: number;
  rules: FormItemRule[] | null;
  validator: AsyncValidator | null;
};
const translatePasses = new WeakMap<object, TranslatePass>();

function translatePass(report: (errors: TranslateErrors) => void) {
  let pass = translatePasses.get(report);
  if (!pass) {
    pass = {
      cache: new Map(),
      prop: '',
      revision: 0,
      rules: null,
      validator: null,
    };
    translatePasses.set(report, pass);
  }
  return pass;
}

/** 一份规则服务所有语言，AsyncValidator 只在规则身份变化时重建。 */
function validatorFor(
  pass: TranslatePass,
  prop: string,
  rules: FormItemRule[],
) {
  if (pass.validator && pass.rules === rules && pass.prop === prop) {
    return pass.validator;
  }
  pass.cache.clear();
  pass.validator = new AsyncValidator({ [prop]: rules });
  pass.rules = rules;
  pass.prop = prop;
  return pass.validator;
}

/** 保留字段级 prop，让原有校验失败滚动定位和表单公开方法继续生效。 */
export function resolveTranslateRules(
  field: ResolvedField,
  context: FieldContext,
  report: (errors: TranslateErrors) => void,
): FormItemRule[] {
  const pass = translatePass(report);
  const required = evalCondition(field.required, context);
  const rules = resolveRules({ ...field, required: false }, context);
  if (required) {
    rules.unshift({
      validator: (_rule, value) =>
        hasContent(value, field.type === 'rich-text') ||
        new Error(resolvePlaceholder(field)),
    });
  }
  if (rules.length === 0) return [];

  // 会读整表值的校验器依赖其他字段的当前值，值没变也可能结论变了，不能复用缓存
  const cacheable = !modelAwareRuleSets.has(rules);
  return [
    {
      required,
      asyncValidator: async (_rule, value) => {
        const currentRevision = ++pass.revision;
        const languages = translateLanguages(field);
        const values = translateValues(value, languages[0]?.code ?? 'en');
        // 单独校验每种语言，既支持普通规则，也支持 callback / Promise 校验器。
        const validator = validatorFor(pass, field.prop, rules);
        const results = await Promise.all(
          languages.map(async ({ code }) => {
            const languageValue = values[code];
            const cached = cacheable ? pass.cache.get(code) : undefined;
            if (cached && Object.is(cached.value, languageValue)) {
              return [code, cached.message] as const;
            }
            try {
              await validator.validate(
                { [field.prop]: languageValue },
                { firstFields: true },
              );
              if (cacheable) {
                pass.cache.set(code, { message: '', value: languageValue });
              }
              return [code, ''] as const;
            } catch (error) {
              const failure = error as { errors?: { message?: string }[] };
              const message =
                failure.errors?.[0]?.message || resolvePlaceholder(field);
              if (cacheable) {
                pass.cache.set(code, { message, value: languageValue });
              }
              return [code, message] as const;
            }
          }),
        );
        const errors = Object.fromEntries(
          results.filter(([, message]) => message),
        );
        if (currentRevision === pass.revision) report(errors);
        const firstError = results.find(([, message]) => message)?.[1];
        if (firstError) throw new Error(firstError);
      },
    },
  ];
}
