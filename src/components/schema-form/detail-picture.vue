<script setup lang="ts">
import { computed, ref } from 'vue';

import { Download, Picture, ZoomIn } from '@element-plus/icons-vue';
import { ElIcon, ElImage, ElImageViewer } from 'element-plus';

import { useImageUrl } from '@/composables/use-image-url';
import { $t as t } from '@/runtime/i18n';

const props = withDefaults(
  defineProps<{
    /** 单行最多平铺几张，其余收进同尺寸的 +N 块，点击从第 N+1 张开始预览 */
    maxVisible?: number;
    urls?: string[];
  }>(),
  { maxVisible: 8, urls: () => [] },
);

const { resolveImageUrl } = useImageUrl();

const images = computed(() =>
  (props.urls ?? [])
    .map((url) => resolveImageUrl(url || ''))
    .filter((url) => !!url),
);
const visible = computed(() => images.value.slice(0, props.maxVisible));
const extraCount = computed(() =>
  Math.max(0, images.value.length - visible.value.length),
);

const viewerIndex = ref(-1);
const viewerVisible = computed(() => viewerIndex.value >= 0);

function openViewer(index: number) {
  if (!images.value[index]) return;
  viewerIndex.value = index;
}

function download(url: string) {
  if (!url) return;
  const link = document.createElement('a');
  link.href = url;
  link.download = url.split('/').pop() ?? '';
  link.target = '_blank';
  link.rel = 'noopener';
  link.click();
}
</script>

<template>
  <div v-if="images.length" class="detail-picture">
    <div
      v-for="(url, index) in visible"
      :key="`${url}-${index}`"
      class="detail-picture__thumb"
      @click="openViewer(index)"
    >
      <ElImage :src="url" fit="cover" class="detail-picture__image">
        <template #error>
          <div class="detail-picture__broken">
            <ElIcon><Picture /></ElIcon>
            <span>{{ t('schemaForm.loadFailed') }}</span>
          </div>
        </template>
      </ElImage>
      <span class="detail-picture__mask">
        <ElIcon><ZoomIn /></ElIcon>
        <ElIcon
          @click.stop="download(url)"
          role="button"
          :aria-label="t('schemaForm.download')"
        >
          <Download />
        </ElIcon>
      </span>
      <!-- 首张标记主图序号，抽屉里没有别的线索区分封面 -->
      <span v-if="index === 0" class="detail-picture__idx">1</span>
    </div>

    <button
      v-if="extraCount > 0"
      type="button"
      class="detail-picture__thumb detail-picture__thumb--more"
      @click="openViewer(visible.length)"
    >
      <b>+{{ extraCount }}</b>
    </button>

    <ElImageViewer
      v-if="viewerVisible"
      :hide-on-click-modal="true"
      :initial-index="viewerIndex"
      teleported
      :url-list="images"
      @close="viewerIndex = -1"
    />
  </div>
  <span v-else class="detail-picture__empty">{{ t('schemaForm.empty') }}</span>
</template>

<style scoped lang="scss">
.detail-picture {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: flex-start;
  min-width: 0;
}

/* 抽屉里的尺度恒为 64px，与表格单元格的 28px 是两套有意区分的档位 */
.detail-picture__thumb {
  position: relative;
  display: grid;
  place-items: center;
  width: 64px;
  height: 64px;
  padding: 0;
  overflow: hidden;
  cursor: zoom-in;
  background: var(--el-fill-color-lighter);
  border: 1px solid var(--el-border-color);
  border-radius: 6px;
}

.detail-picture__image {
  display: block;
  width: 100%;
  height: 100%;
}

.detail-picture__mask {
  position: absolute;
  inset: 0;
  display: flex;
  gap: 8px;
  align-items: center;
  justify-content: center;
  font-size: 15px;
  color: #fff;
  background: rgb(31 35 41 / 45%);
  opacity: 0;
  transition: opacity 0.16s ease;
}

.detail-picture__mask .el-icon {
  cursor: pointer;
}

.detail-picture__thumb:hover .detail-picture__mask {
  opacity: 1;
}

.detail-picture__idx {
  position: absolute;
  right: 0;
  bottom: 0;
  padding: 1px 4px;
  font-size: 10px;
  line-height: 14px;
  color: #fff;
  background: rgb(31 35 41 / 55%);
  border-top-left-radius: 6px;
}

.detail-picture__thumb--more {
  font-size: 12px;
  color: var(--el-text-color-secondary);
  border-color: var(--el-border-color-lighter);
}

.detail-picture__thumb--more b {
  font-size: 14px;
}

.detail-picture__thumb--more:hover {
  color: var(--el-color-primary);
  border-color: var(--el-color-primary-light-7);
}

/* 失败占位与原图同尺寸，行高不因图片缺失而跳动 */
.detail-picture__broken {
  display: flex;
  flex-direction: column;
  gap: 2px;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 11px;
  color: var(--el-text-color-placeholder);
  background: var(--el-fill-color-lighter);
  border: 1px dashed var(--el-border-color);
  border-radius: 6px;
}

.detail-picture__empty {
  font-size: 14px;
  line-height: 22px;
  color: var(--el-text-color-placeholder);
}
</style>
