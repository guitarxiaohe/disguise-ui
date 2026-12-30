<script setup lang="ts">
import type { SchemaFormItem } from 'disguise-ui';

import { onBeforeUnmount, ref } from 'vue';

import { ElButton, ElDatePicker, ElMessage, ElTag } from 'element-plus';
import { DrawerFormPage, useDrawerFormPage } from 'disguise-ui';

const schema: SchemaFormItem[] = [
  {
    type: 'group',
    label: '上架信息',
    anchor: true,
    description: '锚点分组在长抽屉顶部生成可点击的分区导航。',
    children: [
      {
        prop: 'applyNo',
        label: '申请单号',
        type: 'text',
        defaultValue: 'SQ-2026-0142',
        // 字段级 readonly 才渲染纯文本，copyable 在文本后补一个复制按钮。
        readonly: true,
        copyable: true,
      },
      {
        prop: 'name',
        label: '商品名称',
        type: 'text',
        required: true,
        translateConfig: { layout: 'inline' },
      },
      {
        prop: 'categoryId',
        label: '所属分类',
        type: 'async-select',
        required: true,
        optionSource: 'api',
        apiOptions: {
          entityKey: 'category',
          labelKey: 'name',
          valueKey: 'id',
          subtitleKey: 'code',
        },
        tip: '走 registerEntity 注册的实体：下拉分页 + 弹窗选择 + 回显补拉。',
      },
      {
        prop: 'applyDate',
        label: '期望上架日期',
        type: 'slot',
        required: true,
      },
      {
        prop: 'urgent',
        label: '加急',
        type: 'switch',
        span: 8,
      },
    ],
  },
  {
    type: 'group',
    label: '审核信息',
    anchor: true,
    children: [
      {
        prop: 'auditor',
        label: '审核人',
        type: 'async-select',
        optionSource: 'dict',
        dictCode: 'sys_job',
      },
      {
        prop: 'reason',
        label: '申请说明',
        type: 'textarea',
        span: 24,
        required: ({ values }) => Boolean(values.urgent),
        props: ({ values }) => ({
          maxlength: 200,
          showWordLimit: true,
          placeholder: values.urgent ? '加急需要说明原因' : '选填',
        }),
      },
    ],
  },
];

/* --------------------------- 组件形态（受控） --------------------------- */

const visible = ref(false);
const formValues = ref<Record<string, any>>({});
const mode = ref<'create' | 'edit' | 'view'>('create');
const submitting = ref(false);
const loading = ref(false);
const drawerRef = ref<InstanceType<typeof DrawerFormPage>>();
let detailTimer: ReturnType<typeof setTimeout> | undefined;

function open(modeName: 'create' | 'edit' | 'view') {
  mode.value = modeName;
  loading.value = true;
  visible.value = true;
  formValues.value =
    modeName === 'create'
      ? { urgent: false }
      : {
          applyNo: 'SQ-2026-0142',
          name: 'SP17 圆形连接器 4 芯',
          categoryId: 101,
          urgent: true,
          auditor: 'dev',
          reason: '客户样品需求，需在本周内完成上架。',
        };
  // 模拟详情接口：重开时先清掉上一次的回调，否则旧定时器会复位新的 loading
  clearTimeout(detailTimer);
  detailTimer = setTimeout(() => {
    detailTimer = undefined;
    loading.value = false;
  }, 500);
}

onBeforeUnmount(() => clearTimeout(detailTimer));

async function handleSubmit(values: Record<string, any>) {
  submitting.value = true;
  await new Promise((resolve) => setTimeout(resolve, 900));
  submitting.value = false;
  if (values.urgent && !values.reason) {
    ElMessage.error('校验绕过失败：加急必须填写原因，抽屉保持打开');
    return;
  }
  ElMessage.success(`已提交（${mode.value}），组件不会自动关闭，需自行收起`);
  // 提交成功后由调用方决定关闭时机
  visible.value = false;
}

async function runValidate() {
  const ok = await drawerRef.value?.validate();
  ElMessage[ok ? 'success' : 'error'](ok ? '校验通过' : '存在未通过校验的字段');
}

async function runSubmit() {
  const ok = await drawerRef.value?.submit();
  if (ok) ElMessage.info('已通过 ref.submit() 触发校验与 submit 事件');
}

/* ----------------------- Composable 形态（命令式） ----------------------- */

const [ApplyDrawer, applyApi] = useDrawerFormPage({
  title: '新建上架申请',
  schema,
  mode: 'create',
  size: '640px',
  normalColumns: 2,
  fullscreenColumns: 3,
  fullscreenButton: true,
  initialValues: { urgent: false },
  async onSubmit(values, api) {
    api.setState({ submitting: true });
    await new Promise((resolve) => setTimeout(resolve, 700));
    api.setState({ submitting: false });
    if (!values.name) {
      // 返回 false 时不关闭抽屉，也不清理已填内容
      ElMessage.error('商品名称不能为空，抽屉保持打开');
      return false;
    }
    ElMessage.success(`已提交 ${values.name}`);
    return true;
  },
  onOpenChange(isOpen) {
    ElMessage.info(`抽屉${isOpen ? '打开' : '关闭'}（onOpenChange）`);
  },
});
</script>

<template>
  <div class="scenario-drawer">
    <p class="scenario-drawer__desc">
      同一个抽屉有两种写法：下面这块是<strong>组件形态</strong>，显隐、表单值、模式全部受控；
      最后那块是 <code>useDrawerFormPage</code> <strong>命令式形态</strong>，由
      <code>api.open()</code> 携带一次性配置。
    </p>

    <div class="scenario-drawer__row">
      <ElButton type="primary" size="small" @click="open('create')"
        >新增申请</ElButton
      >
      <ElButton size="small" @click="open('edit')">编辑申请</ElButton>
      <ElButton size="small" @click="open('view')">查看申请</ElButton>
      <span class="scenario-drawer__sep" />
      <ElButton size="small" @click="runValidate">ref.validate()</ElButton>
      <ElButton size="small" @click="runSubmit">ref.submit()</ElButton>
      <ElButton
        size="small"
        @click="
          drawerRef?.resetFields();
          ElMessage.info('已 resetFields()');
        "
      >
        ref.resetFields()
      </ElButton>
      <ElButton size="small" @click="drawerRef?.toggleFullscreen()">
        ref.toggleFullscreen()
      </ElButton>
      <ElButton
        size="small"
        @click="
          formValues = { ...formValues, name: '脚本写入的名称', urgent: true };
          ElMessage.info('直接改 v-model:form-values 也会同步表单');
        "
      >
        外部写值
      </ElButton>
    </div>

    <DrawerFormPage
      ref="drawerRef"
      v-model="visible"
      v-model:form-values="formValues"
      :mode="mode"
      :schema="schema"
      :title="`${{ create: '新建', edit: '编辑', view: '查看' }[mode]}上架申请`"
      :status-text="mode === 'view' ? '只读预览' : '填写中'"
      size="720px"
      direction="rtl"
      :normal-columns="2"
      :fullscreen-columns="3"
      fullscreen-button
      :loading="loading"
      :submitting="submitting"
      :close-on-click-modal="false"
      cancel-text="放弃"
      submit-text="提交申请"
      :drawer-props="{ modal: true }"
      :schema-form-props="{ itemGap: 24, labelGap: 12, underline: false }"
      @submit="handleSubmit"
      @cancel="ElMessage.info('点击了取消/关闭（submitting 时禁止关闭）')"
      @open="ElMessage.info('抽屉已打开')"
    >
      <!-- 字段插槽：插槽名 = prop -->
      <template #applyDate="{ value, disabled, updateValue }">
        <ElDatePicker
          :model-value="value"
          type="date"
          value-format="YYYY-MM-DD"
          placeholder="选择日期"
          :disabled="disabled"
          style="width: 100%"
          @update:model-value="updateValue"
        />
      </template>

      <!-- 接管头部：拿到 fullscreen / title / toggleFullscreen 三个 slot props -->
      <template #header="{ fullscreen, toggleFullscreen: toggle, title }">
        <div class="scenario-drawer__header">
          <div>
            <span class="scenario-drawer__title">{{ title }}</span>
            <ElTag size="small" :type="mode === 'view' ? 'info' : 'primary'">
              {{ mode }}
            </ElTag>
          </div>
          <div class="scenario-drawer__header-actions">
            <ElButton size="small" text @click="toggle">
              {{ fullscreen ? '退出全屏' : '全屏' }}
            </ElButton>
            <ElButton size="small" text @click="visible = false">关闭</ElButton>
          </div>
        </div>
      </template>

      <!-- 表单之后的内容区 -->
      <div class="scenario-drawer__extra">
        <p>
          默认插槽渲染在表单下方、可随抽屉一起滚动：适合放审批记录、关联单据或提示卡片。
        </p>
        <pre>{{ JSON.stringify(formValues, null, 2) }}</pre>
      </div>

      <!-- 接管底部：slot props 提供 submit / cancel / submitting -->
      <template #footer="{ submit, cancel, submitting: pending }">
        <div class="scenario-drawer__footer">
          <ElButton :disabled="pending" @click="cancel">取消</ElButton>
          <ElButton :loading="pending" type="primary" @click="submit">
            提交（自定义 footer）
          </ElButton>
        </div>
      </template>
    </DrawerFormPage>

    <h4 class="scenario-drawer__sub">命令式：useDrawerFormPage</h4>
    <p class="scenario-drawer__desc">
      <code>api.open()</code> 每次传入本次的标题、模式与初始值，
      <code>api.setState()</code> 可在流程中改状态；<code>onSubmit</code> 返回
      <code>false</code> 时不关闭抽屉（<code>closeOnSubmit: false</code>
      可全局关掉自动关闭）。
    </p>
    <div class="scenario-drawer__row">
      <ElButton size="small" type="primary" @click="applyApi.open()">
        api.open()
      </ElButton>
      <ElButton
        size="small"
        @click="
          applyApi.open({
            mode: 'edit',
            title: '编辑上架申请',
            statusText: '编辑中',
            values: {
              applyNo: 'SQ-2026-0143',
              name: 'SP21 防水接头',
              urgent: false,
            },
          })
        "
      >
        api.open({ values })
      </ElButton>
      <ElButton
        size="small"
        @click="applyApi.setValues({ reason: '由 setValues 写入' })"
      >
        api.setValues()
      </ElButton>
      <ElButton size="small" @click="applyApi.setState({ disabled: true })">
        api.setState({ disabled })
      </ElButton>
      <ElButton size="small" @click="applyApi.setState({ disabled: false })">
        解除禁用
      </ElButton>
      <ElButton size="small" @click="applyApi.toggleFullscreen()"
        >全屏</ElButton
      >
    </div>
    <ApplyDrawer />
  </div>
</template>

<style scoped>
.scenario-drawer__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-drawer__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}

.scenario-drawer__sep {
  width: 1px;
  height: 18px;
  background: var(--el-border-color, #dcdfe6);
}

.scenario-drawer__sub {
  padding-top: 16px;
  margin: 16px 0 8px;
  font-size: 15px;
  border-top: 1px dashed var(--el-border-color-lighter, #e5e7eb);
}

.scenario-drawer__header {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
}

.scenario-drawer__title {
  margin-right: 8px;
  font-size: 16px;
  font-weight: 600;
}

.scenario-drawer__header-actions {
  display: flex;
  gap: 4px;
}

.scenario-drawer__extra {
  padding: 16px 20px;
  margin-top: 8px;
  font-size: 13px;
  background: var(--el-fill-color-lighter, #fafafa);
  border-radius: 8px;
}

.scenario-drawer__extra pre {
  max-height: 220px;
  padding: 10px 12px;
  overflow: auto;
  font-size: 12px;
  background: var(--el-bg-color, #fff);
  border-radius: 6px;
}

.scenario-drawer__footer {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}
</style>
