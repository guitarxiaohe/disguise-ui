<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

import { fetchVersion, type VersionInfo } from '../update-checker';

declare const __DISGUISE_PKG_VERSION__: string;

const visible = ref(false);
const versionInfo = ref<VersionInfo>();
const packageVersion = __DISGUISE_PKG_VERSION__;
let currentVersion = '';
let timer: number | undefined;

/** version.json 里的 version 是「构建时间戳 + 短哈希」，直接展示会被误读成包版本。 */
function formatBuildTime(buildTime?: string) {
  if (!buildTime) return '—';
  const date = new Date(buildTime);
  if (Number.isNaN(date.getTime())) return buildTime;
  return date.toLocaleString('zh-CN', { hour12: false });
}

async function checkVersion() {
  try {
    const info = await fetchVersion();
    if (!currentVersion) {
      currentVersion = info.version;
      return;
    }
    if (info.version !== currentVersion) {
      versionInfo.value = info;
      visible.value = true;
      if (timer) window.clearInterval(timer);
    }
  } catch (error) {
    console.warn('[Disguise] 版本检测失败', error);
  }
}

function refresh() {
  window.location.reload();
}

function close() {
  if (versionInfo.value) currentVersion = versionInfo.value.version;
  visible.value = false;
  // 先清一次，避免重复关闭时叠出多个轮询
  window.clearInterval(timer);
  timer = window.setInterval(checkVersion, 60_000);
}

onMounted(() => {
  checkVersion();
  timer = window.setInterval(checkVersion, 60_000);
});

onUnmounted(() => {
  if (timer) window.clearInterval(timer);
});
</script>

<template>
  <ClientOnly>
    <el-dialog v-model="visible" title="🎉 文档站已更新" width="520px">
      <div class="update-meta">
        <el-tag size="small" type="info">包版本 v{{ packageVersion }}</el-tag>
        <el-tag size="small"
          >{{ versionInfo?.branch }} · {{ versionInfo?.hash }}</el-tag
        >
        <span>构建于 {{ formatBuildTime(versionInfo?.buildTime) }}</span>
      </div>
      <p class="update-hint">
        构建号
        <code>{{ versionInfo?.version }}</code> 由构建时间戳与提交短哈希拼成，
        不是 npm 包版本。
      </p>
      <div class="release-notes">
        <p
          v-for="note in versionInfo?.releaseNotes"
          :key="note"
          class="note-item"
        >
          {{ note }}
        </p>
      </div>
      <template #footer>
        <el-button @click="close">稍后刷新</el-button>
        <el-button type="primary" @click="refresh">立即刷新</el-button>
      </template>
    </el-dialog>
  </ClientOnly>
</template>

<style scoped>
.update-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 16px;
  color: var(--el-text-color-secondary);
  font-size: 13px;
}

.update-hint {
  margin: 0 0 16px;
  color: var(--el-text-color-secondary);
  font-size: 12px;
}

.release-notes {
  max-height: 300px;
  overflow-y: auto;
}

.note-item {
  margin: 0 0 6px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  line-height: 1.6;
}
</style>
