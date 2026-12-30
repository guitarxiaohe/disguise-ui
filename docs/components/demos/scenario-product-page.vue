<script setup lang="ts">
import type { CrudPageRecord, TableEntityRowSortPayload } from 'disguise-ui';

import { h, ref } from 'vue';

import { ArrowDown } from '@element-plus/icons-vue';
import { ElButton, ElDatePicker, ElMessage, ElRate, ElTag } from 'element-plus';
import { CrudPage, registerSchemaFormComponents } from 'disguise-ui';

import {
  applyScenarioRowSort,
  fetchScenarioProducts,
  parseScenarioImportFile,
  scenarioImportTargetFields,
  scenarioProducts,
  submitScenarioImport,
} from '../../.vitepress/scenario/data';
import { scenarioFields } from './scenario-fields';
import { ScenarioAgreeCheckbox } from './scenario-widgets';

// component 字段用注册名引用；值属性与更新事件不是默认的 modelValue 时需要声明协议。
registerSchemaFormComponents({
  ScenarioAgreeCheckbox: {
    component: ScenarioAgreeCheckbox,
    modelProp: 'checked',
    updateEvent: 'update:checked',
  },
});

const crudRef = ref<InstanceType<typeof CrudPage>>();
let nextId = scenarioProducts.length + 1;

function findIndex(row: CrudPageRecord) {
  return scenarioProducts.findIndex((item) => item.id === row.id);
}

function handleCreate(values: CrudPageRecord) {
  scenarioProducts.unshift({
    ...values,
    id: nextId++,
    categoryName: [...(values.categoryPath ?? [])].reverse().join(' / '),
    attrs: [],
    pictures: values.pictures ?? '',
    files: values.files ?? '',
    createBy: 'chenchen',
    createTime: new Date().toISOString().slice(0, 19).replace('T', ' '),
  });
  ElMessage.success(`已新增 ${values.name}（示例数据仅存在于当前会话）`);
}

function handleUpdate(values: CrudPageRecord, row: CrudPageRecord) {
  const index = findIndex(row);
  if (index < 0) return;
  scenarioProducts[index] = {
    ...scenarioProducts[index],
    ...values,
    categoryName: values.categoryPath
      ? [...values.categoryPath].reverse().join(' / ')
      : scenarioProducts[index].categoryName,
    updateTime: new Date().toISOString().slice(0, 19).replace('T', ' '),
  };
  ElMessage.success('已保存');
}

function handleDelete(row: CrudPageRecord) {
  const index = findIndex(row);
  if (index >= 0) scenarioProducts.splice(index, 1);
  ElMessage.success(`已删除 ${row.name}`);
}

function handleBatchDelete(rows: CrudPageRecord[]) {
  const ids = new Set(rows.map((row) => row.id));
  for (let index = scenarioProducts.length - 1; index >= 0; index -= 1) {
    if (ids.has(scenarioProducts[index].id)) scenarioProducts.splice(index, 1);
  }
  ElMessage.success(`已批量删除 ${rows.length} 条`);
}

/** 编辑 / 查看时从服务端补详情：抽屉先展示行数据，详情返回后覆盖。 */
async function resolveFormValues(mode: string, row?: CrudPageRecord) {
  if (!row || mode === 'create') return {};
  await new Promise((resolve) => setTimeout(resolve, 320));
  const detail = scenarioProducts.find((item) => item.id === row.id);
  return {
    ...detail,
    remark: detail?.remark || '（详情接口补充）暂无内部备注',
    weightValue: detail?.weight?.value,
    weightUnit: 'piece',
  };
}

function handleAction(payload: { action: string; row: CrudPageRecord }) {
  if (payload.action !== 'offline') return;
  const index = findIndex(payload.row);
  if (index < 0) return;
  // 行对象是数据源的引用，直接改它会绕过宿主的更新流程，这里整项替换
  const status = payload.row.status === 'on' ? 'off' : 'on';
  scenarioProducts[index] = { ...scenarioProducts[index], status };
  ElMessage.success(
    `${payload.row.name} 已切换为${status === 'on' ? '上架' : '下架'}`,
  );
}

function handleRowSort(payload: TableEntityRowSortPayload) {
  applyScenarioRowSort(scenarioProducts, payload);
  ElMessage.success(
    `已保存新的排序（第 ${payload.oldIndex + 1} → ${payload.newIndex + 1}）`,
  );
}

const importDialog = {
  title: '批量导入商品',
  templateUrl: '/goods/template',
  targetFields: scenarioImportTargetFields,
  parseFile: parseScenarioImportFile,
  submitImport: submitScenarioImport,
  accept: ['.xls', '.xlsx', '.csv'],
  maxSize: 10,
  tips: [
    '表格首行必须是表头，列名与模板保持一致。',
    '按「商品编码」判重，重复行导入失败并给出行号。',
    '单次不超过 5000 行；导入过程可关闭弹窗，后台会继续执行。',
  ],
};

// 工具栏追加按钮：label 形态回传 name，component 形态自行处理交互。
const pushToolbarActions = [
  { name: 'archive', label: '归档已下架' },
  {
    component: () =>
      h(
        ElButton,
        {
          onClick: () =>
            ElMessage.info('这是 pushToolbarActions 的 component 形态'),
        },
        () => '自定义按钮',
      ),
  },
];

function handleToolbarAction(name: string) {
  const rows = crudRef.value?.getSelectedRows() ?? [];
  if (name === 'archive') {
    const targets = rows.filter((row) => row.status === 'off');
    ElMessage.success(`已归档 ${targets.length} 条已下架商品`);
  }
}
</script>

<template>
  <CrudPage
    ref="crudRef"
    :fields="scenarioFields"
    :data="fetchScenarioProducts"
    :actions="['view', 'edit', 'copy', 'delete']"
    :permission-code="'goods'"
    :show-import="true"
    :show-export="true"
    :export-config="{
      url: '/goods/export',
      name: '商品列表.csv',
      includeSelectedIds: true,
      onExport: ({ rows, queryParams }) => ({
        scope: rows.length ? 'selected' : 'all',
        ...queryParams,
      }),
    }"
    :push-toolbar-actions="pushToolbarActions"
    :delete-confirm-text="(row) => `确认删除「${row.name}」？删除后不可恢复。`"
    :table-props="{
      height: 520,
      per_page: 8,
      storageKey: 'scenario-goods',
      showColumnSettings: true,
      resizable: true,
      rowDraggable: true,
      importDialog,
      pushActions: [
        {
          name: 'offline',
          label: '一键下架',
          type: 'warning',
          // 行级显隐：只有已上架的商品才出现这个按钮。
          show: (row) => row.status === 'on',
        },
      ],
    }"
    :search-form-props="{ columns: 4, collapsedRows: 1 }"
    :drawer-props="{ size: '860px', fullscreenColumns: 4 }"
    :resolve-form-values="resolveFormValues"
    :on-create="handleCreate"
    :on-update="handleUpdate"
    :on-delete="handleDelete"
    :on-batch-delete="handleBatchDelete"
    @action="handleAction"
    @row-sort="handleRowSort"
    @toolbar-action="handleToolbarAction"
  >
    <!-- 搜索区没有内置日期区间控件，用 slot 字段接一个 -->
    <template #createTime="{ value, updateValue }">
      <ElDatePicker
        :model-value="value"
        type="daterange"
        value-format="YYYY-MM-DD"
        start-placeholder="开始日期"
        end-placeholder="结束日期"
        unlink-panels
        style="width: 100%"
        @update:model-value="updateValue"
      />
    </template>

    <!-- type: 'slot' 字段：插槽名即 prop -->
    <template #rating="{ value, disabled, updateValue }">
      <ElRate
        :model-value="Number(value ?? 0)"
        :disabled="disabled"
        allow-half
        @update:model-value="updateValue"
      />
    </template>

    <!-- 列插槽接管渲染：{dataKey}Col -->
    <template #statusCol="{ row }">
      <ElTag
        size="small"
        :type="
          row.status === 'on'
            ? 'success'
            : row.status === 'draft'
              ? 'warning'
              : row.status === 'pre'
                ? 'primary'
                : 'info'
        "
      >
        {{
          { on: '已上架', off: '已下架', draft: '草稿', pre: '预售' }[
            row.status
          ] ?? row.status
        }}
      </ElTag>
      <span v-if="row.remark" class="scenario-remark-dot" title="有内部备注" />
    </template>
  </CrudPage>
</template>

<style scoped>
.scenario-remark-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-left: 6px;
  vertical-align: middle;
  background: var(--el-color-warning);
  border-radius: 50%;
}
</style>
