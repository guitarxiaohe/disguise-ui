<script setup lang="ts">
import { ref } from 'vue';

import { ElButton } from 'element-plus';
import { BaseCard } from 'disguise-ui';

const clicks = ref(0);
</script>

<template>
  <div style="display: flex; gap: 16px; flex-wrap: wrap; align-items: stretch">
    <BaseCard style="width: 280px">
      <template #header>
        <div
          style="
            display: flex;
            justify-content: space-between;
            align-items: center;
          "
        >
          <span>三段式内容</span>
          <ElButton size="small" text>更多</ElButton>
        </div>
      </template>
      <p style="margin: 0">
        <code>#header</code> 渲染在卡片头部，默认插槽是正文，<code
          >#footer</code
        >
        在底部，内边距由组件统一。
      </p>
      <template #footer>底部放操作按钮或说明</template>
    </BaseCard>

    <BaseCard
      style="width: 240px"
      body-class="demo-body"
      shadow="always"
      @click="clicks += 1"
    >
      <p style="margin: 0">
        这里显式传了 <code>shadow="always"</code> 和 <code>body-class</code>：
        <code>shadow</code> 被全局配置覆盖，其余属性原样透传给
        <code>ElCard</code>。点击卡片累计 {{ clicks }} 次。
      </p>
    </BaseCard>
  </div>
  <p
    style="
      margin: 12px 0 0;
      font-size: 13px;
      color: var(--el-text-color-secondary);
    "
  >
    两张卡片的阴影都是
    <code>setupDisguise({ cardShadow: 'hover' })</code>
    的结果——鼠标悬停才出现阴影。调用方传的 <code>shadow</code>
    不会生效，主题切换也不需要逐处改。
  </p>
</template>

<style scoped>
.demo-body {
  background: color-mix(in srgb, var(--el-color-primary) 6%, transparent);
}
</style>
