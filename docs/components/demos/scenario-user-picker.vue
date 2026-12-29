<script setup lang="ts">
import type { AsyncSelectDataFetcher, DialogListColumn } from 'disguise-ui';

import { ref } from 'vue';

import { ElButton, ElMessage, ElSwitch, ElTag } from 'element-plus';
import { AsyncSelect, DialogList } from 'disguise-ui';

import {
  fetchScenarioAttributeOptions,
  fetchScenarioSuppliers,
  scenarioSuppliers,
} from '../../.vitepress/scenario/data';
import { setupScenarioRuntime } from '../../.vitepress/scenario/runtime';

setupScenarioRuntime();

/** 选项里的 flag 会渲染成标签左侧的小图标，这里用内联 SVG 避免外部依赖。 */
function flag(text: string, color: string) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="15"><rect width="22" height="15" rx="2" fill="${color}"/><text x="11" y="11" font-size="9" text-anchor="middle" fill="#fff" font-family="sans-serif">${text}</text></svg>`,
  )}`;
}

const localOptions = [
  {
    label: '美国仓',
    value: 'us',
    subtitle: 'US · 洛杉矶',
    flag: flag('US', '#1f3a8a'),
  },
  {
    label: '德国仓',
    value: 'de',
    subtitle: 'DE · 汉堡',
    flag: flag('DE', '#b02a2a'),
  },
  {
    label: '日本仓',
    value: 'jp',
    subtitle: 'JP · 大阪',
    flag: flag('JP', '#2f6fed'),
  },
];

const selectRef = ref<InstanceType<typeof AsyncSelect>>();
const multiIds = ref<Array<number | string>>([3, 9]);
const singleId = ref<number | string | null>(12);
const echoId = ref<number | string | null>(21);
const perPage = ref(3);
const disabled = ref(false);
const warehouse = ref<number | string | null>('de');
const brand = ref<number | string | null>('SP');
const lastChange = ref('');

/** 自定义 fetcher：按 keyword / page / selectedValues 取数。 */
const supplierFetcher: AsyncSelectDataFetcher = async (params) => {
  lastChange.value = `fetcher(page=${params.page}, keyword=${params.keyword ?? ''}, selectedValues=${
    params.selectedValues?.join(',') ?? ''
  })`;
  return fetchScenarioAttributeOptions(params);
};

const dialogColumns: DialogListColumn[] = [
  {
    title: '供应商名称',
    dataKey: 'name',
    key: 'name',
    width: 220,
    search: { type: 'text', placeholder: '支持模糊匹配' },
  },
  {
    title: '等级',
    dataKey: 'level',
    key: 'level',
    width: 90,
    search: {
      type: 'select',
      options: [
        { label: '战略', value: '战略' },
        { label: '核心', value: '核心' },
        { label: '常规', value: '常规' },
      ],
    },
  },
  { title: '地区', dataKey: 'region', key: 'region', width: 90 },
  { title: '联系人', dataKey: 'contact', key: 'contact', width: 100 },
  { title: '电话', dataKey: 'phone', key: 'phone', width: 130 },
  { title: '结算方式', dataKey: 'settle', key: 'settle', width: 120 },
];

const dialogVisible = ref(false);
const dialogIds = ref<Array<number | string>>([2, 5]);
const singleDialogVisible = ref(false);
const singleDialogId = ref<number | string | null>(7);
const useFilterParams = ref(true);

const filterParams = { level: '战略' };

function onDialogConfirm(rows: Record<string, any>[]) {
  ElMessage.success(
    `已确认 ${rows.length} 个供应商：${rows.map((r) => r.name).join('、')}`,
  );
}

function showAllItems() {
  const items = selectRef.value?.allItems ?? [];
  ElMessage.info(
    items.length
      ? `已加载 ${items.length} 条：${items
          .slice(0, 4)
          .map((i: any) => i.name)
          .join('、')}…`
      : '尚未加载任何选项',
  );
}
</script>

<template>
  <div class="scenario-picker">
    <h4 class="scenario-picker__sub">滚动翻页 + 关键字 + 回显</h4>
    <p class="scenario-picker__desc">
      <code>perPage</code> 调成 3
      后，下拉里滚到底会追加下一页并在底部显示加载条；
      输入关键字走远程搜索（<code>keyword</code>）。组件在回显已选值时会带上
      <code>selectedValues</code>
      再次取数，因此后端应支持「按值过滤」，而不是返回全量列表。
    </p>

    <div class="scenario-picker__row">
      <AsyncSelect
        ref="selectRef"
        v-model="multiIds"
        class="scenario-picker__control"
        :fetcher="supplierFetcher"
        :per-page="perPage"
        :disabled="disabled"
        multiple
        collapse-tags
        collapse-tags-tooltip
        :max-collapse-tags="2"
        label-key="name"
        value-key="id"
        subtitle-key="level"
        placeholder="多选 + 折叠标签"
        @change="
          (value, rows) => {
            lastChange = `change → ${JSON.stringify(value)} / ${rows.length} 行`;
          }
        "
      />
      <ElButton size="small" @click="perPage = perPage === 3 ? 10 : 3">
        perPage={{ perPage }}
      </ElButton>
      <ElButton size="small" @click="selectRef?.reload()">reload()</ElButton>
      <ElButton size="small" @click="showAllItems">allItems</ElButton>
      <ElSwitch v-model="disabled" size="small" /> 禁用
    </div>

    <div class="scenario-picker__row">
      <AsyncSelect
        v-model="singleId"
        class="scenario-picker__control"
        :fetcher="fetchScenarioAttributeOptions"
        label-key="name"
        value-key="id"
        subtitle-key="level"
        placeholder="单选"
      />
      <AsyncSelect
        v-model="echoId"
        class="scenario-picker__control"
        :fetcher="fetchScenarioAttributeOptions"
        :per-page="3"
        :columns="dialogColumns"
        dialog-title="从列表中选择供应商"
        label-key="name"
        value-key="id"
        subtitle-key="level"
        placeholder="带弹窗选择按钮（传了 columns 才出现）"
      />
      <span class="scenario-picker__note">{{ lastChange }}</span>
    </div>

    <h4 class="scenario-picker__sub">本地选项与字典选项</h4>
    <p class="scenario-picker__desc">
      传 <code>options</code> 时不启用异步加载，<code>label</code> /
      <code>value</code> 直接生效，<code>flag</code> 渲染成图标、<code
        >subtitle</code
      >
      需要同时指定 <code>subtitle-key</code>；传
      <code>dict-code</code> 时选项来自 <code>fetchAllDictData</code> 的缓存。
    </p>
    <div class="scenario-picker__row">
      <AsyncSelect
        v-model="warehouse"
        class="scenario-picker__control"
        :options="localOptions"
        subtitle-key="subtitle"
        placeholder="本地选项"
      />
      <AsyncSelect
        v-model="brand"
        class="scenario-picker__control"
        dict-code="goods_brand"
        placeholder="字典选项（goods_brand）"
        clearable
      />
    </div>

    <h4 class="scenario-picker__sub">DialogList 独立使用</h4>
    <p class="scenario-picker__desc">
      列上的 <code>search</code> 元数据会生成弹窗内搜索表单；<code
        >filter-params</code
      >
      与搜索值合并后作为 <code>params</code> 交给
      <code>fetcher</code>（同名时搜索值覆盖）。
      <code>multiple=false</code> 时是单选，确认回传单个 key。
    </p>
    <div class="scenario-picker__row">
      <ElButton size="small" type="primary" @click="dialogVisible = true">
        多选供应商（当前 {{ dialogIds.length }} 项）
      </ElButton>
      <ElButton size="small" @click="singleDialogVisible = true">
        单选供应商（当前 {{ singleDialogId ?? '无' }}）
      </ElButton>
      <ElSwitch v-model="useFilterParams" size="small" />
      <span class="scenario-picker__note">
        filterParams =
        {{ useFilterParams ? JSON.stringify(filterParams) : '（空）' }}
      </span>
      <ElTag size="small" type="info"
        >共 {{ scenarioSuppliers.length }} 条数据</ElTag
      >
    </div>

    <DialogList
      v-model:visible="dialogVisible"
      v-model="dialogIds"
      :fetcher="fetchScenarioSuppliers"
      :columns="dialogColumns"
      :per-page="8"
      :table-height="320"
      :filter-params="useFilterParams ? filterParams : {}"
      dialog-title="选择供应商（多选）"
      @confirm="onDialogConfirm"
    />

    <DialogList
      v-model:visible="singleDialogVisible"
      v-model="singleDialogId"
      :fetcher="fetchScenarioSuppliers"
      :columns="dialogColumns"
      :multiple="false"
      :per-page="8"
      :table-height="300"
      dialog-title="选择供应商（单选）"
      @confirm="onDialogConfirm"
    />
  </div>
</template>

<style scoped>
.scenario-picker__sub {
  margin: 0 0 6px;
  font-size: 15px;
}

.scenario-picker__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-picker__row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  margin-bottom: 16px;
}

.scenario-picker__control {
  width: 280px;
}

.scenario-picker__note {
  font-size: 12px;
  color: var(--color-text-secondary, #6b7280);
}
</style>
