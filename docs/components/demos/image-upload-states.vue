<script setup lang="ts">
import { ref } from 'vue';

import { ElSwitch } from 'element-plus';
import { ImageUpload } from 'disguise-ui';

function swatch(color: string, label: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="56%" text-anchor="middle" fill="#fff" font-size="72" font-family="sans-serif">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const preset = ref(swatch('#409EFF', 'A'));
const onlyPng = ref('');
const small = ref(swatch('#67C23A', 'B'));
const disabled = ref(false);
</script>

<template>
  <div
    style="display: flex; gap: 32px; align-items: flex-start; flex-wrap: wrap"
  >
    <div>
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        已有 URL 直接回显
      </p>
      <ImageUpload v-model="preset" :disabled="disabled" />
    </div>
    <div>
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        只允许 PNG · 上限 1MB
      </p>
      <ImageUpload
        v-model="onlyPng"
        :accept="['image/png']"
        :max-size="1"
        :width="72"
        :height="72"
      />
    </div>
    <div>
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        自定义尺寸 140 × 80
      </p>
      <ImageUpload v-model="small" :width="140" :height="80" />
    </div>
    <div style="display: flex; gap: 8px; align-items: center; height: 96px">
      <ElSwitch v-model="disabled" size="small" />
      <span style="font-size: 13px; color: var(--el-text-color-secondary)">
        disabled（禁用后不能上传，删除按钮也隐藏）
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
    绑定值始终是图片 URL 字符串：{{ preset ? '第一张有值' : '第一张已清空' }} /
    {{ onlyPng ? '第二张有值' : '第二张为空' }}。<code>accept</code>
    这里是精确匹配 <code>file.type</code>，不像 FileUpload 支持
    <code>image/*</code>
    通配；类型或大小不通过时用 ElMessage 提示，不会写入绑定值。
  </p>
</template>
