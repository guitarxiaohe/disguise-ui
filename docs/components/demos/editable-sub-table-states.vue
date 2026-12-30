<script setup lang="ts">
import type { EntityDefinition, SchemaFormItem } from 'disguise-ui';

import { ref } from 'vue';

import { ElButton, ElSwitch } from 'element-plus';
import { paginateLocally, registerEntity, SchemaForm } from 'disguise-ui';

const parts = Array.from({ length: 9 }, (_, index) => ({
  id: index + 1,
  code: `P-${String(index + 1).padStart(3, '0')}`,
  name: ['主轴', '凸轮', '顶针', '导轮', '刀座'][index % 5],
}));

registerEntity({
  columns: [
    { title: '零件', dataKey: 'name', key: 'name', width: 160 },
    { title: '编号', dataKey: 'code', key: 'code', width: 110 },
  ],
  key: 'sub-part',
  labelKey: 'name',
  valueKey: 'id',
  fetch: async (params) => paginateLocally(parts, params, ['name', 'code']),
} satisfies EntityDefinition);

/** 委外行才要求工序：行级条件写进 required 回调 */
const schema: SchemaFormItem[] = [
  {
    columns: [
      {
        dictCode: 'sys_status',
        label: '行状态',
        prop: 'lineStatus',
        type: 'select',
        width: 120,
      },
      {
        entityKey: 'sub-part',
        label: '零件',
        prop: 'partId',
        required: true,
        type: 'async-select',
        width: 180,
      },
      {
        dictCode: 'sys_job',
        label: '工序',
        prop: 'processType',
        required: (row: any) => row.outsourced === '1',
        type: 'select',
        width: 140,
      },
      {
        label: '委外',
        props: { activeValue: '1', inactiveValue: '0' },
        prop: 'outsourced',
        type: 'switch',
        width: 90,
      },
      {
        // 上限由 maxRows 控制，达到上限后新增按钮自动收起
        label: '交期',
        prop: 'dueDate',
        type: 'date',
        width: 150,
      },
      {
        disabled: (row: any) => row.lineStatus === 'CLOSED',
        label: '备注',
        prop: 'remark',
        type: 'text',
      },
    ],
    defaultRow: () => ({ lineStatus: '1', outsourced: '0' }),
    label: '加工明细',
    maxRows: 4,
    prop: 'lines',
    props: { copyable: true, removable: true },
    type: 'array',
  },
];

const rows = ref<Record<string, any>>({
  lines: [
    {
      lineStatus: '1',
      partId: 2,
      outsourced: '1',
      processType: 'dev',
      dueDate: '2026-03-06',
      remark: '',
    },
    {
      lineStatus: '0',
      partId: 5,
      outsourced: '0',
      dueDate: '',
      remark: '已结案，备注不可改',
    },
  ],
});
const view = ref(true);
</script>

<template>
  <div class="states-toolbar">
    <ElSwitch v-model="view" active-text="查看态" inactive-text="编辑态" />
    <ElButton size="small" @click="rows = { lines: [] }">清空明细</ElButton>
  </div>
  <SchemaForm
    v-model="rows"
    :columns="1"
    :mode="view ? 'view' : 'edit'"
    :schema="schema"
  />
  <pre class="states-json">{{ JSON.stringify(rows.lines, null, 2) }}</pre>
</template>

<style scoped>
.states-toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
}

.states-json {
  padding: 12px;
  margin-top: 12px;
  overflow: auto;
  font-size: 12px;
  background: var(--el-fill-color-light);
  border-radius: 6px;
}
</style>
