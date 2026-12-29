<script setup lang="ts">
import type { AsyncSelectDataFetcher, DialogListColumn } from 'disguise-ui';

import { ref } from 'vue';

import { ElButton, ElMessage } from 'element-plus';
import { AsyncSelect, paginateLocally } from 'disguise-ui';

const suppliers = Array.from({ length: 26 }, (_, index) => ({
  id: index + 1,
  name: `${['宁波', '东莞', '苏州', '深圳', '温州', '台州'][index % 6]}连接器制造厂 ${index + 1}`,
  code: `SUP-${String(index + 1).padStart(3, '0')}`,
  region: ['华东', '华南', '华北'][index % 3],
}));

const requests = ref(0);
const lastParams = ref('');

// 下拉懒加载和弹窗分页共用这一个 fetcher：只返回当前页，total 是过滤后的总数。
const fetcher: AsyncSelectDataFetcher = async (params) => {
  requests.value += 1;
  lastParams.value = `page=${params.page} keyword=${params.keyword ?? '-'}`;
  // 回显时组件会带上还没加载到的选中值，接口应按值过滤而不是返回全量。
  const source = params.selectedValues?.length
    ? suppliers.filter((row) => params.selectedValues!.includes(row.id))
    : suppliers;
  return paginateLocally(source, params, ['name', 'code', 'region']);
};

const columns: DialogListColumn[] = [
  { title: '供应商', dataKey: 'name', key: 'name', width: 240 },
  { title: '编号', dataKey: 'code', key: 'code', width: 120 },
  { title: '区域', dataKey: 'region', key: 'region', width: 100 },
];

// 21 不在第一页（perPage 5），用来演示回显时按 selectedValues 补拉。
const single = ref<number | null>(21);
const multiple = ref<number[]>([3, 17]);
const selectRef = ref<InstanceType<typeof AsyncSelect>>();

function showLoaded() {
  ElMessage.info(
    `已加载 ${selectRef.value?.allItems?.length ?? 0} 条，共请求 ${requests.value} 次`,
  );
}
</script>

<template>
  <div style="display: flex; flex-wrap: wrap; gap: 16px">
    <div style="width: 300px">
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        单选 · 右侧按钮打开弹窗（初始值 21 不在第一页）
      </p>
      <AsyncSelect
        ref="selectRef"
        v-model="single"
        :fetcher="fetcher"
        :columns="columns"
        :per-page="5"
        dialog-title="选择供应商"
        placeholder="滚动翻页或输入关键字"
      />
    </div>
    <div style="width: 300px">
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        多选 · 标签可逐个删除（初始值 3 / 17）
      </p>
      <AsyncSelect
        v-model="multiple"
        multiple
        :fetcher="fetcher"
        :columns="columns"
        :per-page="5"
        dialog-title="选择供应商"
      />
    </div>
  </div>
  <div style="display: flex; gap: 8px; margin-top: 12px">
    <ElButton size="small" @click="selectRef?.reload()">
      reload() 重新拉第一页
    </ElButton>
    <ElButton size="small" @click="showLoaded">读取 allItems</ElButton>
  </div>
  <p
    style="
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    "
  >
    当前值：单选 {{ single ?? '未选' }} / 多选
    {{ JSON.stringify(multiple) }}；最近一次请求 {{ lastParams || '无' }}，累计
    {{ requests }} 次。展开下拉并滚到底才会追加下一页。
  </p>
</template>
