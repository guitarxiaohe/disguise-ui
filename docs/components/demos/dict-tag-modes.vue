<script setup lang="ts">
import { ref } from 'vue';

import { ElSelect, ElOption } from 'element-plus';
import { DictTag } from 'disguise-ui';

const status = ref<string | number>('1');
const statusOptions = [
  { label: '字符串 1（匹配「启用」）', value: '1' },
  { label: '数字 0（仍匹配「停用」）', value: 0 },
  { label: '9（字典里没有，回退原始值）', value: '9' },
  { label: '空值（显示 --）', value: '' },
];
</script>

<template>
  <div style="display: flex; gap: 16px; align-items: center; flex-wrap: wrap">
    <ElSelect v-model="status" style="width: 260px">
      <ElOption
        v-for="item in statusOptions"
        :key="String(item.value)"
        :label="item.label"
        :value="item.value"
      />
    </ElSelect>
    <DictTag dict-type="sys_status" :value="status" />
    <span style="font-size: 13px; color: var(--el-text-color-secondary)">
      ↑ 用 <code>dict-type</code>（<code>code</code> 的别名）取值
    </span>
  </div>

  <div
    style="
      display: flex;
      gap: 12px;
      align-items: center;
      flex-wrap: wrap;
      margin-top: 16px;
    "
  >
    <DictTag code="sys_job" value="dev" />
    <DictTag code="sys_job" value="ops" />
    <DictTag code="sys_job" value="unknown" />
    <DictTag code="sys_user_sex" :value="2" color="#7c3aed" />
    <DictTag code="sys_user_sex" :value="2" label="保密" color="info" />
  </div>

  <p
    style="
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    "
  >
    匹配按 <code>String(value)</code> 比较，所以数字 <code>2</code> 和字符串
    <code>'2'</code> 等价；字典里没有的
    <code>unknown</code> 直接显示原始值。色值优先
    <code>color</code>，其次字典项的 <code>color</code> /
    <code>cssClass</code>，既支持 <code>success</code>、<code>info</code>
    这类语义名，也支持任意 CSS 颜色。
  </p>
</template>
