<script setup lang="ts">
import type {
  FieldContext,
  ResolvedField,
  TranslateCommand,
  TranslateConfig,
  TranslateHandlerContext,
  TranslateLanguage,
  TranslateLanguageValues,
} from './schema-form.type';

import { computed, onBeforeUnmount, ref, watch } from 'vue';

import {
  ElIcon,
  ElInput,
  ElMessage,
  ElTabPane,
  ElTabs,
  useFormItem,
} from 'element-plus';
import { ChevronDown, ChevronUp, CircleAlert } from 'lucide-vue-next';
import type { TranslateErrors } from './translate-validation';

import { $t as t } from '@/runtime/i18n';
import { getLocale } from '@/runtime/context';

import DetailRichText from './detail-rich-text.vue';
import EllipsisText from './ellipsis-text.vue';
import RichTextEditor from '../rich-text-editor/index.vue';
import ReadonlyText from './readonly-text.vue';
import TranslateToolbar from './translate-toolbar.vue';
import {
  hasTranslateContent,
  resolveUiLanguage,
  translateLanguages,
  translateValues,
} from './translate-validation';

const props = withDefaults(
  defineProps<{
    config?: TranslateConfig;
    context: FieldContext;
    disabled?: boolean;
    errors?: TranslateErrors;
    field: ResolvedField;
    inputProps?: Record<string, any>;
    labelPosition?: 'left' | 'right' | 'top';
    modelValue?: unknown;
    placeholder?: string;
    readonly?: boolean;
    /** 只读呈现时是否给文本配复制按钮，默认跟随字段自身的 readonly */
    copyable?: boolean;
  }>(),
  {
    config: undefined,
    disabled: false,
    errors: () => ({}),
    inputProps: () => ({}),
    labelPosition: 'top',
    modelValue: undefined,
    placeholder: '',
    readonly: false,
    copyable: false,
  },
);

const emit = defineEmits<{
  'update:modelValue': [value: TranslateLanguageValues];
}>();

const languages = computed<TranslateLanguage[]>(() =>
  translateLanguages(props.field),
);
const { formItem } = useFormItem();
const languageCodes = computed(() => languages.value.map(({ code }) => code));
const layout = computed(
  () =>
    props.config?.layout ??
    (['rich-text', 'text', 'textarea'].includes(props.field.type)
      ? 'tabs'
      : 'grid'),
);
const activeLanguageLabel = computed(
  () =>
    languages.value.find(({ code }) => code === activeLanguage.value)?.label ??
    '',
);
const values = computed(() =>
  translateValues(props.modelValue, languages.value[0]?.code ?? 'en'),
);
const activeLanguage = ref('en');
const sourceLanguage = ref('en');
const targetLanguage = ref('all');
const translating = ref(false);
const disabled = computed(
  () => props.disabled || props.readonly || translating.value,
);

// 富文本和翻译按钮不会触发 ElInput 的 change 校验，统一跟随模型更新。
// 每种语言都要跑一遍规则，逐键触发太贵，合并短时间内的连续输入。
let validateTimer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => props.modelValue,
  () => {
    if (props.readonly) return;
    clearTimeout(validateTimer);
    validateTimer = setTimeout(() => {
      void formItem?.validate('change').catch(() => {});
    }, 240);
  },
  { deep: true, flush: 'post' },
);
onBeforeUnmount(() => clearTimeout(validateTimer));

/**
 * 详情态默认只显示当前界面语言那一条，其余语言收进计数胶囊里就地展开。
 * 平铺五种语言会让一个字段吃掉半屏，也看不出哪条是当前在用的。
 */
const detailExpanded = ref(false);
const isRichText = computed(() => props.field.type === 'rich-text');
const uiLanguage = computed(() =>
  resolveUiLanguage(languages.value, getLocale().value),
);
const translatedCount = computed(
  () =>
    languages.value.filter(({ code }) =>
      hasTranslateContent(values.value[code], isRichText.value),
    ).length,
);

function detailValue(code: string) {
  const value = values.value[code];
  return value === null || value === undefined ? '' : String(value);
}

function hasTranslation(code: string) {
  return hasTranslateContent(values.value[code], isRichText.value);
}
function activateFirstError() {
  const firstError = languages.value.find(({ code }) => props.errors[code]);
  if (firstError) activeLanguage.value = firstError.code;
}

defineExpose({ activateFirstError });

watch(
  languageCodes,
  (codes) => {
    if (!codes.includes(activeLanguage.value)) {
      activeLanguage.value = codes.includes('en') ? 'en' : (codes[0] ?? '');
    }
    if (!codes.includes(sourceLanguage.value)) {
      sourceLanguage.value = codes.includes('en') ? 'en' : (codes[0] ?? '');
    }
    if (
      targetLanguage.value !== 'all' &&
      (!codes.includes(targetLanguage.value) ||
        targetLanguage.value === sourceLanguage.value)
    ) {
      targetLanguage.value = 'all';
    }
  },
  { immediate: true },
);

/** 源语言被改成当前目标语言时，目标等于源，翻译变成「翻译成自己」 */
watch(sourceLanguage, (source) => {
  if (targetLanguage.value === source) targetLanguage.value = 'all';
});

function updateLanguageValue(language: string, value: unknown) {
  emit('update:modelValue', { ...values.value, [language]: value });
}

function getLanguageValue(language: string): number | string | undefined {
  const value = values.value[language];
  return typeof value === 'string' || typeof value === 'number'
    ? value
    : undefined;
}

function richTextToolContext(language: string) {
  return {
    field: props.field,
    formData: props.context.values,
    getFormData: () => props.context.values,
    language,
    mode: props.context.mode,
  };
}

async function translate(command: TranslateCommand = 'translate') {
  if (disabled.value || !sourceLanguage.value || !targetLanguage.value) return;

  const targets =
    targetLanguage.value === 'all'
      ? languageCodes.value.filter((code) => code !== sourceLanguage.value)
      : [targetLanguage.value];
  const before = { ...values.value };
  const sourceValue = before[sourceLanguage.value];
  const handlerContext: TranslateHandlerContext = {
    ...props.context,
    before,
    command,
    fieldProp: props.field.prop,
    fieldValue: before,
    sourceLanguage: sourceLanguage.value,
    sourceValue,
    targetLanguage: targetLanguage.value,
    targetLanguages: targets,
  };

  translating.value = true;
  try {
    const translated = props.config?.translate
      ? await props.config.translate(handlerContext)
      : Object.fromEntries(targets.map((code) => [code, sourceValue]));
    if (translated) {
      // before 是翻译前的快照，整体回写会盖掉等待期间用户对其他语言的编辑
      const next = { ...values.value };
      for (const code of targets) {
        if (translated[code] !== undefined) next[code] = translated[code];
      }
      emit('update:modelValue', next);
      const translatedLanguage = targets.find(
        (language) => translated[language] !== undefined,
      );
      if (translatedLanguage) activeLanguage.value = translatedLanguage;
    }
    if (!props.config?.translate) {
      const targetLabels = targets
        .map(
          (code) => languages.value.find((item) => item.code === code)?.label,
        )
        .join(', ');
      ElMessage.info(
        t('product-management.attribute.translation.mockCopied', {
          targets: targetLabels,
        }),
      );
    } else {
      ElMessage.success(
        t('product-management.attribute.translation.completed'),
      );
    }
  } catch {
    ElMessage.error(t('product-management.attribute.translation.failed'));
  } finally {
    translating.value = false;
  }
}
</script>

<template>
  <div
    class="translate-field"
    :class="[
      `translate-field--label-${labelPosition}`,
      {
        'translate-field--plain-input':
          field.type === 'text' || field.type === 'textarea',
      },
    ]"
    v-loading="translating"
    :element-loading-text="
      t('product-management.attribute.translation.loading')
    "
  >
    <!-- 详情态逐个语言直接给文本，禁用输入框与翻译工具条都不该出现在这里 -->
    <div v-if="readonly" class="translate-field__detail">
      <div class="translate-field__detail-line">
        <DetailRichText
          v-if="isRichText"
          :max-height="96"
          :model-value="detailValue(uiLanguage)"
        />
        <ReadonlyText
          v-else
          :copyable="false"
          :lines="field.type === 'textarea' ? 3 : 1"
          :value="getLanguageValue(uiLanguage)"
        />
        <button
          type="button"
          class="translate-field__chip"
          :aria-expanded="detailExpanded"
          @click="detailExpanded = !detailExpanded"
        >
          <b>{{
            t('schemaForm.translatedCount', {
              translated: translatedCount,
              total: languages.length,
            })
          }}</b>
          <ElIcon>
            <ChevronUp v-if="detailExpanded" :size="12" />
            <ChevronDown v-else :size="12" />
          </ElIcon>
        </button>
      </div>

      <div v-if="detailExpanded" class="translate-field__panel">
        <div
          v-for="language in languages"
          :key="language.code"
          class="translate-field__row"
          :class="{ 'is-current': language.code === uiLanguage }"
        >
          <span class="translate-field__lang">
            <EllipsisText :text="language.label" />
            <span class="translate-field__code">{{ language.code }}</span>
          </span>
          <span class="translate-field__val">
            <DetailRichText
              v-if="isRichText && hasTranslation(language.code)"
              :max-height="120"
              :model-value="detailValue(language.code)"
            />
            <ReadonlyText
              v-else-if="hasTranslation(language.code)"
              :copyable="true"
              :lines="field.type === 'textarea' ? 3 : 1"
              :value="getLanguageValue(language.code)"
            />
            <span v-else class="translate-field__untranslated">
              {{ t('schemaForm.untranslated') }}
            </span>
          </span>
          <!-- 「当前」放行尾，语言列才够写下语言名 + 语言码，值列左边界也不会随行浮动 -->
          <span
            v-if="language.code === uiLanguage"
            class="translate-field__badge"
          >
            {{ t('schemaForm.current') }}
          </span>
        </div>
      </div>
    </div>

    <template v-else-if="layout === 'tabs'">
      <ElTabs v-model="activeLanguage" class="translate-field__tabs">
        <ElTabPane
          v-for="language in languages"
          :key="language.code"
          :label="language.label"
          :name="language.code"
        >
          <template #label>
            <span
              class="translate-field__tab-label"
              :class="{
                'translate-field__tab-label--error': errors[language.code],
              }"
            >
              <CircleAlert
                v-if="errors[language.code]"
                :size="14"
                aria-hidden="true"
              />
              {{ language.label }}
            </span>
          </template>
        </ElTabPane>
      </ElTabs>
      <RichTextEditor
        v-if="field.type === 'rich-text'"
        v-bind="inputProps"
        :id="`${field.prop}-${activeLanguage}`"
        :class="{ 'translate-field__input--error': errors[activeLanguage] }"
        :aria-invalid="!!errors[activeLanguage]"
        :model-value="String(values[activeLanguage] ?? '')"
        :placeholder="placeholder || activeLanguageLabel"
        :editable="!disabled && inputProps.editable !== false"
        :max-height="inputProps.maxHeight ?? '220px'"
        :tool-context="richTextToolContext(activeLanguage)"
        @update:model-value="updateLanguageValue(activeLanguage, $event)"
      >
        <template #toolbar-append>
          <TranslateToolbar
            :languages="languages"
            :source-language="sourceLanguage"
            :target-language="targetLanguage"
            :select-teleported="false"
            :disabled="disabled"
            :loading="translating"
            @update:source-language="sourceLanguage = $event"
            @update:target-language="targetLanguage = $event"
            @translate="translate"
          />
        </template>
      </RichTextEditor>
      <ElInput
        v-else
        v-bind="inputProps"
        :id="`${field.prop}-${activeLanguage}`"
        :class="{ 'translate-field__input--error': errors[activeLanguage] }"
        :aria-invalid="!!errors[activeLanguage]"
        :validate-event="false"
        :model-value="getLanguageValue(activeLanguage)"
        :type="field.type === 'textarea' ? 'textarea' : 'text'"
        :rows="field.type === 'textarea' ? (inputProps.rows ?? 4) : undefined"
        :placeholder="placeholder || activeLanguageLabel"
        :disabled="disabled"
        @update:model-value="updateLanguageValue(activeLanguage, $event)"
      />
      <div
        v-if="errors[activeLanguage]"
        class="translate-field__error"
        role="alert"
      >
        {{ errors[activeLanguage] }}
      </div>
    </template>

    <div v-else class="translate-field__grid">
      <div
        v-for="language in languages"
        :key="language.code"
        class="translate-field__entry"
      >
        <label
          class="translate-field__label"
          :class="{
            'translate-field__tab-label--error': errors[language.code],
          }"
          :for="`${field.prop}-${language.code}`"
        >
          {{ language.label }}
          <CircleAlert
            v-if="errors[language.code]"
            :size="14"
            aria-hidden="true"
          />
        </label>
        <RichTextEditor
          v-if="field.type === 'rich-text'"
          v-bind="inputProps"
          :id="`${field.prop}-${language.code}`"
          :class="{ 'translate-field__input--error': errors[language.code] }"
          :model-value="String(values[language.code] ?? '')"
          :placeholder="placeholder || language.label"
          :editable="!disabled && inputProps.editable !== false"
          :max-height="inputProps.maxHeight ?? '220px'"
          :tool-context="richTextToolContext(language.code)"
          @update:model-value="updateLanguageValue(language.code, $event)"
        />
        <ElInput
          v-else
          v-bind="inputProps"
          :id="`${field.prop}-${language.code}`"
          :class="{ 'translate-field__input--error': errors[language.code] }"
          :aria-invalid="!!errors[language.code]"
          :validate-event="false"
          :model-value="getLanguageValue(language.code)"
          :type="field.type === 'textarea' ? 'textarea' : 'text'"
          :rows="field.type === 'textarea' ? (inputProps.rows ?? 4) : undefined"
          :placeholder="placeholder || language.label"
          :disabled="disabled"
          @update:model-value="updateLanguageValue(language.code, $event)"
        />
        <div
          v-if="errors[language.code]"
          class="translate-field__error"
          role="alert"
        >
          {{ errors[language.code] }}
        </div>
      </div>
    </div>

    <TranslateToolbar
      v-if="!readonly && (layout !== 'tabs' || field.type !== 'rich-text')"
      :inline="field.type === 'text' || field.type === 'textarea'"
      :languages="languages"
      :source-language="sourceLanguage"
      :target-language="targetLanguage"
      :disabled="disabled"
      :loading="translating"
      class="translate-field__standalone-toolbar"
      @update:source-language="sourceLanguage = $event"
      @update:target-language="targetLanguage = $event"
      @translate="translate"
    />
  </div>
</template>

<style scoped lang="scss">
.translate-field {
  width: 100%;

  &__tabs {
    width: 100%;
    margin-bottom: 12px;
  }

  &__tab-label {
    display: inline-flex;
    align-items: center;
    gap: 5px;
  }

  &__tab-label--error,
  &__error {
    color: var(--el-color-danger);
  }

  &__error {
    width: 100%;
    margin-top: 4px;
    font-size: var(--el-form-error-font-size, 12px);
    line-height: 1.2;
  }

  :deep(.el-tabs__nav-wrap) {
    margin: 0;
  }

  :deep(.el-tabs__header) {
    margin-bottom: 12px;
  }

  &__detail {
    display: flex;
    flex-direction: column;
    gap: 6px;
    width: 100%;
    min-width: 0;
  }

  &__detail-line {
    display: flex;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  /* 值占满剩余宽度，计数胶囊始终贴在行尾，展开前后行高不变 */
  &__detail-line > :first-child {
    min-width: 0;
    flex: 1 1 auto;
  }

  &__chip {
    display: inline-flex;
    flex: none;
    gap: 5px;
    align-items: center;
    height: 20px;
    padding: 0 7px;
    margin: 0;
    font: inherit;
    font-size: 11px;
    line-height: 1;
    color: var(--el-text-color-secondary);
    cursor: pointer;
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color);
    border-radius: 10px;

    &:hover {
      color: var(--el-color-primary);
      background: var(--el-color-primary-light-9);
      border-color: var(--el-color-primary-light-7);
    }

    b {
      font-weight: 600;
    }
  }

  /* 语言列定宽：值列的左边界恒定，不再随语言名长短参差 */
  &__panel {
    overflow: hidden;
    background: var(--el-fill-color-lighter);
    border: 1px solid var(--el-border-color-lighter);
    border-radius: 6px;
  }

  &__row {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr) auto;
    gap: 12px;
    align-items: start;
    padding: 7px 12px;
    font-size: 13px;

    & + & {
      border-top: 1px solid var(--el-border-color-lighter);
    }

    &.is-current {
      background: var(--el-bg-color);
    }
  }

  &__lang {
    display: flex;
    gap: 4px;
    align-items: center;
    min-width: 0;
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__code {
    flex: none;
    padding: 1px 4px;
    font-size: 10px;
    color: var(--el-text-color-secondary);
    background: var(--el-bg-color);
    border: 1px solid var(--el-border-color);
    border-radius: 3px;
  }

  &__badge {
    justify-self: end;
    align-self: start;
    padding: 1px 5px;
    font-size: 10px;
    white-space: nowrap;
    color: var(--el-color-primary);
    background: var(--el-color-primary-light-9);
    border: 1px solid var(--el-color-primary-light-7);
    border-radius: 3px;
  }

  &__val {
    min-width: 0;
    color: var(--el-text-color-primary);
  }

  /* 「未翻译」表示语言缺失，与业务空值的「—」不是一回事 */
  &__untranslated {
    font-size: 12px;
    color: var(--el-text-color-secondary);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 20px;
    width: 100%;
  }

  &__entry {
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
  }

  &__label {
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--el-text-color-secondary);
    text-align: left;
    white-space: nowrap;
  }

  &--label-left &__entry,
  &--label-right &__entry {
    display: grid;
    grid-template-columns: minmax(64px, 78px) minmax(0, 1fr);
    align-items: center;
  }

  &--label-left &__label {
    text-align: left;
  }

  &--label-right &__label {
    text-align: right;
  }

  &--label-left &__error,
  &--label-right &__error {
    grid-column: 2 / -1;
  }

  &__standalone-toolbar {
    width: fit-content;
    max-width: 100%;
    margin-top: 12px;
    background: color-mix(in srgb, var(--el-color-primary-light-9) 45%, #fff);
  }

  :deep(.el-input),
  :deep(.el-textarea) {
    width: 100%;
    min-width: 0;
  }

  &--plain-input :deep(.el-input__wrapper),
  &--plain-input :deep(.el-textarea__inner) {
    border: 1px solid var(--el-border-color);
    border-radius: var(--el-border-radius-base);
    box-shadow: 0 0 0 1px transparent inset !important;

    &:hover {
      border-color: var(--el-border-color-hover);
    }

    &:focus,
    &.is-focus,
    &.is-focused {
      border-color: var(--el-color-primary);
    }
  }

  :deep(.rich-text-editor) {
    min-width: 0;
  }

  &--plain-input :deep(.translate-field__input--error .el-input__wrapper),
  &--plain-input :deep(.translate-field__input--error .el-textarea__inner),
  :deep(.rich-text-editor.translate-field__input--error) {
    border-color: var(--el-color-danger);
  }
}

@media (max-width: 1100px) {
  .translate-field__grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 640px) {
  .translate-field__grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
