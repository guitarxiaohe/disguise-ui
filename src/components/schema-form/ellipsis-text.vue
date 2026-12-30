<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';

import { ElTooltip } from 'element-plus';

const props = withDefaults(
  defineProps<{
    /** 超过 1 行改用多行截断（-webkit-line-clamp），tooltip 仍然按溢出判定 */
    lines?: number;
    placement?: 'bottom' | 'left' | 'right' | 'top';
    text?: null | number | string;
  }>(),
  { lines: 1, placement: 'top' },
);

const node = ref<HTMLElement>();
/** 没截断就不弹：短值 hover 出全文只是噪声 */
const overflow = ref(false);
let observer: ResizeObserver | undefined;

const content = computed(() => {
  const value = props.text;
  return value === null || value === undefined ? '' : String(value);
});

function measure() {
  const el = node.value;
  if (!el || !el.getBoundingClientRect) return;
  overflow.value =
    props.lines > 1
      ? el.scrollHeight - el.clientHeight > 1
      : el.scrollWidth - el.clientWidth > 1;
}

onMounted(() => {
  measure();
  const el = node.value;
  if (!el || typeof ResizeObserver === 'undefined') return;
  // 抽屉从隐藏态展开、字体加载完成都会改变可用宽度，只有观察器能补上这次测量
  observer = new ResizeObserver(measure);
  observer.observe(el);
});

onBeforeUnmount(() => observer?.disconnect());
watch(content, measure);
</script>

<template>
  <ElTooltip
    :disabled="!overflow"
    effect="light"
    :placement="placement"
    :show-after="150"
    :teleported="true"
  >
    <template #content>
      <div class="ellipsis-text__tip">{{ content }}</div>
    </template>
    <span
      ref="node"
      class="ellipsis-text"
      :class="{ 'ellipsis-text--multi': lines > 1 }"
      :style="lines > 1 ? { WebkitLineClamp: lines } : undefined"
      >{{ content }}</span
    >
  </ElTooltip>
</template>

<style scoped lang="scss">
.ellipsis-text {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ellipsis-text--multi {
  display: -webkit-box;
  overflow: hidden;
  text-overflow: clip;
  -webkit-box-orient: vertical;
  white-space: normal;
  word-break: break-word;
}

.ellipsis-text__tip {
  max-width: 420px;
  line-height: 1.6;
  word-break: break-word;
}
</style>
