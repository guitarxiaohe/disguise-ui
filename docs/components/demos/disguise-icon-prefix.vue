<script setup lang="ts">
import { onMounted, ref } from 'vue';

import { DisguiseIcon } from 'disguise-ui';

const defaultRef = ref<InstanceType<typeof DisguiseIcon>>();
const customRef = ref<InstanceType<typeof DisguiseIcon>>();
const emptyRef = ref<InstanceType<typeof DisguiseIcon>>();
const classNames = ref<string[]>([]);
const clicks = ref(0);

// 组件只负责拼类名，这里把真实渲染出的 class 读出来，方便确认拼接结果。
onMounted(() => {
  classNames.value = [defaultRef, customRef, emptyRef].map(
    (item) => (item.value?.$el as HTMLElement | undefined)?.className ?? '-',
  );
});
</script>

<template>
  <div style="display: flex; gap: 24px; align-items: center; flex-wrap: wrap">
    <DisguiseIcon ref="defaultRef" icon="search" :size="24" />
    <DisguiseIcon
      ref="customRef"
      icon="search"
      class-name="my-icon"
      :size="24"
    />
    <DisguiseIcon
      ref="emptyRef"
      :class-name="''"
      :style="{ color: '#f56c6c', fontSize: '24px' }"
    />
    <span style="font-size: 13px; color: var(--el-text-color-secondary)">
      ↑ <code>icon</code> 为空时不追加图标类名
    </span>
  </div>
  <div
    style="
      display: flex;
      gap: 24px;
      align-items: center;
      flex-wrap: wrap;
      margin-top: 12px;
    "
  >
    <DisguiseIcon icon="edit" @click="clicks += 1" />
    <span style="font-size: 13px; color: var(--el-text-color-secondary)">
      可点击的图标（透传给 <code>ElIcon</code>），已点击 {{ clicks }} 次
    </span>
  </div>
  <p
    style="
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    "
  >
    实际渲染的类名依次是 <code>{{ classNames.join(' / ') || '挂载中…' }}</code
    >。字体文件不由本库提供，未引入 iconfont 时上面的图标是空白，但类名和透传的
    <code>size</code>、<code>style</code>、监听器都生效。
  </p>
</template>
