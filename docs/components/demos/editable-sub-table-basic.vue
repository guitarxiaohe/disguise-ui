<script setup lang="ts">
import type { EntityDefinition, SchemaFormItem } from 'disguise-ui';

import { ref } from 'vue';

import { ElButton, ElMessage } from 'element-plus';
import { paginateLocally, registerEntity, SchemaForm } from 'disguise-ui';

const materials = Array.from({ length: 18 }, (_, index) => ({
  id: index + 1,
  code: `M-${String(index + 1).padStart(3, '0')}`,
  name: ['不锈钢外壳', '镀金端子', '防水胶圈', '注塑上盖', '铜排夹具'][
    index % 5
  ],
  unit: ['PCS', 'SET', 'KG'][index % 3],
}));

const entity: EntityDefinition = {
  columns: [
    { title: '物料名称', dataKey: 'name', key: 'name', width: 180 },
    { title: '物料编码', dataKey: 'code', key: 'code', width: 120 },
  ],
  dialogTitle: '选择物料',
  fetch: async (params) => paginateLocally(materials, params, ['name', 'code']),
  key: 'sub-material',
  labelKey: 'name',
  valueKey: 'id',
};
registerEntity(entity);

const schema: SchemaFormItem[] = [
  { label: '订单号', prop: 'orderNo', type: 'text' },
  {
    columns: [
      {
        // 选一条物料，名称与单位自动带出，省去手填
        entityKey: 'sub-material',
        fill: { productName: 'name', unit: 'unit' },
        label: '物料',
        prop: 'materialId',
        required: true,
        type: 'async-select',
        width: 220,
      },
      { label: '商品名称', prop: 'productName', type: 'text', width: 160 },
      {
        // 单位带出后仍可改，候选来自静态选项
        label: '单位',
        options: [
          { label: 'PCS', value: 'PCS' },
          { label: 'SET', value: 'SET' },
          { label: 'KG', value: 'KG' },
        ],
        prop: 'unit',
        type: 'select',
        width: 110,
      },
      {
        defaultValue: 1,
        label: '数量',
        props: { min: 0, precision: 0 },
        prop: 'qty',
        required: true,
        type: 'number',
        width: 120,
      },
      {
        label: '单价',
        props: { min: 0, precision: 2 },
        prop: 'price',
        type: 'number',
        width: 130,
      },
      {
        aggregate: 'sum',
        compute: (row: any) => Number(row.qty || 0) * Number(row.price || 0),
        label: '金额',
        precision: 2,
        type: 'computed',
        width: 120,
      },
      {
        dictCode: 'sys_job',
        label: '工序类型',
        prop: 'processType',
        type: 'select',
        width: 140,
      },
      { label: '备注', prop: 'remark', type: 'text' },
    ],
    defaultRow: () => ({ qty: 1 }),
    label: '明细行',
    minRows: 1,
    prop: 'items',
    props: { copyable: true },
    required: true,
    type: 'array',
  },
  { label: '备注', prop: 'memo', type: 'textarea' },
];

const values = ref<Record<string, any>>({
  orderNo: 'SO-2026-0182',
  items: [
    { materialId: 3, qty: 200, price: 1.35, processType: 'dev', remark: '' },
    { materialId: 7, qty: 40, price: 12.5, processType: 'design', remark: '' },
  ],
});
const formRef = ref<InstanceType<typeof SchemaForm>>();

async function submit() {
  const ok = await formRef.value?.validate();
  if (!ok) return;
  ElMessage.success(
    `提交 ${formRef.value?.getValues().items.length ?? 0} 行明细`,
  );
}
</script>

<template>
  <SchemaForm ref="formRef" v-model="values" :columns="1" :schema="schema" />
  <ElButton type="primary" @click="submit">校验并提交</ElButton>
  <ElButton @click="values = { orderNo: '', items: [] }">清空</ElButton>
  <pre class="demo-json">{{ JSON.stringify(values.items, null, 2) }}</pre>
</template>

<style scoped>
.demo-json {
  padding: 12px;
  margin-top: 12px;
  overflow: auto;
  font-size: 12px;
  background: var(--el-fill-color-light);
  border-radius: 6px;
}
</style>
