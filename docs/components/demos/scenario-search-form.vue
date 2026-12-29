<script setup lang="ts">
import type { SearchFormItem, SearchFormValues } from 'disguise-ui';

import { ref } from 'vue';

import {
  ElButton,
  ElDatePicker,
  ElMessage,
  ElSwitch,
  ElTag,
} from 'element-plus';
import { SearchForm } from 'disguise-ui';

import { setupScenarioRuntime } from '../../.vitepress/scenario/runtime';

setupScenarioRuntime();

const schema: SearchFormItem[] = [
  { prop: 'code', label: '商品编码', type: 'text' },
  { prop: 'name', label: '商品名称', type: 'text' },
  {
    prop: 'brand',
    label: '品牌',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'goods_brand',
  },
  {
    prop: 'type',
    label: '品类',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'goods_type',
  },
  {
    prop: 'status',
    label: '状态',
    type: 'select',
    optionSource: 'dict',
    dictCode: 'goods_status',
  },
  {
    prop: 'supplierId',
    label: '供应商',
    type: 'async-select',
    optionSource: 'api',
    apiOptions: { entityKey: 'supplier', labelKey: 'name', valueKey: 'id' },
  },
  {
    prop: 'region',
    label: '销售区域',
    type: 'cascader',
    options: [
      {
        label: '北美',
        value: 'na',
        children: [
          { label: '美国', value: 'us' },
          { label: '加拿大', value: 'ca' },
        ],
      },
      {
        label: '欧洲',
        value: 'eu',
        children: [
          { label: '德国', value: 'de' },
          { label: '法国', value: 'fr' },
        ],
      },
    ],
    props: { props: { checkStrictly: true, emitPath: false } },
  },
  { prop: 'onlineDate', label: '上架日期', type: 'date' },
  {
    prop: 'keyword',
    label: '关键字',
    type: 'text',
    hidden: ({ values }) => !values.name,
  },
  {
    prop: 'createTime',
    label: '创建时间',
    type: 'slot',
    // 分组：两个字段共用一个标签
  },
  {
    type: 'group',
    label: '价格区间',
    span: 12,
    children: [
      { prop: 'minPrice', label: '最低价', type: 'number' },
      { prop: 'maxPrice', label: '最高价', type: 'number' },
    ],
  },
];

const values = ref<SearchFormValues>({});
const values2 = ref<SearchFormValues>({ status: 'on' });
const lastEvent = ref('');
const showActions = ref(true);
const labelPosition = ref<'left' | 'top'>('left');
const searchRef = ref<InstanceType<typeof SearchForm>>();
const collapsedRows = ref(1);

function onSearch(next: SearchFormValues) {
  lastEvent.value = `search → ${JSON.stringify(next)}`;
}

function onReset(next: SearchFormValues) {
  lastEvent.value = `reset → ${JSON.stringify(next)}`;
}
</script>

<template>
  <div class="scenario-search">
    <p class="scenario-search__desc">
      SearchForm 是 SchemaForm 的搜索外壳：字段配置写法完全一致，额外负责
      <strong>列数</strong>、<strong>折叠</strong>、<strong>回车提交</strong> 和
      <strong>选择类控件改值即自动搜索</strong>。
    </p>

    <div class="scenario-search__panel">
      <span>
        <ElSwitch v-model="showActions" size="small" /> 内置按钮（showActions）
      </span>
      <span>
        <ElSwitch
          v-model="labelPosition"
          active-value="left"
          inactive-value="top"
          size="small"
        />
        标签在左侧
      </span>
      <span>collapsedRows = {{ collapsedRows }}</span>
      <ElButton
        size="small"
        @click="collapsedRows = collapsedRows === 1 ? 2 : 1"
      >
        切换
      </ElButton>
      <span class="scenario-search__event">{{
        lastEvent || '（尚未触发 search / reset）'
      }}</span>
    </div>

    <SearchForm
      ref="searchRef"
      v-model="values"
      :schema="schema"
      :columns="4"
      :collapsed-rows="collapsedRows"
      :label-position="labelPosition"
      :label-width="labelPosition === 'left' ? 90 : 'auto'"
      label-align="right"
      :show-actions="showActions"
      @search="onSearch"
      @reset="onReset"
    >
      <template #createTime="{ value, updateValue }">
        <ElDatePicker
          :model-value="value"
          type="daterange"
          value-format="YYYY-MM-DD"
          start-placeholder="开始"
          end-placeholder="结束"
          unlink-panels
          style="width: 100%"
          @update:model-value="updateValue"
        />
      </template>
    </SearchForm>

    <p class="scenario-search__tip">
      字段数超过 <code>columns × collapsedRows</code> 时出现「展开 / 收起」；把
      <code>showActions</code>
      关掉后不再折叠，按钮交给外部——配合组件实例上暴露的 <code>search()</code> /
      <code>reset()</code> / <code>getValues()</code> /
      <code>validate()</code> 四个方法即可。在输入框里按回车等同于点击搜索。
    </p>

    <div class="scenario-search__row">
      <SearchForm
        v-model="values2"
        :schema="[
          { prop: 'name', label: '名称', type: 'text' },
          {
            prop: 'status',
            label: '状态',
            type: 'select',
            optionSource: 'dict',
            dictCode: 'goods_status',
          },
        ]"
        :columns="2"
        :show-actions="false"
        label-width="60"
      />
      <ElButton size="small" type="primary" @click="searchRef?.search()">
        外部触发搜索
      </ElButton>
      <ElButton size="small" @click="searchRef?.reset()">外部触发重置</ElButton>
      <ElButton
        size="small"
        @click="ElMessage.success(JSON.stringify(searchRef?.getValues() ?? {}))"
      >
        getValues()
      </ElButton>
      <ElTag size="small" type="info">上方第二个表单没有内置按钮</ElTag>
    </div>
  </div>
</template>

<style scoped>
.scenario-search__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-search__panel {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  padding: 10px 12px;
  margin-bottom: 12px;
  font-size: 13px;
  background: var(--el-fill-color-lighter, #fafafa);
  border-radius: 8px;
}

.scenario-search__event {
  margin-left: auto;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-search__tip {
  margin: 12px 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-search__row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  align-items: center;
  padding: 12px;
  border: 1px solid var(--el-border-color-lighter, #e5e7eb);
  border-radius: 8px;
}
</style>
