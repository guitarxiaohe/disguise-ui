<script setup lang="ts">
import { computed } from 'vue';

import { CopyDocument } from '@element-plus/icons-vue';
import { useClipboard } from '@vueuse/core';
import { ElIcon, ElMessage } from 'element-plus';

import { $t as t } from '@/runtime/i18n';
import EllipsisText from './ellipsis-text.vue';

const props = defineProps<{
  copyable?: boolean;
  /** 长文本（备注、多行输入）在详情里按多行截断，hover 看全文 */
  lines?: number;
  value?: any;
}>();

const { copy, isSupported } = useClipboard();

const text = computed(() => {
  const value = props.value;
  if (value === null || value === undefined || value === '') return '';
  return Array.isArray(value) ? value.join(', ') : String(value);
});

const showCopy = computed(
  () => props.copyable && isSupported.value && text.value,
);

async function handleCopy() {
  await copy(text.value);
  ElMessage.success(t('schemaForm.copied'));
}
</script>

<template>
  <div class="readonly-text">
    <span v-if="text" class="readonly-text__value">
      <EllipsisText :lines="lines" :text="text" />
    </span>
    <span v-else class="readonly-text__empty">{{ t('schemaForm.empty') }}</span>
    <ElIcon
      v-if="showCopy"
      class="readonly-text__copy"
      :title="t('schemaForm.copy')"
      @click="handleCopy"
    >
      <CopyDocument />
    </ElIcon>
  </div>
</template>

<style scoped lang="scss">
.readonly-text {
  display: flex;
  gap: 6px;
  align-items: center;
  width: 100%;
  min-width: 0;
  min-height: var(--schema-form-readonly-height, 32px);
  line-height: var(--schema-form-readonly-height, 32px);
}

.readonly-text__value {
  flex: 0 1 auto;
  min-width: 0;
  color: var(--el-text-color-primary);
  /* 金额与数量按位对齐，详情里连着两行才比得出大小 */
  font-variant-numeric: tabular-nums;
}

.readonly-text__empty {
  color: var(--el-text-color-placeholder);
}

.readonly-text__copy {
  flex: none;
  color: var(--el-text-color-secondary);
  cursor: pointer;

  &:hover {
    color: var(--el-color-primary);
  }
}
</style>
