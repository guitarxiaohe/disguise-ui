<script setup lang="ts">
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';

import { ElIcon } from 'element-plus';
import { ChevronDown, ChevronUp } from 'lucide-vue-next';

import { $t as t } from '@/runtime/i18n';

const RichTextEditor = defineAsyncComponent(
  () => import('@/components/rich-text-editor/index.vue'),
);

const props = withDefaults(
  defineProps<{
    /** 折叠时的高度，正文超过它才收进「展开全文」 */
    maxHeight?: number | string;
    modelValue?: unknown;
  }>(),
  { maxHeight: 88 },
);

const bodyRef = ref<HTMLElement>();
const expanded = ref(false);
/** 量不到就不给按钮：短正文挂一个假的「展开全文」比没有更糟 */
const overflowing = ref(false);
let observer: ResizeObserver | undefined;

const html = computed(() => {
  const value = props.modelValue;
  return value === null || value === undefined ? '' : String(value);
});
const hasContent = computed(
  () => html.value.replace(/<[^>]*>/g, '').trim() !== '',
);
const showToggle = computed(() => hasContent.value && overflowing.value);
const collapsedHeight = computed(() =>
  typeof props.maxHeight === 'number'
    ? `${props.maxHeight}px`
    : props.maxHeight,
);
const editorMaxHeight = computed(() =>
  expanded.value ? 'none' : collapsedHeight.value,
);

function measure() {
  const content = bodyRef.value?.querySelector('.tiptap-editor-content');
  if (!content) return;
  overflowing.value = content.scrollHeight - content.clientHeight > 2;
}

onMounted(() => {
  void nextTick(measure);
  const target = bodyRef.value;
  if (!target || typeof ResizeObserver === 'undefined') return;
  observer = new ResizeObserver(measure);
  observer.observe(target);
});

onBeforeUnmount(() => observer?.disconnect());
watch(html, () => void nextTick(measure));
</script>

<template>
  <div v-if="hasContent" class="detail-rich-text">
    <div ref="bodyRef" class="detail-rich-text__body">
      <RichTextEditor
        class="detail-rich-text__editor"
        :editable="false"
        :max-height="editorMaxHeight"
        :model-value="html"
      />
    </div>

    <div v-if="!expanded && showToggle" class="detail-rich-text__fade"></div>

    <button
      v-if="showToggle"
      type="button"
      class="detail-rich-text__toggle"
      @click="expanded = !expanded"
    >
      {{ expanded ? t('schemaForm.collapseAll') : t('schemaForm.expandAll') }}
      <ElIcon>
        <ChevronUp v-if="expanded" :size="14" />
        <ChevronDown v-else :size="14" />
      </ElIcon>
    </button>
  </div>
  <span v-else class="detail-rich-text__empty">{{
    t('schemaForm.empty')
  }}</span>
</template>

<style scoped lang="scss">
.detail-rich-text {
  position: relative;
  width: 100%;
  min-width: 0;
  /* 正文限宽，抽屉展开也不把一行拉到读不动的长度 */
  max-width: 720px;
}

/* 查看态去掉编辑边框，只留正文 */
.detail-rich-text :deep(.rich-text-editor) {
  overflow: visible;
  background: transparent;
  border: 0;
  border-radius: 0;
  box-shadow: none;
}

.detail-rich-text :deep(.tiptap-editor-content) {
  min-height: 0;
  padding: 0;
  font-size: 14px;
  line-height: 24px;
  color: var(--el-text-color-primary);
}

.detail-rich-text__fade {
  position: absolute;
  right: 0;
  bottom: 26px;
  left: 0;
  height: 34px;
  pointer-events: none;
  background: linear-gradient(transparent, var(--el-bg-color) 70%);
}

.detail-rich-text__toggle {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  padding: 0;
  margin: 0;
  font: inherit;
  font-size: 12px;
  color: var(--el-color-primary);
  cursor: pointer;
  background: none;
  border: 0;
}

.detail-rich-text__empty {
  font-size: 14px;
  line-height: 22px;
  color: var(--el-text-color-placeholder);
}
</style>
