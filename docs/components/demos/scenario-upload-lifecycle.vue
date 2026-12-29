<script setup lang="ts">
import type { AttachmentData } from 'disguise-ui';

import { computed, ref } from 'vue';

import { ElMessage, ElSwitch, ElTabPane, ElTabs } from 'element-plus';
import { FileUpload, ImageUpload, PictureUpload } from 'disguise-ui';

import {
  SCENARIO_BROKEN_IMAGE,
  SCENARIO_PHOTO_A,
  SCENARIO_PHOTO_B,
} from '../../.vitepress/scenario/data';
import { setupScenarioRuntime } from '../../.vitepress/scenario/runtime';

// 上传进度分档与 `fail*` 必失败的规则都在场景 mock 里，需要显式注入。
setupScenarioRuntime();

const PHOTO_A = SCENARIO_PHOTO_A;
const PHOTO_B = SCENARIO_PHOTO_B;
const BROKEN = SCENARIO_BROKEN_IMAGE;

// 值形态：字符串数组
const stringList = ref<string[]>([PHOTO_A, PHOTO_B]);
// 值形态：AttachmentData 对象数组（后端常见结构）
const objectList = ref<AttachmentData[]>([
  { fileUrl: PHOTO_A, fileOriginName: 'overview.webp', fileSuffix: 'webp' },
]);
// 单图 + 远程地址加载失败 → 组件内部占位
const brokenSingle = ref(BROKEN);

const multiFiles = ref<AttachmentData[]>([
  {
    fileUrl: '/test.pdf',
    fileOriginName: 'SP17 规格书.pdf',
    fileSuffix: 'pdf',
    fileSizeInfo: 428_544,
  },
  {
    fileUrl: '/test.pdf',
    fileOriginName: '选型清单.xlsx',
    fileSuffix: 'xlsx',
    fileSizeInfo: 96_512,
  },
  {
    fileUrl: '/test.pdf',
    fileOriginName: '装配说明.docx',
    fileSuffix: 'docx',
    fileSizeInfo: 32_000,
  },
]);

const avatarUrl = ref('');
const disabled = ref(false);
const activeTab = ref('string');

const fileOrder = computed(() =>
  (Array.isArray(multiFiles.value) ? multiFiles.value : [multiFiles.value])
    .filter(Boolean)
    .map((item) => (item as AttachmentData).fileOriginName ?? '未命名'),
);

function onUploadError(error: Error) {
  ElMessage.warning(`上传失败：${error.message}`);
}
</script>

<template>
  <div class="scenario-upload">
    <ElTabs v-model="activeTab">
      <ElTabPane label="图片：值形态与多图" name="string">
        <p class="scenario-upload__desc">
          同一份上传逻辑支持 <code>string</code>、逗号分隔串、<code
            >string[]</code
          >
          与
          <code>AttachmentData[]</code
          >。多图模式下可拖动缩略图调整顺序，顺序会写回 <code>v-model</code>。
        </p>
        <PictureUpload
          v-model="stringList"
          :max-count="4"
          :width="104"
          :height="104"
          :disabled="disabled"
          :accept="['image/*']"
          @upload-error="onUploadError"
        />
        <pre class="scenario-upload__code">{{
          JSON.stringify(stringList, null, 2)
        }}</pre>
      </ElTabPane>

      <ElTabPane label="图片：AttachmentData" name="object">
        <p class="scenario-upload__desc">
          后端返回
          <code>{ fileUrl, fileOriginName, fileSuffix }</code> 时可直接绑定，
          裁剪与最终尺寸限制走 <code>crop</code> / <code>dimensions</code>。
        </p>
        <PictureUpload
          v-model="objectList"
          :max-count="3"
          :width="104"
          :height="104"
          :disabled="disabled"
          :crop="{
            enabled: true,
            aspectRatios: [
              { label: '1:1', value: 1 },
              { label: '自由', value: null },
            ],
            mimeType: 'image/jpeg',
            quality: 0.85,
          }"
          :dimensions="{ minWidth: 200, maxWidth: 1600 }"
          base-folder="scenario-demo"
          @upload-error="onUploadError"
        />
        <pre class="scenario-upload__code">{{
          JSON.stringify(objectList, null, 2)
        }}</pre>
      </ElTabPane>

      <ElTabPane label="状态矩阵" name="states">
        <p class="scenario-upload__desc">
          <code>errorMessage</code> 显示错误态描边与提示，<code>selected</code>
          显示选中描边，
          <code>showPreview / showDownload / showRemove</code> 逐个关掉操作。
        </p>
        <div class="scenario-upload__grid">
          <PictureUpload
            :model-value="[PHOTO_A]"
            :show-preview="false"
            :show-download="false"
            :show-remove="false"
            selected
          />
          <PictureUpload
            :model-value="[PHOTO_B]"
            error-message="图片尺寸不符合要求"
          />
          <PictureUpload :model-value="[brokenSingle]" />
        </div>
        <label class="scenario-upload__switch">
          <ElSwitch v-model="disabled" size="small" />
          整组禁用（disabled）
        </label>
      </ElTabPane>

      <ElTabPane label="附件与头像" name="file">
        <p class="scenario-upload__desc">
          FileUpload 支持多文件并发与拖动排序，视频附件走弹窗预览。注意
          <code>accept</code> 的匹配规则：以
          <code>.</code> 开头按文件后缀匹配，否则按 MIME 前缀匹配——写成
          <code>['pdf']</code> 会全部判为类型不符。
        </p>
        <FileUpload
          v-model="multiFiles"
          :max-count="5"
          :max-size="20"
          :accept="['.pdf', '.xlsx', '.docx', '.mp4']"
          :disabled="disabled"
          @upload-error="onUploadError"
        />
        <pre class="scenario-upload__code">{{ fileOrder }}</pre>
        <div class="scenario-upload__avatar">
          <ImageUpload
            v-model="avatarUrl"
            :width="72"
            :height="72"
            :max-size="2"
            :disabled="disabled"
          />
          <span>
            ImageUpload：值只有
            <code>string</code>，没有多图、裁剪与进度百分比。当前值
            <code>{{ avatarUrl || '（空）' }}</code>
          </span>
        </div>
      </ElTabPane>
    </ElTabs>

    <p class="scenario-upload__note">
      本示例的上传实现是分阶段的：进度会先走到 10 / 42 / 76 /
      100。把文件名改成以
      <code>fail</code> 开头（例如
      <code>fail-a.png</code>）即可复现失败态——失败项不会写入
      <code>v-model</code>，删除后重新选择即可再次上传。
    </p>
  </div>
</template>

<style scoped>
.scenario-upload__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-upload__grid {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.scenario-upload__code {
  padding: 10px 12px;
  margin: 12px 0 0;
  overflow-x: auto;
  font-size: 12px;
  background: var(--el-fill-color-light, #f5f7fa);
  border-radius: 6px;
}

.scenario-upload__switch {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-top: 12px;
  font-size: 13px;
}

.scenario-upload__avatar {
  display: flex;
  gap: 12px;
  align-items: center;
  margin-top: 16px;
  font-size: 13px;
}

.scenario-upload__note {
  padding: 10px 12px;
  margin-top: 16px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
  background: var(--el-fill-color-lighter, #fafafa);
  border-radius: 6px;
}
</style>
