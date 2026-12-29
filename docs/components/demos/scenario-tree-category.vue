<script setup lang="ts">
import type {
  ColumnsItem,
  TableEntityRowKey,
  TableEntityRowSortPayload,
} from 'disguise-ui';

import { computed, ref } from 'vue';

import { ElButton, ElMessage, ElTag } from 'element-plus';
import { TableEntity } from 'disguise-ui';

import {
  applyScenarioRowSort,
  scenarioCategories,
} from '../../.vitepress/scenario/data';

const columns: ColumnsItem[] = [
  { title: '分类名称', dataKey: 'name', key: 'name', width: 240 },
  { title: '分类编码', dataKey: 'code', key: 'code', width: 140 },
  {
    title: '状态',
    dataKey: 'status',
    key: 'status',
    type: 'dict',
    dictCode: 'goods_status',
    width: 110,
  },
  { title: '同级排序', dataKey: 'sort', key: 'sort', width: 100 },
  { title: '子分类', dataKey: 'childCount', key: 'childCount', width: 120 },
];

/** 树数据放进 ref，拖拽排序回写后表格才会重渲染。 */
const tree = ref<Record<string, any>[]>(structuredClone(scenarioCategories));

const expandedKeys = ref<TableEntityRowKey[]>([100]);
const branchKeys = computed(() =>
  tree.value.filter((node) => node.children?.length).map((node) => node.id),
);
const lastExpandEvent = ref('');

function expandAll() {
  expandedKeys.value = [...branchKeys.value];
}

function collapseAll() {
  expandedKeys.value = [];
}

function handleRowSort(payload: TableEntityRowSortPayload) {
  applyScenarioRowSort(tree.value, payload);
  ElMessage.success(
    payload.parentRowKey === null
      ? `根节点内已重排：第 ${payload.oldIndex + 1} → ${payload.newIndex + 1}`
      : `子节点已在父级 ${String(payload.parentRowKey)} 内重排`,
  );
}

/* -------- 自定义 children 字段：子节点挂在 subs 上 -------- */

const deptColumns: ColumnsItem[] = [
  { title: '部门', dataKey: 'name', key: 'name', width: 240 },
  { title: '负责人', dataKey: 'owner', key: 'owner', width: 120 },
  { title: '人数', dataKey: 'headcount', key: 'headcount', width: 90 },
];

const deptTree = ref<Record<string, any>[]>([
  {
    id: 'd1',
    name: '连接器事业部',
    owner: '郭静',
    headcount: 86,
    subs: [
      { id: 'd11', name: '研发部', owner: '程成', headcount: 42 },
      { id: 'd12', name: '品质部', owner: '李维', headcount: 18 },
      {
        id: 'd13',
        name: '售前支持',
        owner: '王岩',
        headcount: 12,
        subs: [
          { id: 'd131', name: '选型组', owner: '周敏', headcount: 6 },
          { id: 'd132', name: '报价组', owner: '陈晨', headcount: 6 },
        ],
      },
    ],
  },
  {
    id: 'd2',
    name: '供应链中心',
    owner: '赵磊',
    headcount: 54,
    subs: [
      { id: 'd21', name: '采购部', owner: '孙倩', headcount: 22 },
      { id: 'd22', name: '仓储部', owner: '吴凯', headcount: 32 },
    ],
  },
]);

const deptExpandedKeys = ref<TableEntityRowKey[]>(['d1']);
</script>

<template>
  <div class="scenario-tree">
    <p class="scenario-tree__desc">
      <code>tree</code> 打开树形渲染，展开箭头默认落在第一列、可用
      <code>expandColumnKey</code> 指定，缩进距离用
      <code>indentSize</code> 调整。
    </p>

    <div class="scenario-tree__toolbar">
      <ElButton size="small" @click="expandAll">展开全部</ElButton>
      <ElButton size="small" @click="collapseAll">收起全部</ElButton>
      <span class="scenario-tree__label">
        受控展开（<code>v-model:expanded-row-keys</code>）
      </span>
      <span class="scenario-tree__event">
        最近一次展开事件：<code>{{ lastExpandEvent || '（无）' }}</code>
      </span>
    </div>

    <TableEntity
      :columns="columns"
      :data="tree"
      :height="320"
      :show-pagination="false"
      tree
      expand-column-key="name"
      :indent-size="20"
      :icon-size="14"
      :expanded-row-keys="expandedKeys"
      :row-draggable="true"
      :row-drag-disabled="(row) => row.code === 'CAT-UNCAT'"
      :actions="['edit', 'delete']"
      @update:expanded-row-keys="expandedKeys = $event"
      @row-expand="
        (payload) => {
          lastExpandEvent = `${payload.rowData.name} ${payload.expanded ? '展开' : '折叠'}`;
        }
      "
      @row-sort="handleRowSort"
      @handle-action="
        ({ action, row }) => ElMessage.info(`${action}: ${row.name}`)
      "
    >
      <template #childCountCol="{ row }">
        <ElTag v-if="row.children?.length" size="small" type="info">
          {{ row.children.length }} 个
        </ElTag>
        <span v-else class="scenario-tree__leaf">末级</span>
      </template>
    </TableEntity>

    <p class="scenario-tree__tip">
      树形表格的拖拽只在同一父级内交换顺序，<code>@row-sort</code> 的
      <code>parentRowKey</code> 指明属于哪一层（根层为 <code>null</code>），
      <code>rows</code> 是该层重排后的数组。<code>rowDragDisabled</code>
      命中的行（这里禁用「待归类」）既不能拖动，也不能作为落点。
    </p>

    <h4 class="scenario-tree__sub">子节点字段不叫 children</h4>
    <p class="scenario-tree__desc">
      接口返回的子节点数组叫 <code>subs</code> 时给
      <code>tree-children-key</code>
      即可，组件内部会换算成渲染需要的结构，行数据本身不会被改写。
    </p>
    <TableEntity
      :columns="deptColumns"
      :data="deptTree"
      :height="280"
      :show-pagination="false"
      tree
      tree-children-key="subs"
      expand-column-key="name"
      :indent-size="22"
      :expanded-row-keys="deptExpandedKeys"
      :show-actions="false"
      @update:expanded-row-keys="deptExpandedKeys = $event"
    />
  </div>
</template>

<style scoped>
.scenario-tree__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-tree__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 10px;
  font-size: 13px;
}

.scenario-tree__label {
  margin-left: auto;
}

.scenario-tree__event {
  color: var(--color-text-secondary, #6b7280);
}

.scenario-tree__leaf {
  font-size: 12px;
  color: var(--color-text-secondary, #9ca3af);
}

.scenario-tree__tip {
  margin: 12px 0 24px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-tree__sub {
  padding-top: 16px;
  margin: 0 0 8px;
  font-size: 15px;
  border-top: 1px dashed var(--el-border-color-lighter, #e5e7eb);
}
</style>
