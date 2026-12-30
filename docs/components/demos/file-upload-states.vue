<script setup lang="ts">
import { ref } from 'vue';

import { ElSwitch } from 'element-plus';
import { FileUpload } from 'disguise-ui';

const restricted = ref<any>('');
const hidden = ref<any[]>([]);
const errored = ref('');
const showErrorMessage = ref(true);
interface LogItem {
  id: number;
  text: string;
}

let logId = 0;
const logs = ref<LogItem[]>([]);

function log(event: string, file?: any) {
  const name = file?.name ?? file?.url ?? '';
  logId += 1;
  logs.value = [
    { id: logId, text: `${event}${name ? ` · ${name}` : ''}` },
    ...logs.value,
  ].slice(0, 6);
}
</script>

<template>
  <div
    style="display: flex; gap: 32px; align-items: flex-start; flex-wrap: wrap"
  >
    <div style="width: 260px">
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        只接受 PDF 与 image/* · 上限 2MB
      </p>
      <FileUpload
        v-model="restricted"
        :accept="['.pdf', 'image/*']"
        :max-size="2"
        file-name="合同附件"
        @upload-success="log('uploadSuccess', $event)"
        @upload-error="log('uploadError', $event)"
        @remove="log('remove', $event)"
      />
    </div>
    <div style="width: 260px">
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        关闭预览与下载 · 显示选中态
      </p>
      <FileUpload
        v-model="hidden"
        :max-count="2"
        :show-preview="false"
        :show-download="false"
        selected
        placeholder="拖拽或点击上传"
        @preview="log('preview', $event)"
        @download="log('download', $event)"
      />
    </div>
    <div style="width: 240px">
      <p
        style="
          margin: 0 0 8px;
          font-size: 13px;
          color: var(--el-text-color-secondary);
        "
      >
        外部错误文案
      </p>
      <FileUpload
        v-model="errored"
        :error-message="showErrorMessage ? '后端校验未通过，请重新上传' : ''"
      />
      <div
        style="display: flex; gap: 8px; align-items: center; margin-top: 8px"
      >
        <ElSwitch v-model="showErrorMessage" size="small" />
        <span style="font-size: 13px; color: var(--el-text-color-secondary)">
          errorMessage
        </span>
      </div>
    </div>
  </div>
  <div
    style="
      margin-top: 16px;
      padding: 12px;
      border-radius: 6px;
      background: var(--el-fill-color-light);
      font-size: 13px;
      min-height: 44px;
    "
  >
    <p style="margin: 0 0 4px; color: var(--el-text-color-secondary)">
      事件日志（最近 6 条）
    </p>
    <p v-if="!logs.length" style="margin: 0">
      选一个非 PDF / 非图片文件，或超过 2MB 的文件，可以看到 accept 与 maxSize
      的拦截提示。
    </p>
    <p v-for="line in logs" :key="line.id" style="margin: 0">
      {{ line.text }}
    </p>
  </div>
</template>
