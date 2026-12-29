<script setup lang="ts">
import type {
  ImportDialogSubmitResult,
  ImportDialogTargetField,
} from 'disguise-ui';

import { ref } from 'vue';

import { ElButton, ElMessage, ElSwitch, ElTag } from 'element-plus';
import { ImportDialog } from 'disguise-ui';

import {
  parseScenarioImportFile,
  scenarioImportTargetFields,
  scenarioTemplateCsv,
  submitScenarioImport,
} from '../../.vitepress/scenario/data';
import { setupScenarioRuntime } from '../../.vitepress/scenario/runtime';

setupScenarioRuntime();

type LogKind = 'cancel' | 'error' | 'file' | 'success' | 'template';
const logs = ref<Array<{ kind: LogKind; text: string }>>([]);

function pushLog(kind: LogKind, text: string) {
  logs.value.unshift({ kind, text });
  logs.value.splice(6, logs.value.length);
}

/* ------------------------- 自定义解析 / 提交模式 ------------------------- */

const customVisible = ref(false);
const skipPreview = ref(false);
const skipMapping = ref(false);
const showTemplate = ref(true);
const modeIsUpdate = ref(false);

const targetFields = scenarioImportTargetFields as ImportDialogTargetField[];

const skipSteps = ref<Array<'mapping' | 'preview'>>([]);
function syncSkipSteps() {
  const next: Array<'mapping' | 'preview'> = [];
  if (skipPreview.value) next.push('preview');
  if (skipMapping.value) next.push('mapping');
  skipSteps.value = next;
}

function onSubmitSuccess(result: ImportDialogSubmitResult) {
  pushLog(
    'success',
    `success：${result.title ?? ''} 成功 ${result.successCount ?? 0} 条`,
  );
}

function onSubmitError(result: Error | ImportDialogSubmitResult) {
  const text =
    result instanceof Error
      ? result.message
      : (result.detail ?? result.title ?? '');
  pushLog('error', `error：${text}`);
}

/* ------------------------------ 接口直传模式 ----------------------------- */

const apiVisible = ref(false);

function downloadTemplateManually() {
  const blob = new Blob([`\ufeff${scenarioTemplateCsv()}`], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = '商品导入模板.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
</script>

<template>
  <div class="scenario-import">
    <h4 class="scenario-import__sub">自定义解析与提交</h4>
    <p class="scenario-import__desc">
      提供 <code>parseFile</code> + <code>submitImport</code> 后，流程变成 上传
      → 确认数据（sheet 切换、预览）→ 字段映射 → 导入。
      <code>submitImport</code> 里的
      <code>onProgress(percent, message)</code> 驱动进度条，返回
      <code>success: false</code> 会展示失败标题、说明与
      <code>detail</code> 明细，并触发 <code>@error</code>。
    </p>

    <div class="scenario-import__row">
      <ElButton size="small" type="primary" @click="customVisible = true">
        打开导入弹窗
      </ElButton>
      <span>
        <ElSwitch v-model="skipPreview" size="small" @change="syncSkipSteps" />
        跳过确认数据
      </span>
      <span>
        <ElSwitch v-model="skipMapping" size="small" @change="syncSkipSteps" />
        跳过字段映射
      </span>
      <span>
        <ElSwitch v-model="showTemplate" size="small" /> 显示模板下载
      </span>
      <span>
        <ElSwitch v-model="modeIsUpdate" size="small" />
        模拟「全部成功」的返回（mode=update）
      </span>
      <ElTag size="small" type="info"
        >skipSteps = {{ JSON.stringify(skipSteps) }}</ElTag
      >
    </div>

    <ImportDialog
      v-model="customVisible"
      title="批量导入商品（自定义流程）"
      :parse-file="parseScenarioImportFile"
      :submit-import="
        (payload) =>
          submitScenarioImport({
            ...payload,
            mode: modeIsUpdate ? 'update' : 'create',
          })
      "
      :target-fields="targetFields"
      :accept="['.xlsx', '.xls', '.csv']"
      :max-size="10"
      :max-preview-count="6"
      :tips="[
        '首行必须是表头，列名与模板一致。',
        '按「商品编码」判重，重复行导入失败并给出行号。',
        '单次不超过 5000 行；导入过程中可以关闭弹窗，后台会继续执行。',
      ]"
      import-desc="导入只会新增不存在的商品；已存在的编码需要先用「更新模式」导入。"
      :template-show="showTemplate"
      :skip-steps="skipSteps"
      :upload-props="{ drag: true }"
      reset-on-close
      @success="onSubmitSuccess"
      @error="onSubmitError"
      @file-change="
        (file) => pushLog('file', `fileChange：${file?.name ?? '（清空）'}`)
      "
      @download-template="
        pushLog('template', 'downloadTemplate：模板下载被点击')
      "
      @cancel="pushLog('cancel', 'cancel：弹窗被关闭')"
    >
      <template #desc-title>
        <div class="scenario-import__label">导入说明（插槽 desc-title）</div>
      </template>
      <template #after-upload>
        <p class="scenario-import__after">
          插槽 after-upload
          渲染在上传区之后，常用来放「下载示例文件」或格式提示。
          <button
            type="button"
            class="scenario-import__link"
            @click="downloadTemplateManually"
          >
            下载示例 CSV
          </button>
        </p>
      </template>
    </ImportDialog>

    <div v-if="logs.length" class="scenario-import__logs">
      <div
        v-for="(log, index) in logs"
        :key="index"
        class="scenario-import__log"
      >
        <ElTag size="small" :type="log.kind === 'error' ? 'danger' : 'info'">
          {{ log.kind }}
        </ElTag>
        {{ log.text }}
      </div>
    </div>

    <h4 class="scenario-import__sub">接口直传模式</h4>
    <p class="scenario-import__desc">
      只给 <code>api</code>（可选 <code>template-url</code>）时，组件用
      <code>setupDisguise({ request })</code>
      注入的客户端直接上传文件并下载模板， 不再出现步骤条；本示例的 mock 接口按
      <code>mode</code> 返回成功或带失败条数的结果。
    </p>
    <div class="scenario-import__row">
      <ElButton size="small" @click="apiVisible = true"
        >打开接口模式弹窗</ElButton
      >
      <span class="scenario-import__note">
        api="/goods/import"，template-url="/goods/template"，template-method="GET"
      </span>
    </div>
    <ImportDialog
      v-model="apiVisible"
      title="批量导入商品（接口直传）"
      api="/goods/import"
      template-url="/goods/template"
      template-method="GET"
      template-name="商品导入模板.csv"
      :accept="['.xlsx', '.csv']"
      :max-size="20"
      :tips="['文件直接提交给后端，由后端解析并返回导入结果。']"
      @success="onSubmitSuccess"
      @error="onSubmitError"
    />
  </div>
</template>

<style scoped>
.scenario-import__sub {
  margin: 0 0 6px;
  font-size: 15px;
}

.scenario-import__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-import__row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  margin-bottom: 16px;
  font-size: 13px;
}

.scenario-import__label {
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
}

.scenario-import__after {
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-import__link {
  padding: 0;
  margin-left: 6px;
  font: inherit;
  color: var(--el-color-primary);
  cursor: pointer;
  background: none;
  border: 0;
}

.scenario-import__logs {
  padding: 10px 12px;
  margin-bottom: 16px;
  font-size: 12px;
  background: var(--el-fill-color-lighter, #fafafa);
  border-radius: 6px;
}

.scenario-import__log {
  display: flex;
  gap: 8px;
  align-items: center;
  line-height: 22px;
}

.scenario-import__note {
  font-size: 12px;
  color: var(--color-text-secondary, #6b7280);
}
</style>
