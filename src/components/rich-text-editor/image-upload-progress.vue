<script setup lang="ts">
import type { ImageUploadItem } from './use-image-uploads';

import { computed } from 'vue';
import { ElButton, ElPopover, ElProgress } from 'element-plus';
import {
  CircleAlert,
  CircleCheck,
  CircleSlash,
  ImageIcon,
  LoaderCircle,
  RotateCw,
  Trash2,
  X,
} from 'lucide-vue-next';

import { $t as t } from '@/runtime/i18n';

const props = defineProps<{
  items: ImageUploadItem[];
  uploading: number;
  disabled: boolean;
}>();
const visible = defineModel<boolean>('visible', { default: false });
const emit = defineEmits<{
  select: [];
  retry: [id: number];
  cancel: [id: number];
  remove: [id: number];
}>();
const completed = computed(
  () => props.items.filter((item) => item.status === 'success').length,
);
const referenceLabel = computed(() =>
  props.items.length
    ? `${t('components.richTextEditor.imageUploadTitle')} ${completed.value}/${props.items.length}`
    : t('components.richTextEditor.insertImage'),
);

const STATUS_KEYS = {
  queued: 'Queued',
  uploading: 'Uploading',
  success: 'Success',
  error: 'Error',
  cancelled: 'Cancelled',
} as const;

function statusText(item: ImageUploadItem) {
  if (item.status === 'uploading' && item.progress !== null)
    return `${item.progress}%`;
  return t(`components.richTextEditor.imageUpload${STATUS_KEYS[item.status]}`);
}

function isPending(item: ImageUploadItem) {
  return item.status === 'queued' || item.status === 'uploading';
}

function canRetry(item: ImageUploadItem) {
  return item.status === 'error' || item.status === 'cancelled';
}

const settled = computed(() => props.items.filter((item) => !isPending(item)));
// 播报文本只在条目进入终态时变化，进度百分比不进实时区域，避免逐 1% 刷屏。
const announcement = computed(() => {
  const list = settled.value;
  if (!list.length) return '';
  const latest = list.reduce((newest, item) =>
    item.id > newest.id ? item : newest,
  );
  return `${latest.name} ${statusText(latest)} ${completed.value}/${props.items.length}`;
});
</script>

<template>
  <ElPopover
    v-model:visible="visible"
    trigger="click"
    placement="top-start"
    :width="340"
    :disabled="!items.length"
    :z-index="3100"
    :popper-style="{ maxWidth: 'calc(100vw - 24px)' }"
  >
    <template #reference>
      <button
        type="button"
        class="rich-text-image-upload-button"
        :class="{ 'is-active': uploading > 0 }"
        :disabled="disabled"
        :title="referenceLabel"
        :aria-label="referenceLabel"
        :aria-busy="uploading > 0"
        :aria-haspopup="items.length ? 'dialog' : undefined"
        @click="!items.length && emit('select')"
      >
        <LoaderCircle
          v-if="uploading"
          class="image-upload-spinner"
          :size="17"
        />
        <ImageIcon v-else :size="17" />
        <span v-if="uploading" class="image-upload-count">{{ uploading }}</span>
      </button>
    </template>

    <div class="image-upload-panel" @keydown.esc.stop="visible = false">
      <div class="image-upload-header">
        <strong>{{ t('components.richTextEditor.imageUploadTitle') }}</strong>
        <span class="image-upload-summary"
          >{{ completed }}/{{ items.length }}</span
        >
        <button
          type="button"
          class="image-upload-close"
          :aria-label="t('components.richTextEditor.imageUploadClose')"
          @click="visible = false"
        >
          <X :size="16" />
        </button>
      </div>

      <ul class="image-upload-list">
        <li v-for="item in items" :key="item.id" class="image-upload-item">
          <ImageIcon class="image-upload-file-icon" :size="22" />
          <div class="image-upload-details">
            <div class="image-upload-file-header">
              <span class="image-upload-file-name" :title="item.name">{{
                item.name
              }}</span>
              <span class="image-upload-status" :class="`is-${item.status}`">
                <CircleCheck v-if="item.status === 'success'" :size="14" />
                <CircleAlert v-else-if="item.status === 'error'" :size="14" />
                <CircleSlash
                  v-else-if="item.status === 'cancelled'"
                  :size="14"
                />
                {{ statusText(item) }}
              </span>
            </div>
            <div
              v-if="item.status === 'uploading' && item.progress === null"
              class="image-upload-indeterminate"
              aria-hidden="true"
            >
              <span></span>
            </div>
            <ElProgress
              v-else
              aria-hidden="true"
              :percentage="item.progress ?? 0"
              :status="
                item.status === 'success'
                  ? 'success'
                  : item.status === 'error'
                    ? 'exception'
                    : undefined
              "
              :stroke-width="4"
              :show-text="false"
            />
            <div v-if="item.error" class="image-upload-error">
              {{ item.error }}
            </div>
            <div class="image-upload-actions">
              <button
                v-if="canRetry(item)"
                type="button"
                :disabled="disabled"
                :aria-label="`${t('components.richTextEditor.imageUploadRetry')} ${item.name}`"
                @click="emit('retry', item.id)"
              >
                <RotateCw :size="13" />
                {{ t('components.richTextEditor.imageUploadRetry') }}
              </button>
              <button
                v-if="isPending(item)"
                type="button"
                class="image-upload-cancel"
                :disabled="disabled"
                :aria-label="`${t('components.richTextEditor.imageUploadCancel')} ${item.name}`"
                @click="emit('cancel', item.id)"
              >
                <X :size="13" />
                {{ t('components.richTextEditor.imageUploadCancel') }}
              </button>
              <button
                v-if="!isPending(item)"
                type="button"
                class="image-upload-remove"
                :disabled="disabled"
                :aria-label="`${t('components.richTextEditor.imageUploadRemove')} ${item.name}`"
                @click="emit('remove', item.id)"
              >
                <Trash2 :size="13" />
                {{ t('components.richTextEditor.imageUploadRemove') }}
              </button>
            </div>
          </div>
        </li>
      </ul>

      <p class="image-upload-live" role="status">{{ announcement }}</p>

      <div class="image-upload-footer">
        <ElButton
          size="small"
          :disabled="disabled || uploading > 0"
          @click="emit('select')"
        >
          {{ t('components.richTextEditor.imageUploadAdd') }}
        </ElButton>
      </div>
    </div>
  </ElPopover>
</template>

<style scoped lang="scss">
.image-upload-spinner {
  animation: image-upload-spin 1s linear infinite;
}

@keyframes image-upload-spin {
  to {
    transform: rotate(360deg);
  }
}

.image-upload-count {
  margin-left: 4px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.image-upload-panel {
  color: var(--el-text-color-primary);
  font-size: 13px;
}

.image-upload-header {
  display: flex;
  gap: 8px;
  align-items: center;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--el-border-color-lighter);
}

.image-upload-summary {
  color: var(--el-text-color-secondary);
  font-variant-numeric: tabular-nums;
}

.image-upload-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  margin-left: auto;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 4px;

  &:hover {
    color: var(--el-text-color-primary);
    background: var(--el-fill-color-light);
  }
}

.image-upload-list {
  max-height: 240px;
  padding: 0;
  margin: 0;
  overflow-y: auto;
  list-style: none;
}

.image-upload-item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 12px 0;

  & + & {
    border-top: 1px solid var(--el-border-color-extra-light);
  }
}

.image-upload-file-icon {
  flex-shrink: 0;
  color: var(--el-text-color-secondary);
}

.image-upload-details {
  flex: 1;
  min-width: 0;
}

.image-upload-file-header {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}

.image-upload-file-name {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.image-upload-status {
  display: inline-flex;
  flex-shrink: 0;
  gap: 4px;
  align-items: center;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--el-text-color-secondary);

  &.is-uploading {
    color: var(--el-color-primary);
  }

  &.is-success {
    color: var(--el-color-success);
  }

  &.is-error {
    color: var(--el-color-danger);
  }

  &.is-cancelled {
    color: var(--el-text-color-placeholder);
  }
}

.image-upload-error {
  margin-top: 6px;
  overflow-wrap: anywhere;
  font-size: 12px;
  color: var(--el-color-danger);
}

.image-upload-actions {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 8px;

  button {
    display: inline-flex;
    gap: 4px;
    align-items: center;
    padding: 2px 0;
    font: inherit;
    font-size: 12px;
    color: var(--el-color-primary);
    cursor: pointer;
    background: transparent;
    border: 0;

    &:hover {
      color: var(--el-color-primary-light-3);
    }

    &:disabled {
      color: var(--el-disabled-text-color);
      cursor: not-allowed;
    }
  }

  .image-upload-remove {
    color: var(--el-color-danger);

    &:hover {
      color: var(--el-color-danger-light-3);
    }
  }

  .image-upload-cancel {
    color: var(--el-text-color-secondary);

    &:hover {
      color: var(--el-text-color-primary);
    }
  }
}

/* 仅供读播器使用的终态播报，进度百分比不进实时区域。 */
.image-upload-live {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.image-upload-indeterminate {
  height: 4px;
  overflow: hidden;
  background: var(--el-border-color-lighter);
  border-radius: 100px;

  span {
    display: block;
    width: 35%;
    height: 100%;
    background: var(--el-color-primary);
    border-radius: inherit;
    animation: image-upload-progress 1.5s linear infinite;
  }
}

@keyframes image-upload-progress {
  from {
    transform: translateX(-100%);
  }

  to {
    transform: translateX(300%);
  }
}

.image-upload-footer {
  padding-top: 12px;
  border-top: 1px solid var(--el-border-color-lighter);
}
</style>
