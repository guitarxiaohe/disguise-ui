<script setup lang="ts">
import { ref } from 'vue';
import { ElButton, ElCheckbox } from 'element-plus';
import { RichTextEditor } from 'disguise-ui';

const editable = ref(true);
const version = ref(0);
const html = ref(
  '<p>单击图片，拖动角点等比缩放；拖动边缘单独调整宽度或高度。</p>' +
    '<p><img src="/logo.svg" alt="尺寸编辑示例" width="240" height="240" style="width: 240px; height: 240px; margin: 0;"></p>',
);
</script>

<template>
  <div
    style="display: flex; gap: 16px; align-items: center; margin-bottom: 12px"
  >
    <ElCheckbox v-model="editable">允许编辑图片</ElCheckbox>
    <ElButton size="small" @click="version++">重新载入内容</ElButton>
  </div>
  <RichTextEditor :key="version" v-model="html" :editable="editable" />
  <details style="margin-top: 12px">
    <summary>查看当前 HTML</summary>
    <pre style="white-space: pre-wrap; overflow-wrap: anywhere">{{ html }}</pre>
  </details>
</template>
