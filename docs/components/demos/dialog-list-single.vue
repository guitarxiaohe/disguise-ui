<script setup lang="ts">
import { ref } from 'vue';

import { ElButton } from 'element-plus';
import { DialogList } from 'disguise-ui';
import type { DialogListColumn } from 'disguise-ui';

const visible = ref(false);
const owner = ref<number | null>(34);
const lastRows = ref<Record<string, any>[]>([]);

const rows = Array.from({ length: 42 }, (_, index) => ({
  id: index + 1,
  name: `工单-${String(index + 1).padStart(3, '0')}`,
  owner: `负责人${(index % 4) + 1}`,
  level: index % 3 === 0 ? 'urgent' : 'normal',
}));

const columns: DialogListColumn[] = [
  {
    title: '工单',
    dataKey: 'name',
    key: 'name',
    width: 160,
    search: { type: 'text', placeholder: '输入单号片段' },
  },
  { title: '负责人', dataKey: 'owner', key: 'owner', width: 140 },
];

async function fetcher({ page, per_page, params }: any) {
  const keyword = params?.name;
  const list = rows.filter(
    (row) =>
      row.level === params?.level && (!keyword || row.name.includes(keyword)),
  );
  const start = (page - 1) * per_page;
  return { items: list.slice(start, start + per_page), total: list.length };
}
</script>

<template>
  <ElButton type="primary" @click="visible = true">
    选择紧急工单（单选）
  </ElButton>
  <span style="margin-left: 12px; font-size: 13px">
    当前 ID：{{ owner ?? '未选' }}；上次确认拿到的行：{{
      lastRows.map((row) => row.name).join('、') || '无'
    }}
  </span>
  <DialogList
    v-model:visible="visible"
    v-model="owner"
    :multiple="false"
    :fetcher="fetcher"
    :columns="columns"
    :filter-params="{ level: 'urgent' }"
    :per-page="6"
    :table-height="300"
    dialog-title="选择紧急工单"
    @confirm="lastRows = $event"
  />
  <p
    style="
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    "
  >
    <code>multiple: false</code> 时表格变成单选，确认只回传一个 key。<code
      >filter-params</code
    >
    的 <code>level: 'urgent'</code> 每页都会带上，搜索框的值以同名键并入
    <code>params</code>；点「重置」后搜索值变成 <code>undefined</code>，不会覆盖
    <code>filter-params</code> 里的键。绑定的 34
    落在第二页，翻过去可以看到它仍是选中态。
  </p>
</template>
