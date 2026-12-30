<script setup lang="ts">
import type { AttachmentData } from '@/components/file-upload/file-upload.type';

import { computed, ref } from 'vue';

import { Download, View } from '@element-plus/icons-vue';
import { ElIcon, ElImageViewer } from 'element-plus';

import { useImageUrl } from '@/composables/use-image-url';
import { $t as t } from '@/runtime/i18n';

import EllipsisText from './ellipsis-text.vue';
import {
  formatFileSize,
  getFileBadge,
  getFileTone,
  getFileNameFromUrl,
  isImageAttachment,
  toSafeString,
} from '../table-entity/cells/file-cell.util';

const props = defineProps<{
  attachments?: AttachmentData[];
}>();

const { resolveImageUrl } = useImageUrl();

type DetailFile = {
  isImage: boolean;
  name: string;
  size: string;
  tone: string;
  badge: string;
  url: string;
};

const files = computed<DetailFile[]>(() =>
  (props.attachments ?? [])
    .filter((item) => item && (item.fileUrl || item.fileOriginName))
    .map((item) => {
      const rawUrl = item.fileUrl || item.fileOriginName || '';
      const name =
        item.fileOriginName ||
        item.name ||
        getFileNameFromUrl(rawUrl) ||
        rawUrl;
      const suffix = toSafeString(item.fileSuffix);

      return {
        isImage: isImageAttachment(item),
        name,
        size: formatFileSize(item.size),
        tone: getFileTone(name, suffix),
        badge: getFileBadge(name, suffix),
        url: resolveImageUrl(rawUrl),
      };
    }),
);

const imageUrls = computed(() =>
  files.value.filter((file) => file.isImage).map((file) => file.url),
);
const viewerIndex = ref(-1);
/** 查看器只吃图片列表，序号要按图片下标给，不能用附件下标 */
const viewerUrlIndex = computed(() => {
  if (viewerIndex.value < 0) return -1;
  const target = files.value[viewerIndex.value];
  if (!target) return -1;
  return imageUrls.value.indexOf(target.url);
});

function preview(file: DetailFile, index: number) {
  if (!file.url) return;
  if (file.isImage) {
    viewerIndex.value = index;
    return;
  }
  window.open(file.url, '_blank');
}

function download(file: DetailFile) {
  if (!file.url) return;
  const link = document.createElement('a');
  link.href = file.url;
  link.download = file.name;
  link.target = '_blank';
  link.rel = 'noopener';
  link.click();
}
</script>

<template>
  <div v-if="files.length" class="detail-files">
    <div
      v-for="(file, index) in files"
      :key="`${file.url}-${index}`"
      class="detail-files__item"
    >
      <img
        v-if="file.isImage && file.url"
        :src="file.url"
        :alt="file.name"
        class="detail-files__thumb"
      />
      <span
        v-else
        class="detail-files__badge"
        :class="`detail-files__badge--${file.tone}`"
      >
        {{ file.badge }}
      </span>

      <span class="detail-files__name">
        <EllipsisText :text="file.name" />
      </span>

      <span v-if="file.size" class="detail-files__size num">{{
        file.size
      }}</span>

      <span class="detail-files__acts">
        <button
          type="button"
          :title="t('schemaForm.preview')"
          @click="preview(file, index)"
        >
          <ElIcon><View /></ElIcon>
        </button>
        <button
          type="button"
          :title="t('schemaForm.download')"
          @click="download(file)"
        >
          <ElIcon><Download /></ElIcon>
        </button>
      </span>
    </div>

    <ElImageViewer
      v-if="viewerUrlIndex >= 0"
      :hide-on-click-modal="true"
      :initial-index="viewerUrlIndex"
      teleported
      :url-list="imageUrls"
      @close="viewerIndex = -1"
    />
  </div>
  <span v-else class="detail-files__empty">{{ t('schemaForm.empty') }}</span>
</template>

<style scoped lang="scss">
/* 列轨只由抽屉宽度决定（见 schema-form 的容器断点）：同一卡片内各组附件恒等宽，
   与文件数量、分组、文件名长短无关，展开抽屉是加列而不是把每行拉长。 */
.detail-files {
  display: grid;
  grid-template-columns: repeat(
    var(--schema-form-detail-file-cols, 2),
    minmax(0, 1fr)
  );
  gap: 8px 12px;
  width: 100%;
  min-width: 0;
}

.detail-files__item {
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr) auto auto;
  gap: 10px;
  align-items: center;
  min-width: 0;
  height: 34px;
  padding: 0 10px;
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color-lighter);
  border-radius: 6px;

  &:hover {
    background: var(--el-fill-color-lighter);
    border-color: var(--el-color-primary-light-7);
  }
}

.detail-files__thumb {
  width: 28px;
  height: 28px;
  object-fit: cover;
  border-radius: 4px;
}

/* 徽标要装得下 XLSX / PPTX 这类四位扩展名，22px 会把末位裁掉；
   宽度与图片缩略块同档，保证各行文件名的起点落在同一条竖线上 */
.detail-files__badge {
  display: grid;
  place-items: center;
  width: 28px;
  height: 20px;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
  background: var(--el-text-color-secondary);
  border-radius: 4px;
}

.detail-files__badge--pdf {
  background: #d54941;
}

.detail-files__badge--xlsx {
  background: #2ea121;
}

.detail-files__badge--doc {
  background: #3b7cf6;
}

.detail-files__badge--zip {
  background: #d98600;
}

.detail-files__name {
  min-width: 0;
  font-size: 13px;
  color: var(--el-text-color-primary);
}

.detail-files__size {
  font-variant-numeric: tabular-nums;
  font-size: 12px;
  color: var(--el-text-color-secondary);
}

.detail-files__acts {
  display: flex;
  gap: 6px;
  visibility: hidden;
}

.detail-files__item:hover .detail-files__acts {
  visibility: visible;
}

.detail-files__acts button {
  display: grid;
  place-items: center;
  padding: 0;
  margin: 0;
  font: inherit;
  color: var(--el-text-color-secondary);
  cursor: pointer;
  background: none;
  border: 0;

  &:hover {
    color: var(--el-color-primary);
  }
}

.detail-files__empty {
  font-size: 14px;
  line-height: 22px;
  color: var(--el-text-color-placeholder);
}
</style>
