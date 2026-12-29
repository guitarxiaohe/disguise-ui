<script setup lang="ts">
import type { SchemaFormItem } from 'disguise-ui';

import { computed, markRaw, ref } from 'vue';

import {
  ElButton,
  ElInput,
  ElMessage,
  ElRadioButton,
  ElRadioGroup,
  ElRate,
  ElSlider,
  ElSwitch,
} from 'element-plus';
import { SchemaForm } from 'disguise-ui';

import { scenarioRegions } from '../../.vitepress/scenario/data';
import { setupScenarioRuntime } from '../../.vitepress/scenario/runtime';
import {
  ScenarioAgreeCheckbox,
  ScenarioPriceInYuanInput,
} from './scenario-widgets';

setupScenarioRuntime();

const formRef = ref<InstanceType<typeof SchemaForm>>();
const values = ref<Record<string, any>>({
  code: 'SP17-0001',
  name: 'SP17 圆形连接器',
  type: 'conn',
  status: 'draft',
  features: ['custom'],
  stockWarn: 20,
  rating: 4,
  agree: false,
});
const changeLog = ref<string[]>([]);

const mode = ref<'create' | 'edit' | 'view'>('create');
const columns = ref(3);
const labelPosition = ref<'left' | 'right' | 'top'>('top');
const labelWidth = ref<string | number>('auto');
const itemGap = ref(24);
const underline = ref(false);
const disabled = ref(false);
const loading = ref(false);

const schema = computed<SchemaFormItem[]>(() => [
  /* ---------------------------- 文本与数值 ---------------------------- */
  {
    prop: 'code',
    label: '商品编码',
    type: 'text',
    required: true,
    copyable: true,
    rules: [
      {
        pattern: /^[A-Z]{2}\d{2}-\d{4}$/,
        message: '形如 SP17-0001',
        trigger: 'blur',
      },
    ],
    props: { clearable: true, maxlength: 12, showWordLimit: true },
  },
  {
    prop: 'name',
    label: '商品名称',
    type: 'text',
    required: true,
    // 多语言：值变成 { en: '', zh_cn: '' }，逐语言校验必填。
    translateConfig: { layout: 'inline' },
    span: columns.value >= 3 ? 8 : 12,
  },
  {
    prop: 'subtitle',
    label: '卖点副标题',
    type: 'text',
    placeholder: '单行文本',
    // 函数形态的 hidden：读取实时表单值。
    hidden: ({ values: current }) => !current.name,
    tip: '填了商品名称才会出现这个字段。',
  },
  {
    prop: 'remark',
    label: '内部备注',
    type: 'textarea',
    span: 24,
    props: { rows: 3, maxlength: 120, showWordLimit: true },
  },
  {
    prop: 'priceFen',
    // type 写成 number，但用 component 覆盖内置控件：输入元、存储分。
    label: '销售价（分）',
    type: 'number',
    component: {
      component: markRaw(ScenarioPriceInYuanInput),
      valueExtractor: (value: any) => Number(value ?? 0),
    },
    defaultValue: 0,
    tip: '当前值以「分」为单位，控件里看到的是「元」。',
  },
  {
    prop: 'stock',
    label: '库存',
    type: 'number',
    rules: [
      { required: true, message: '请输入库存', trigger: 'blur' },
      { type: 'number', min: 0, max: 99_999, message: '库存范围 0 ~ 99999' },
    ],
    props: { min: 0, precision: 0, controlsPosition: 'right' },
  },
  {
    prop: 'stockWarn',
    label: '预警库存',
    type: 'component',
    // 直接传组件对象：默认按 v-model:modelValue 绑定。
    component: markRaw(ElInput),
    props: { placeholder: '低于该值触发预警' },
  },
  /* ----------------------------- 选项类 ------------------------------ */
  {
    prop: 'type',
    label: '品类',
    type: 'radio',
    optionSource: 'dict',
    dictCode: 'goods_type',
    required: true,
  },
  {
    prop: 'status',
    label: '上架状态',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'goods_status',
    // 只读态下字典值渲染成带色 DictTag，而不是原始 code。
    readonly: mode.value === 'view',
    props: { clearable: true },
  },
  {
    prop: 'features',
    label: '销售属性',
    type: 'checkbox',
    options: [
      { label: '支持定制', value: 'custom' },
      { label: '含安装工具', value: 'tool' },
      { label: '可拆分销售', value: 'split' },
      { label: '危险品', value: 'danger' },
    ],
    span: 16,
  },
  {
    prop: 'unit',
    label: '计量单位',
    type: 'select',
    // options 的函数形态：按当前表单值返回不同候选。
    options: ({ values: current }) =>
      current.features?.includes('split')
        ? [
            { label: '个', value: 'piece' },
            { label: '包', value: 'pack' },
          ]
        : [
            { label: '个', value: 'piece' },
            { label: '套', value: 'set' },
          ],
    // 跨字段校验：validator 第四个参数是整张表单的值。
    rules: [
      {
        validator: (_rule, value, callback, all) => {
          if (value === 'set' && all.features?.includes('danger')) {
            callback(new Error('危险品不允许按套销售'));
            return;
          }
          callback();
        },
        trigger: 'change',
      },
    ],
  },
  {
    prop: 'categoryPath',
    label: '商品分类',
    type: 'cascader',
    options: [
      {
        label: '圆形连接器',
        value: 'round',
        children: [
          { label: 'SP17', value: 'sp17' },
          { label: 'SP21', value: 'sp21' },
        ],
      },
      {
        label: '线缆组件',
        value: 'cable',
        children: [
          { label: '成型线缆', value: 'moulded' },
          { label: '散件线材', value: 'bulk' },
        ],
      },
    ],
    props: {
      // 级联的 ElCascader 属性通过 props 透传。
      props: { checkStrictly: true, emitPath: false },
      filterable: true,
      clearable: true,
    },
  },
  {
    prop: 'region',
    label: '销售区域',
    type: 'cascader',
    options: scenarioRegions.map((region) => ({
      label: region.label,
      value: region.value,
      children: region.children?.map((country) => ({
        label: country.label,
        value: country.value,
        children: country.children,
      })),
    })),
    props: { props: { multiple: true, emitPath: false }, clearable: true },
    tip: '多选级联：值为叶子 value 的数组。',
  },
  {
    prop: 'supplierId',
    label: '主供应商',
    type: 'async-select',
    optionSource: 'api',
    apiOptions: {
      entityKey: 'supplier',
      labelKey: 'name',
      valueKey: 'id',
      subtitleKey: 'level',
      multiple: true,
      params: { region: '北美' },
    },
    rules: [
      {
        // 异步校验：模拟查询后端是否已被其他单据占用。
        asyncValidator: async (_rule, value) => {
          await new Promise((resolve) => setTimeout(resolve, 400));
          if (Array.isArray(value) && value.length > 2) {
            throw new Error('最多选择 2 个主供应商');
          }
        },
        trigger: 'change',
      },
    ],
    span: 12,
  },
  /* -------------------------- 日期与开关 ---------------------------- */
  {
    prop: 'onlineDate',
    label: '上架日期',
    type: 'date',
    props: { valueFormat: 'YYYY-MM-DD' },
  },
  {
    prop: 'auditTime',
    label: '审核时间',
    type: 'datetime',
    hideOnCreate: true,
    props: { valueFormat: 'YYYY-MM-DD HH:mm:ss' },
  },
  {
    prop: 'urgent',
    label: '加急',
    type: 'switch',
    props: { activeText: '是', inactiveText: '否' },
    // 函数形态的 disabled：只有新增时可以改这个标记。
    disabled: ({ mode: currentMode }) => currentMode !== 'create',
  },
  /* --------------------------- 上传与富文本 -------------------------- */
  {
    prop: 'pictures',
    label: '商品图集',
    type: 'picture',
    span: 12,
    props: { maxCount: 3, width: 84, height: 84, accept: ['image/*'] },
  },
  {
    prop: 'files',
    label: '规格附件',
    type: 'file',
    span: 12,
    props: { maxCount: 2, maxSize: 10, accept: ['.pdf', '.xlsx'] },
  },
  {
    prop: 'manual',
    // upload 与 file 都用 FileUpload，差别在只读态呈现方式。
    label: '说明书（upload）',
    type: 'upload',
    span: 12,
    props: { maxCount: 1, accept: ['.pdf'] },
  },
  {
    prop: 'description',
    label: '商品详情',
    type: 'rich-text',
    span: 24,
    props: { maxHeight: 200 },
    newRow: true,
  },
  /* ------------------------ 插槽与自定义组件 ------------------------- */
  {
    prop: 'rating',
    label: '推荐指数',
    type: 'slot',
    span: 8,
    tip: 'type: slot 时由外部同名插槽接管渲染。',
  },
  {
    prop: 'agree',
    label: '上架声明',
    type: 'component',
    span: 16,
    // 值属性不是 modelValue 时用对象形态声明协议。
    component: {
      component: markRaw(ScenarioAgreeCheckbox),
      modelProp: 'checked',
      updateEvent: 'update:checked',
    },
    // 函数形态的 required：已上架与预售才必须勾选。
    required: ({ values: current }) => ['on', 'pre'].includes(current.status),
    rules: [
      {
        validator: (_rule, value, callback) =>
          callback(value ? undefined : new Error('上架前需要确认参数真实性')),
        trigger: 'change',
      },
    ],
  },
  /* ----------------------------- 分组 ------------------------------ */
  {
    type: 'group',
    label: '单件重量',
    span: 8,
    description: '分组只有一个标签，值仍平铺在表单对象里。',
    children: [
      {
        prop: 'weightValue',
        label: '重量',
        type: 'number',
        props: { min: 0, precision: 3 },
      },
      {
        prop: 'weightUnit',
        label: '单位',
        type: 'select',
        optionSource: 'dict',
        dictCode: 'goods_unit',
      },
    ],
  },
  {
    type: 'group',
    label: '尺寸（长 / 宽 / 高）',
    span: 16,
    disabled: ({ values: current }) => !current.weightValue,
    tip: '整组 disabled：未填重量时三个输入框一起禁用。',
    children: [
      { prop: 'length', label: '长', type: 'number' },
      { prop: 'width', label: '宽', type: 'number' },
      { prop: 'height', label: '高', type: 'number' },
    ],
  },
]);

async function runValidate() {
  const ok = await formRef.value?.validate();
  ElMessage[ok ? 'success' : 'error'](ok ? '校验通过' : '存在校验失败的字段');
}
</script>

<template>
  <div class="scenario-schema">
    <div class="scenario-schema__panel">
      <ElRadioGroup v-model="mode" size="small">
        <ElRadioButton value="create">create</ElRadioButton>
        <ElRadioButton value="edit">edit</ElRadioButton>
        <ElRadioButton value="view">view</ElRadioButton>
      </ElRadioGroup>
      <ElRadioGroup v-model="labelPosition" size="small">
        <ElRadioButton value="top">top</ElRadioButton>
        <ElRadioButton value="left">left</ElRadioButton>
        <ElRadioButton value="right">right</ElRadioButton>
      </ElRadioGroup>
      <span class="scenario-schema__field">
        columns
        <ElSlider
          v-model="columns"
          :min="1"
          :max="4"
          :step="1"
          show-stops
          class="w-28"
        />
      </span>
      <span class="scenario-schema__field">
        labelWidth
        <ElRadioGroup v-model="labelWidth" size="small">
          <ElRadioButton value="auto">auto</ElRadioButton>
          <ElRadioButton :value="110">110</ElRadioButton>
        </ElRadioGroup>
      </span>
      <span class="scenario-schema__field">
        itemGap <ElInput v-model="itemGap" type="number" style="width: 76px" />
      </span>
      <ElSwitch v-model="underline" size="small" /> 下划线风格
      <ElSwitch v-model="disabled" size="small" /> 整体禁用
      <ElSwitch v-model="loading" size="small" /> 整体加载
    </div>

    <div class="scenario-schema__body">
      <SchemaForm
        ref="formRef"
        v-model="values"
        :schema="schema"
        :mode="mode"
        :columns="columns"
        :label-position="labelPosition"
        :label-width="labelWidth"
        :item-gap="Number(itemGap)"
        :underline="underline"
        :disabled="disabled"
        :loading="loading"
        @field-change="
          (field, value) => {
            changeLog.unshift(`${field.prop} = ${JSON.stringify(value)}`);
            changeLog.splice(6, changeLog.length);
          }
        "
      >
        <template #rating="{ value, disabled: off, updateValue }">
          <ElRate
            :model-value="Number(value ?? 0)"
            :disabled="off"
            @update:model-value="updateValue"
          />
        </template>
      </SchemaForm>
    </div>

    <div class="scenario-schema__row">
      <ElButton size="small" type="primary" @click="runValidate"
        >validate()</ElButton
      >
      <ElButton
        size="small"
        @click="ElMessage.success(JSON.stringify(formRef?.getValues()))"
      >
        getValues()
      </ElButton>
      <ElButton size="small" @click="formRef?.resetFields()"
        >resetFields()</ElButton
      >
      <ElButton size="small" @click="formRef?.clearValidate()"
        >clearValidate()</ElButton
      >
      <span class="scenario-schema__log">
        最近变更：<code>{{ changeLog.join(' · ') || '（无）' }}</code>
      </span>
    </div>

    <pre class="scenario-schema__values">{{
      JSON.stringify(values, null, 2)
    }}</pre>
  </div>
</template>

<style scoped>
.scenario-schema__panel {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  padding: 12px;
  margin-bottom: 16px;
  font-size: 13px;
  background: var(--el-fill-color-lighter, #fafafa);
  border-radius: 8px;
}

.scenario-schema__field {
  display: inline-flex;
  gap: 8px;
  align-items: center;
}

.scenario-schema__body {
  padding: 16px 12px;
  border: 1px solid var(--el-border-color-lighter, #e5e7eb);
  border-radius: 8px;
}

.scenario-schema__row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-top: 12px;
  font-size: 13px;
}

.scenario-schema__log {
  color: var(--color-text-secondary, #6b7280);
}

.scenario-schema__values {
  max-height: 260px;
  padding: 10px 12px;
  margin-top: 12px;
  overflow: auto;
  font-size: 12px;
  background: var(--el-fill-color-light, #f5f7fa);
  border-radius: 6px;
}
</style>
