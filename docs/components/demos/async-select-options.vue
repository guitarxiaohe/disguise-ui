<script setup lang="ts">
import { ref } from 'vue';

import { ElSwitch } from 'element-plus';
import { AsyncSelect } from 'disguise-ui';

/** 选项里的 flag 会渲染成左侧小图标，这里用内联 SVG 避免外部依赖。 */
function flag(text: string, color: string) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="15"><rect width="22" height="15" rx="2" fill="${color}"/><text x="11" y="11" font-size="9" text-anchor="middle" fill="#fff" font-family="sans-serif">${text}</text></svg>`,
  )}`;
}

const warehouses = [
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

const warehouse = ref<string | null>('de');
const status = ref<string | null>(null);
const disabled = ref(false);
const lastChange = ref('');

// 本地 options 不走远程：subtitleKey 决定副标题字段，flag 固定读 item.flag。
function onChange(value: unknown, rows: Record<string, any>[]) {
  lastChange.value = `${String(value)} / ${rows.map((row) => row.label ?? row.value).join('、') || '无行数据'}`;
}
</script>

<template>
  <div style="display: flex; flex-wrap: wrap; gap: 16px; align-items: flex-end">
    <div style="width: 240px">
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        本地 options（图标 + 副标题）
      </p>
      <AsyncSelect
        v-model="warehouse"
        :options="warehouses"
        subtitle-key="subtitle"
        :disabled="disabled"
        @change="onChange"
      />
    </div>
    <div style="width: 220px">
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        dict-code 读缓存字典
      </p>
      <AsyncSelect
        v-model="status"
        dict-code="sys_status"
        :disabled="disabled"
      />
    </div>
    <div style="display: flex; align-items: center; gap: 8px; height: 32px">
      <ElSwitch v-model="disabled" size="small" />
      <span style="font-size: 13px; color: var(--el-text-color-secondary)">
        disabled
      </span>
    </div>
  </div>
  <p
    style="
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    "
  >
    当前值：仓库 {{ warehouse ?? '未选' }} / 状态
    {{ status ?? '未选' }}；@change 回传 {{ lastChange || '尚未触发' }}。传了
    <code>options</code> 就不会调用 <code>fetcher</code>，也没有滚动翻页。
  </p>
</template>
