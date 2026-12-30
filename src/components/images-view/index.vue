<script setup lang="ts">
import { computed } from 'vue';

import { Loading, Picture } from '@element-plus/icons-vue';
import { ElEmpty, ElIcon, ElImage, ElTooltip } from 'element-plus';

import { $t } from '@/runtime/i18n';

defineOptions({
  name: 'ImagesView',
});

const props = withDefaults(defineProps<ImagesViewProps>(), {
  images: () => [],
  size: 80,
  maxStack: 3,
  offset: 6,
});

export interface ImagesViewProps {
  /** 图片地址数组 */
  images?: string[];
  /** 单张缩略图尺寸（像素） */
  size?: number;
  /** 最多叠放多少层 */
  maxStack?: number;
  /** 每层偏移距离（像素） */
  offset?: number;
}

/** 实际参与叠放的图片（倒序，让第一张渲染在最上层） */
const displayImages = computed(() => {
  const stack = props.images.slice(0, props.maxStack);
  return [...stack].reverse();
});

/** 容器尺寸 */
const stackContainerStyle = computed(() => {
  const layers = Math.min(props.images.length, props.maxStack);
  const extra = (layers - 1) * props.offset;
  return {
    width: `${props.size + extra}px`,
    height: `${props.size + extra}px`,
  };
});

/** 每一层的定位与层级 */
const stackItemStyle = (index: number) => {
  const layers = Math.min(props.images.length, props.maxStack);
  const isTop = index === layers - 1;
  const shift = index * props.offset;

  return {
    width: `${props.size}px`,
    height: `${props.size}px`,
    left: `${shift}px`,
    top: `${shift}px`,
    zIndex: index + 1,
    boxShadow: isTop ? 'none' : '0 1px 4px rgba(0,0,0,0.08)',
  };
};
</script>

<template>
  <div class="images-view">
    <div
      v-if="images.length"
      class="images-view__stack"
      :style="stackContainerStyle"
    >
      <!-- 叠放的多张图（从后往前渲染，保证第一张在最上层） -->
      <ElTooltip
        v-for="(img, index) in displayImages"
        :key="index"
        placement="top"
        effect="light"
        :show-after="100"
        :teleported="true"
        :z-index="9000"
      >
        <template #content>
          <img :src="img" class="images-view__preview" />
        </template>

        <div class="images-view__item" :style="stackItemStyle(index)">
          <!-- 点击触发全屏预览，可左右切换 -->
          <ElImage
            :src="img"
            fit="cover"
            class="images-view__image"
            :preview-src-list="images"
            :initial-index="displayImages.length - 1 - index"
            :preview-teleported="true"
            :hide-on-click-modal="true"
            :z-index="3000"
          >
            <template #placeholder>
              <div class="images-view__state">
                <ElIcon class="is-loading"><Loading /></ElIcon>
              </div>
            </template>
            <template #error>
              <div class="images-view__state">
                <ElIcon><Picture /></ElIcon>
              </div>
            </template>
          </ElImage>

          <!-- 最上层图片显示数量角标 -->
          <span
            v-if="
              index === displayImages.length - 1 &&
              images.length > 1 &&
              props.size >= 80
            "
            :style="{
              width: props.size < 40 ? `${props.size / 1.5}px` : '40px',
              height: props.size < 25 ? `${props.size / 1.5}px` : '25px',
              fontSize: props.size / 4,
            }"
            class="images-view__count"
          >
            <ElIcon :size="props.size / 4"><Picture /></ElIcon>
            {{ images.length }}
          </span>
        </div>
      </ElTooltip>
    </div>

    <slot v-else name="empty">
      <ElEmpty
        :description="$t('components.imagesView.empty')"
        :image-size="40"
      />
    </slot>
  </div>
</template>

<style scoped lang="scss">
.images-view {
  display: inline-block;
}

.images-view__stack {
  position: relative;
}

.images-view__item {
  position: absolute;
  overflow: hidden;
  cursor: pointer;
  background-color: var(--el-fill-color-lighter, #fafafa);
  border: 1px solid var(--el-border-color-light, #e4e7ed);
  border-radius: 6px;
  transition:
    transform 0.2s ease,
    border-color 0.2s ease;

  &:hover {
    border-color: var(--el-color-primary, #409eff);
    transform: translateY(-1px);
  }
}

.images-view__image {
  display: block;
  width: 100%;
  height: 100%;
}

.images-view__state {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 100%;
  font-size: 20px;
  color: var(--el-text-color-placeholder, #a8abb2);
}

.images-view__preview {
  display: block;
  max-width: 300px;
  max-height: 300px;
}

.images-view__count {
  position: absolute;
  right: 4px;
  bottom: 4px;
  display: inline-flex;
  gap: 2px;
  align-items: center;
  padding: 1px 6px;
  font-size: 12px;
  line-height: 1.25;
  color: #fff;
  pointer-events: none;
  background-color: rgb(0 0 0 / 60%);
  border-radius: 999px;
}
</style>
