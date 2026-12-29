<script setup lang="ts">
import type { ColumnsItem, TableEntityExpose } from 'disguise-ui';

import { computed, ref } from 'vue';

import { ElButton, ElMessage, ElTag } from 'element-plus';
import { TableEntity } from 'disguise-ui';

import { scenarioProducts } from '../../.vitepress/scenario/data';

const columns: ColumnsItem[] = [
  { title: '商品编码', dataKey: 'code', key: 'code', width: 140 },
  { title: '商品名称', dataKey: 'name', key: 'name', width: 280 },
  {
    title: '品类',
    dataKey: 'type',
    key: 'type',
    width: 110,
    type: 'dict',
    dictCode: 'goods_type',
  },
  {
    title: '单价',
    dataKey: 'price',
    key: 'price',
    width: 130,
    type: 'price',
    // 函数形态的 cellProps：按当前行返回不同配置。
    cellProps: ({ row }) => ({
      oldPrice: row.oldPrice ? 'oldPrice' : undefined,
      unit: row.currency === 'USD' ? '$' : '¥',
    }),
    sortable: true,
  },
  {
    title: '图集',
    dataKey: 'pictures',
    key: 'pictures',
    width: 150,
    type: 'picture',
    maxPreviewCount: 2,
  },
  {
    title: '技术参数',
    dataKey: 'attrs',
    key: 'attrs',
    width: 200,
    type: 'listExpand',
    cellProps: { labelKey: 'name', max: 2, unit: '项参数' },
  },
  {
    title: '创建时间',
    dataKey: 'createTime',
    key: 'createTime',
    width: 170,
    valueType: 'datetime',
  },
];

const rows = computed(() => scenarioProducts.slice(0, 16));

const tableRef = ref<TableEntityExpose>();
const selectedKeys = ref<any[]>([2, 5]);
const selectedCount = ref(0);

const multiple = ref(true);

function reloadSelectionCount() {
  selectedCount.value = tableRef.value?.getSelectedCount() ?? 0;
}

function showSelected() {
  const rows2 = tableRef.value?.getSelectedRows() ?? [];
  ElMessage.success(
    rows2.length
      ? `已选 ${rows2.length} 行：${rows2.map((row) => row.code).join('、')}`
      : '当前没有勾选行',
  );
}

function selectFirstThree() {
  tableRef.value?.setSelectedKeys(multiple.value ? [1, 2, 3] : [4]);
  ElMessage.info('已通过 setSelectedKeys 受控设置勾选项');
}

function clearSelection() {
  tableRef.value?.clearSelection();
  selectedKeys.value = [];
}
</script>

<template>
  <div class="scenario-table-states">
    <TableEntity
      ref="tableRef"
      :columns="columns"
      :data="rows"
      :height="400"
      :per_page="8"
      :multiple="multiple"
      :selectable="true"
      :show-column-settings="true"
      :resizable="true"
      :min-column-width="90"
      storage-key="scenario-table-states"
      :selected-keys="selectedKeys"
      @update:selected-keys="
        (keys) => {
          selectedKeys = keys;
          reloadSelectionCount();
        }
      "
    >
      <template #buttons>
        <div class="scenario-table-states__toolbar">
          <ElButton size="small" @click="showSelected">
            读取已选（{{ selectedCount }}）
          </ElButton>
          <ElButton size="small" @click="selectFirstThree">
            受控设置已选
          </ElButton>
          <ElButton size="small" @click="clearSelection">清空已选</ElButton>
          <ElButton size="small" text @click="multiple = !multiple">
            当前{{ multiple ? '多选' : '单选' }}，点击切换
          </ElButton>
        </div>
      </template>

      <template #nameCol="{ row }">
        <span class="scenario-table-states__name">{{ row.name }}</span>
        <ElTag v-if="row.stock === 0" size="small" type="danger">缺货</ElTag>
      </template>
    </TableEntity>
    <p class="scenario-table-states__tip">
      勾选几行、拖动列宽、在「列设置」里隐藏或调整列，然后刷新页面：这些偏好会按
      <code>storage-key</code>
      恢复到本表。单选模式下没有表头全选，勾选列只在悬停或已选时显示控件、否则显示序号。
    </p>
  </div>
</template>

<style scoped>
.scenario-table-states__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.scenario-table-states__name {
  margin-right: 6px;
}

.scenario-table-states__tip {
  margin-top: 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}
</style>
