<script setup lang="ts">
import type { AttachmentData } from '@/components/file-upload/file-upload.type';
import type { AsyncSelectFetchParams } from '@/components/async-select/async-select.type';
import type { FormItemInstance, FormItemRule } from 'element-plus';
import type { TranslateErrors } from './translate-validation';

import type { FieldContext, ResolvedField } from './schema-form.type';

import { computed, defineAsyncComponent, ref, watch } from 'vue';

import { getLocale } from '@/runtime/context';
import { $t as t } from '@/runtime/i18n';
import { formatDate, formatDateTime } from '@/runtime/utils';

import DictTag from '@/components/dict-tag/index.vue';
import { getEntity } from '@/entities';
import {
  ElCascader,
  ElCheckbox,
  ElCheckboxGroup,
  ElDatePicker,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElRadio,
  ElRadioGroup,
  ElSwitch,
} from 'element-plus';

import DetailFiles from './detail-files.vue';
import DetailPicture from './detail-picture.vue';
import DetailRichText from './detail-rich-text.vue';
import EllipsisText from './ellipsis-text.vue';
import ReadonlyText from './readonly-text.vue';
import { resolveSchemaFormComponent } from './schema-form-registry';
import {
  evalCondition,
  isDetailStacked,
  queryLocalOptions,
  resolveCascaderLabels,
  resolveDetailLines,
  resolvePlaceholder,
  resolveRules,
  type CascaderOptionNode,
} from './schema-form.util';
import TranslateField from './translate-field.vue';
import { resolveTranslateRules } from './translate-validation';
import { useFieldOptions } from './use-field-options';

const props = defineProps<{
  /** 详情态：标签与值排成描述列表的一行，不再套 ElFormItem 的 label 机器 */
  detail?: boolean;
  disabled?: boolean;
  field: ResolvedField;
  context?: FieldContext;
  /** 分组内的子项由容器统一出标签 */
  hideLabel?: boolean;
  labelPosition?: 'left' | 'right' | 'top';
  modelValue?: any;
  readonly?: boolean;
}>();
const emit = defineEmits<{
  /** 实体下拉选中整行时把记录带上去，明细行据此回填其它列 */
  change: [value: any, records?: any[]];
  'update:modelValue': [value: any];
}>();
const AsyncSelect = defineAsyncComponent(
  () => import('@/components/async-select/async-select.vue'),
);
const FileUpload = defineAsyncComponent(
  () => import('@/components/file-upload'),
);
const PictureUpload = defineAsyncComponent(
  () => import('@/components/picture-upload'),
);
const EditableSubTable = defineAsyncComponent(
  () => import('@/components/editable-sub-table/index.vue'),
);
const RichTextEditor = defineAsyncComponent(
  () => import('@/components/rich-text-editor/index.vue'),
);
const context = computed(
  () => props.context ?? { mode: 'create' as const, values: {} },
);
const options = useFieldOptions(() => props.field, context);
const propsContext = computed(() => ({
  ...context.value,
  updateValue: update,
}));
const resolvedProps = computed(() => {
  if (typeof props.field.props !== 'function') {
    return props.field.props;
  }
  return props.field.props(propsContext.value);
});

const formItemRef = ref<FormItemInstance>();
/**
 * TranslateField 反向依赖 RichTextEditor，SFC 实例类型在这里推不出 props/expose，
 * 只声明真正要用到的句柄，避免整条链路退化成 any。
 */
const translateRef = ref<{ activateFirstError: () => void } | null>(null);
const translateErrors = ref<TranslateErrors>({});
/** 规则数组按身份缓存后，包装过的校验器只能读这份实时上下文才拿得到整表最新值 */
const liveContext: FieldContext = { mode: 'create', values: {} };
let translateRules: null | {
  field: ResolvedField;
  hostRules: FormItemRule[] | undefined;
  mode: FieldContext['mode'];
  required: boolean;
  rules: FormItemRule[];
} = null;

function reportTranslateErrors(errors: TranslateErrors) {
  // 校验状态已清空时不回填，迟到的异步结果不该把红字画回来
  if (formItemRef.value?.validateState === '') return;
  translateErrors.value = errors;
}

const rules = computed(() => {
  const currentContext = context.value;
  if (!isTranslatedField.value) {
    translateRules = null;
    return resolveRules(props.field, currentContext);
  }

  const required = evalCondition(props.field.required, currentContext);
  liveContext.mode = currentContext.mode;
  liveContext.values = currentContext.values;
  const cached = translateRules;
  if (
    cached &&
    cached.field === props.field &&
    cached.hostRules === props.field.rules &&
    cached.mode === liveContext.mode &&
    cached.required === required
  ) {
    return cached.rules;
  }

  const resolved = resolveTranslateRules(
    props.field,
    liveContext,
    reportTranslateErrors,
  );
  translateRules = {
    field: props.field,
    hostRules: props.field.rules,
    mode: liveContext.mode,
    required,
    rules: resolved,
  };
  return resolved;
});
watch(
  () => formItemRef.value?.validateState,
  (state) => {
    if (state === '') translateErrors.value = {};
  },
);
defineExpose({
  activateFirstError: () => translateRef.value?.activateFirstError(),
});
const placeholder = computed(() => resolvePlaceholder(props.field));
/** 校验态由 ElFormItem 持有，这里只把它转给读屏软件，不另存一份 */
const ariaInvalid = computed(
  () => formItemRef.value?.validateState === 'error',
);
/** 顿号只在中文排版成立，其他语言用逗号 + 空格 */
const valueSeparator = computed(() =>
  getLocale().value.toLowerCase().startsWith('zh') ? '、' : ', ',
);
const copyable = computed(() => props.field.copyable ?? !!props.field.readonly);
const isTranslatedField = computed(
  () =>
    !!props.field.translateConfig &&
    ['rich-text', 'text', 'textarea'].includes(props.field.type),
);

const detailStacked = computed(
  () => !!props.detail && isDetailStacked(props.field),
);
const detailLines = computed(() =>
  resolveDetailLines(props.field, props.modelValue),
);
/**
 * 详情态用普通 div 当容器：ElFormItem 的标签宽度是整表共享的对齐池，
 * 描述列表要的是每行同一起点，交给栅格算而不是让 EP 去量每个标签。
 */
const wrapperProps = computed<Record<string, any>>(() =>
  props.detail
    ? {}
    : {
        label: props.hideLabel ? undefined : props.field.label,
        labelWidth: props.hideLabel ? '0' : undefined,
        prop: props.field.prop,
        rules: rules.value,
        showMessage: !isTranslatedField.value,
      },
);

function normalizeOptionValue(value: unknown) {
  if (typeof value === 'boolean') return value ? '1' : '0';
  return value === null || value === undefined ? '' : String(value);
}

function getOptionLabel(value: unknown) {
  const normalizedValue = normalizeOptionValue(value);
  const option = options.value.find(
    (item) => normalizeOptionValue(item.value) === normalizedValue,
  );
  if (option) return option.label;

  // 实体字段走详情态时不渲染控件，候选永远为空，只能取回显补到的名称。
  return echoLabels.value[normalizedValue] ?? String(value ?? '');
}

const readonlyValue = computed(() => {
  const { type } = props.field;
  const value = props.modelValue;

  if (type === 'datetime') return formatDateTime(value);
  if (type === 'date') return formatDate(value);

  if (type === 'switch') {
    const activeValue = resolvedProps.value?.activeValue ?? true;
    const inactiveValue = resolvedProps.value?.inactiveValue ?? false;
    if (normalizeOptionValue(value) === normalizeOptionValue(activeValue)) {
      return resolvedProps.value?.activeText ?? t('schemaForm.yes');
    }
    if (normalizeOptionValue(value) === normalizeOptionValue(inactiveValue)) {
      return resolvedProps.value?.inactiveText ?? t('schemaForm.no');
    }
  }

  if (type === 'cascader') {
    const labels = resolveCascaderLabels(
      options.value as CascaderOptionNode[],
      value,
    );
    if (labels.length > 0) return labels.join(valueSeparator.value);
  }

  if (
    type === 'select' ||
    type === 'async-select' ||
    type === 'radio' ||
    type === 'checkbox'
  ) {
    if (Array.isArray(value)) {
      return value
        .map((item) => getOptionLabel(item))
        .join(valueSeparator.value);
    }
    if (value !== null && value !== undefined && value !== '') {
      return getOptionLabel(value);
    }
  }

  return value;
});
const readonlyDictValues = computed(() => {
  const values = (
    Array.isArray(props.modelValue) ? props.modelValue : [props.modelValue]
  ).filter((value) => value !== null && value !== undefined && value !== '');
  return values.length > 0 ? values : [null];
});
const readonlyPictureUrls = computed(() => {
  const value = props.modelValue;
  if (value === null || value === undefined || value === '') return [];

  let values: any[];
  if (Array.isArray(value)) {
    values = value;
  } else if (typeof value === 'string') {
    values = value.split(',');
  } else {
    values = [value];
  }

  return values
    .map((item) =>
      item && typeof item === 'object' ? (item.fileUrl ?? item.url) : item,
    )
    .filter((url): url is string => typeof url === 'string' && !!url);
});
const readonlyAttachments = computed<AttachmentData[]>(() => {
  const value = props.modelValue;
  if (value === null || value === undefined || value === '') return [];

  let values: any[];
  if (Array.isArray(value)) {
    values = value;
  } else if (typeof value === 'string') {
    values = value.split(',');
  } else {
    values = [value];
  }

  return values
    .map((item): AttachmentData | null => {
      if (typeof item === 'string') {
        return { fileUrl: item, fileOriginName: item };
      }
      if (!item || typeof item !== 'object') return null;

      const attachment = item as AttachmentData;
      return {
        ...attachment,
        fileUrl: attachment.fileUrl ?? attachment.url,
        fileOriginName:
          attachment.fileOriginName ??
          attachment.name ??
          attachment.url ??
          attachment.fileUrl,
      };
    })
    .filter((item): item is AttachmentData => !!item);
});
const customComponent = computed(() =>
  resolveSchemaFormComponent(props.field.component),
);
const customComponentValueProps = computed(() => {
  const registration = customComponent.value;
  if (!registration) return {};

  return {
    ...resolvedProps.value,
    [registration.modelProp ?? 'modelValue']: props.modelValue,
    disabled: props.disabled,
  };
});
const customComponentListeners = computed(() => {
  const registration = customComponent.value;
  if (!registration) return {};

  const updateEvent =
    registration.updateEvent ??
    `update:${registration.modelProp ?? 'modelValue'}`;
  return {
    [updateEvent]: (value: any) =>
      update(registration.valueExtractor?.(value) ?? value),
  };
});

const richTextProps = computed(() => ({
  ...resolvedProps.value,
  editable:
    !props.disabled &&
    !props.readonly &&
    resolvedProps.value?.editable !== false,
  toolContext: {
    field: props.field,
    formData: context.value.values,
    getFormData: () => context.value.values,
    mode: context.value.mode,
  },
}));

/** async-select 需要的取数与展示配置来自实体注册表，字段可局部覆盖 */
const apiOptions = computed(() => props.field.apiOptions);
const entity = computed(() =>
  apiOptions.value ? getEntity(apiOptions.value.entityKey) : undefined,
);
const apiParams = computed(() => {
  const params = apiOptions.value?.params;
  return typeof params === 'function' ? params(context.value) : params;
});
const apiParamsKey = computed(
  () =>
    `${apiOptions.value?.entityKey ?? ''}|${JSON.stringify(apiParams.value ?? {})}`,
);

/** 详情态不渲染控件，拿不到 async-select 的回显补全，实体字段要自己按当前值取一次名称 */
const echoValues = computed(() => {
  if (!props.readonly || !entity.value) return [];
  const values = Array.isArray(props.modelValue)
    ? props.modelValue
    : [props.modelValue];

  return values.filter(
    (value) => value !== null && value !== undefined && value !== '',
  );
});
const echoSignature = computed(() =>
  echoValues.value.map((value) => String(value)).join('|'),
);
const echoLabels = ref<Record<string, string>>({});
let echoGeneration = 0;

watch(
  echoSignature,
  async (signature) => {
    const generation = ++echoGeneration;
    if (!signature) {
      echoLabels.value = {};
      return;
    }

    const definition = entity.value;
    const api = apiOptions.value;
    if (!definition || !api) return;

    const selectedValues = echoValues.value;
    try {
      const result = await definition.fetch({
        page: 1,
        // 接口按 selectedValues 过滤，首页就该把已选值全部带回来。
        per_page: Math.max(selectedValues.length, 1),
        params: apiParams.value ?? {},
        selectedValues,
      });
      // 换行复用同一个表单项时，迟到的结果不该盖掉新记录的名称。
      if (generation !== echoGeneration) return;

      const valueKey = api.valueKey ?? definition.valueKey;
      const labelKey = api.labelKey ?? definition.labelKey;
      const next: Record<string, string> = { ...echoLabels.value };
      for (const row of result.items) {
        const key = String(row?.[valueKey] ?? '');
        const label = row?.[labelKey];
        if (key && label !== null && label !== undefined && label !== '') {
          next[key] = String(label);
        }
      }
      echoLabels.value = next;
    } catch {
      // 取数失败留着裸值：显示不出名称还能靠 code 定位，整行空白无从下手。
    }
  },
  { immediate: true },
);

const asyncSelectProps = computed(() => {
  const definition = entity.value;
  const api = apiOptions.value;
  if (!definition || !api) return null;
  return {
    columns: definition.columns ?? [],
    dialogTitle: definition.dialogTitle,
    labelKey: api.labelKey ?? definition.labelKey,
    multiple: api.multiple ?? false,
    subtitleKey: api.subtitleKey ?? definition.subtitleKey ?? '',
    valueKey: api.valueKey ?? definition.valueKey,
  };
});

function update(value: any) {
  emit('update:modelValue', value);
}

function fetchEntity(params: AsyncSelectFetchParams) {
  const definition = entity.value;
  if (!definition) return Promise.resolve({ items: [], total: 0 });
  return definition.fetch({
    ...params,
    // apiOptions.params 提供固定筛选条件，弹窗搜索条件覆盖同名字段。
    params: {
      ...(apiParams.value ?? {}),
      ...(params.params ?? {}),
    },
  });
}

/** static / dict 选项在本地分页与搜索，供 AsyncSelect 使用 */
function fetchStaticOptions(params: AsyncSelectFetchParams) {
  const rows = options.value.map((option) => ({
    label: option.label,
    value: option.value,
    ...(option.flag ? { flag: option.flag } : {}),
  }));
  return Promise.resolve(queryLocalOptions(rows, params));
}
</script>

<template>
  <component
    :is="detail ? 'div' : ElFormItem"
    ref="formItemRef"
    class="schema-form-item"
    :class="{
      'schema-form-item--bare': hideLabel,
      'schema-form-item--detail': detail,
      'schema-form-item--stack': detailStacked,
    }"
    v-bind="wrapperProps"
  >
    <span v-if="detail && !hideLabel" class="schema-form-item__label">
      <EllipsisText :text="field.label" />
    </span>

    <TranslateField
      v-if="isTranslatedField"
      ref="translateRef"
      :config="field.translateConfig"
      :context="context"
      :disabled="disabled || readonly"
      :field="field"
      :errors="translateErrors"
      :label-position="labelPosition"
      :input-props="resolvedProps"
      :model-value="modelValue"
      :placeholder="placeholder"
      :readonly="readonly"
      :copyable="copyable"
      @update:model-value="update"
    />

    <DetailRichText
      v-else-if="readonly && field.type === 'rich-text'"
      :max-height="resolvedProps?.maxHeight"
      :model-value="modelValue"
    />

    <span
      v-else-if="readonly && field.optionSource === 'dict' && field.dictCode"
      class="schema-form-item__dict-tag"
    >
      <DictTag
        v-for="(value, index) in readonlyDictValues"
        :key="`${field.prop}-${index}`"
        :code="field.dictCode"
        :value="value"
      />
    </span>

    <DetailPicture
      v-else-if="readonly && field.type === 'picture'"
      :max-visible="resolvedProps?.maxPreviewCount"
      :urls="readonlyPictureUrls"
    />

    <DetailFiles
      v-else-if="readonly && (field.type === 'file' || field.type === 'upload')"
      :attachments="readonlyAttachments"
    />

    <!-- 明细行表格自带只读态，单元格仍要渲染字典与实体标签 -->
    <EditableSubTable
      v-else-if="field.type === 'array'"
      :columns="field.columns ?? []"
      :context="context"
      :default-row="field.defaultRow"
      :disabled="disabled"
      :max-rows="field.maxRows"
      :model-value="Array.isArray(modelValue) ? modelValue : []"
      :prop="field.prop"
      :readonly="readonly"
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <ReadonlyText
      v-else-if="readonly"
      :value="readonlyValue"
      :copyable="copyable"
      :lines="detailLines"
    />

    <component
      v-else-if="customComponent"
      :is="customComponent.component"
      v-bind="customComponentValueProps"
      v-on="customComponentListeners"
    />

    <!-- file 与 upload 是同一个控件，只在字段语义上区分；
         只读呈现已在上面的 readonly 分支收口，走到这里 readonly 必为 false -->
    <FileUpload
      v-else-if="field.type === 'file' || field.type === 'upload'"
      :model-value="modelValue"
      :placeholder="field.placeholder"
      :disabled="disabled"
      :show-remove="!disabled"
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <PictureUpload
      v-else-if="field.type === 'picture'"
      :model-value="modelValue"
      :disabled="disabled"
      :show-remove="!disabled"
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <slot
      v-else-if="field.type === 'slot'"
      :field="field"
      :value="modelValue"
      :disabled="disabled"
      :update-value="update"
    ></slot>

    <ElInput
      v-else-if="field.type === 'text'"
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="ariaInvalid"
      clearable
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <ElInput
      v-else-if="field.type === 'textarea'"
      type="textarea"
      :rows="4"
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="ariaInvalid"
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <RichTextEditor
      v-else-if="field.type === 'rich-text'"
      :model-value="modelValue"
      :placeholder="placeholder"
      v-bind="richTextProps"
      @update:model-value="update"
    />

    <ElInputNumber
      v-else-if="field.type === 'number'"
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="ariaInvalid"
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <ElCascader
      v-else-if="field.type === 'cascader'"
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="ariaInvalid"
      filterable
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <AsyncSelect
      v-else-if="field.type === 'select'"
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :aria-invalid="ariaInvalid"
      :fetcher="fetchStaticOptions"
      :options="options"
      label-key="label"
      value-key="value"
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <ElRadioGroup
      v-else-if="field.type === 'radio'"
      :model-value="modelValue"
      :disabled="disabled"
      v-bind="resolvedProps"
      @update:model-value="update"
    >
      <ElRadio
        v-for="option in options"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </ElRadio>
    </ElRadioGroup>

    <ElCheckboxGroup
      v-else-if="field.type === 'checkbox'"
      :model-value="modelValue"
      :disabled="disabled"
      v-bind="resolvedProps"
      @update:model-value="update"
    >
      <ElCheckbox
        v-for="option in options"
        :key="option.value"
        :value="option.value"
      >
        {{ option.label }}
      </ElCheckbox>
    </ElCheckboxGroup>

    <ElSwitch
      v-else-if="field.type === 'switch'"
      :model-value="modelValue"
      :disabled="disabled"
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <ElDatePicker
      v-else-if="field.type === 'date' || field.type === 'datetime'"
      :type="field.type"
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :value-format="
        field.type === 'date' ? 'YYYY-MM-DD' : 'YYYY-MM-DD HH:mm:ss'
      "
      v-bind="resolvedProps"
      @update:model-value="update"
    />

    <AsyncSelect
      v-else-if="
        field.type === 'async-select' &&
        (asyncSelectProps || field.optionSource === 'dict')
      "
      :key="apiParamsKey"
      :model-value="modelValue"
      :placeholder="placeholder"
      :disabled="disabled"
      :fetcher="entity ? fetchEntity : undefined"
      :options="entity ? undefined : options"
      v-bind="{ ...asyncSelectProps, ...resolvedProps }"
      @change="
        (_value: any, records?: any[]) => emit('change', _value, records)
      "
      @update:model-value="update"
    />

    <ReadonlyText
      v-else
      :copyable="copyable"
      :lines="detailLines"
      :value="modelValue"
    />

    <!-- 说明文字与必填星号属于编辑噪声，详情态一概不出现 -->
    <div v-if="field.tip && !detail" class="schema-form-item__tip">
      {{ field.tip }}
    </div>
  </component>
</template>

<style scoped lang="scss">
.schema-form-item {
  &__dict-tag {
    :deep(.dict-tag + .dict-tag) {
      margin-left: 6px;
    }
  }

  :deep(.el-select),
  :deep(.el-cascader),
  :deep(.el-input),
  :deep(.el-input-number),
  :deep(.el-date-editor) {
    width: 100%;
  }
}

.schema-form-item--bare {
  margin-bottom: 0;

  :deep(.el-form-item__label-wrap),
  :deep(.el-form-item__label) {
    display: none;
  }
}

/* 详情行：标签列宽由外层描述列表统一给，值列吃掉剩余宽度 */
.schema-form-item--detail {
  --schema-form-readonly-height: 22px;

  display: grid;
  grid-template-columns: var(--schema-form-detail-label-width, 104px) minmax(
      0,
      1fr
    );
  gap: 12px;
  align-items: start;
  min-width: 0;
  margin-bottom: 0;
}

.schema-form-item--stack {
  grid-template-columns: minmax(0, 1fr);
  gap: 8px;
}

/* 明细表单元格没有标签列，套详情栅格会被压进 104px 标签轨，退回单列铺满 */
.schema-form-item--detail.schema-form-item--bare {
  display: block;
  gap: 0;
}

.schema-form-item__label {
  min-width: 0;
  font-size: 12px;
  line-height: 22px;
  color: var(--el-text-color-secondary);
}

.schema-form-item__tip {
  width: 100%;
  font-size: 12px;
  line-height: 1.6;
  color: var(--el-text-color-secondary);
}
</style>
