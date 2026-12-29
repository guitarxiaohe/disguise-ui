<script setup lang="ts">
import { computed, ref } from 'vue';

import { ElSlider, ElSwitch } from 'element-plus';
import { ImagesView } from 'disguise-ui';

function swatch(color: string, label: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="320"><rect width="100%" height="100%" fill="${color}"/><text x="50%" y="55%" text-anchor="middle" fill="#fff" font-size="72" font-family="sans-serif">${label}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const base = [
  swatch('#409EFF', 'A'),
  swatch('#67C23A', 'B'),
  swatch('#E6A23C', 'C'),
  swatch('#F56C6C', 'D'),
  swatch('#7C3AED', 'E'),
];

const size = ref(80);
const maxStack = ref(3);
const offset = ref(6);
const withBroken = ref(false);

const images = computed(() =>
  withBroken.value
    ? [base[0], 'data:image/png;base64,broken', ...base.slice(1)]
    : base,
);
</script>

<template>
  <div
    style="display: flex; gap: 32px; flex-wrap: wrap; align-items: flex-start"
  >
    <div style="width: 260px">
      <p
        style="
          margin: 0 0 4px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        size {{ size }}px
      </p>
      <ElSlider v-model="size" :min="24" :max="120" />
      <p
        style="
          margin: 8px 0 4px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        maxStack {{ maxStack }}
      </p>
      <ElSlider v-model="maxStack" :min="1" :max="5" />
      <p
        style="
          margin: 8px 0 4px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        offset {{ offset }}px
      </p>
      <ElSlider v-model="offset" :min="0" :max="16" />
      <div
        style="display: flex; gap: 8px; align-items: center; margin-top: 4px"
      >
        <ElSwitch v-model="withBroken" size="small" />
        <span style="font-size: 13px; color: var(--el-text-color-secondary)">
          混入一张加载失败的图
        </span>
      </div>
    </div>
    <div style="padding-left: 48px">
      <ImagesView
        :images="images"
        :size="size"
        :max-stack="maxStack"
        :offset="offset"
      />
    </div>
  </div>
  <div style="margin-top: 24px">
    <ImagesView :images="[]" :size="56">
      <template #empty>自定义空状态</template>
    </ImagesView>
  </div>
  <p
    style="
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    "
  >
    叠层数由 <code>maxStack</code> 限制，多余的图只在全屏预览里能翻到；<code
      >offset</code
    >
    是每层向右上的位移。<code>size</code> 小于 80
    时不渲染右下角的张数角标。点击缩略图打开 Element Plus
    预览器，可左右切换全部图片。
  </p>
</template>
