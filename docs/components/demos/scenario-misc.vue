<script setup lang="ts">
import { computed, ref } from 'vue';

import { ElButton, ElMessage, ElTag } from 'element-plus';
import { BaseCard, DictTag, DisguiseIcon, ImagesView } from 'disguise-ui';

import {
  SCENARIO_BROKEN_IMAGE,
  SCENARIO_PHOTO_A,
  SCENARIO_PHOTO_B,
  SCENARIO_PHOTO_C,
} from '../../.vitepress/scenario/data';
import { setupScenarioRuntime } from '../../.vitepress/scenario/runtime';

setupScenarioRuntime();

const PHOTO_A = SCENARIO_PHOTO_A;
const PHOTO_B = SCENARIO_PHOTO_B;
const PHOTO_C = SCENARIO_PHOTO_C;

const emptyList = ref<string[]>([]);
const imageCount = ref(4);
const stackLimit = ref(3);
const thumbSize = ref(80);
const offset = ref(6);

const imageSet = computed(() =>
  [PHOTO_A, PHOTO_B, PHOTO_C, SCENARIO_BROKEN_IMAGE].slice(0, imageCount.value),
);
</script>

<template>
  <div class="scenario-misc">
    <h4 class="scenario-misc__sub">DictTag 的取值与着色</h4>
    <p class="scenario-misc__desc">
      标签文案优先取字典项的 <code>name</code> /
      <code>dictLabel</code>；颜色依次取
      <code>color</code>、<code>cssClass</code>，语义色（success / warning /
      danger / primary /
      info）走内置样式，其它值当作自定义色值渲染。匹配不到字典时直接显示原始值，
      空值显示 <code>--</code>。
    </p>
    <div class="scenario-misc__row">
      <DictTag code="goods_status" value="on" />
      <DictTag code="goods_status" value="off" />
      <DictTag code="goods_status" value="draft" />
      <DictTag code="goods_status" value="pre" />
      <DictTag code="goods_brand" value="SP" />
      <DictTag code="goods_brand" value="KN" />
      <DictTag dict-type="goods_unit" value="set" />
      <DictTag code="sys_status" :value="1" />
      <DictTag code="sys_status" value="9" />
      <DictTag code="sys_status" :value="null" />
      <DictTag code="goods_status" value="on" label="标签被 label 覆盖" />
      <DictTag code="goods_status" value="on" color="#8b5cf6" />
    </div>

    <h4 class="scenario-misc__sub">ImagesView 叠放与边界</h4>
    <p class="scenario-misc__desc">
      缩略图按 <code>max-stack</code> 叠放，最上层显示数量角标（<code
        >size &lt; 80</code
      >
      时不显示角标）。点击任意一层进入全屏预览，可左右切换；加载失败的图层显示占位图标，
      悬停时的缩略大图同样会失败。空数组渲染 <code>#empty</code> 插槽。
    </p>
    <div class="scenario-misc__row">
      <ImagesView
        :images="imageSet"
        :size="thumbSize"
        :max-stack="stackLimit"
        :offset="offset"
      />
      <ImagesView :images="[PHOTO_A]" />
      <ImagesView :images="emptyList">
        <template #empty>
          <span class="scenario-misc__empty">暂无图片</span>
        </template>
      </ImagesView>
    </div>
    <div class="scenario-misc__row">
      <span class="scenario-misc__label">张数</span>
      <ElButton size="small" @click="imageCount = Math.max(1, imageCount - 1)"
        >-</ElButton
      >
      <span>{{ imageCount }}</span>
      <ElButton size="small" @click="imageCount = Math.min(4, imageCount + 1)">
        +
      </ElButton>
      <ElButton size="small" @click="thumbSize = thumbSize === 80 ? 40 : 80">
        size = {{ thumbSize }}（&lt;80 无角标）
      </ElButton>
      <ElButton size="small" @click="stackLimit = stackLimit === 3 ? 1 : 3">
        maxStack = {{ stackLimit }}
      </ElButton>
      <ElButton size="small" @click="offset = offset === 6 ? 14 : 6">
        offset = {{ offset }}
      </ElButton>
    </div>

    <h4 class="scenario-misc__sub">BaseCard 与 DisguiseIcon</h4>
    <div class="scenario-misc__cards">
      <BaseCard class="scenario-misc__card">
        <template #header>
          <div class="scenario-misc__card-header">
            <span>商品概览</span>
            <ElTag size="small" type="success">在售</ElTag>
          </div>
        </template>
        <p class="scenario-misc__card-body">
          阴影来自
          <code>setupDisguise({ cardShadow })</code>，组件会覆盖调用方传入的
          <code>shadow</code>；其余属性与插槽按原样透传给 <code>ElCard</code>。
        </p>
        <template #footer>
          <ElButton
            size="small"
            text
            type="primary"
            @click="ElMessage.info('footer 插槽里的按钮')"
          >
            查看详情
          </ElButton>
        </template>
      </BaseCard>

      <BaseCard shadow="always" class="scenario-misc__card">
        <template #header>
          <div class="scenario-misc__card-header">
            <span>透传 ElCard 属性</span>
          </div>
        </template>
        <p class="scenario-misc__card-body">
          这里传了 <code>shadow="always"</code>，实际仍按全局配置渲染。
        </p>
      </BaseCard>
    </div>

    <div class="scenario-misc__row">
      <DisguiseIcon icon="search" :size="20" color="var(--el-color-primary)" />
      <span class="scenario-misc__label">
        <code>icon="search"</code> → 类名
        <code>disguiseicon-search</code>
      </span>
      <DisguiseIcon icon="search" class-name="my-icon" :size="20" />
      <span class="scenario-misc__label">
        <code>class-name="my-icon"</code> → 类名 <code>my-icon-search</code>
      </span>
    </div>
    <p class="scenario-misc__note">
      DisguiseIcon 只负责拼类名并把属性透传给
      <code>ElIcon</code>，字体文件需要宿主自行引入；
      文档站没有加载图标字体，因此上面的方块位置是空的。
    </p>
  </div>
</template>

<style scoped>
.scenario-misc__sub {
  margin: 0 0 6px;
  font-size: 15px;
}

.scenario-misc__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-misc__row {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  margin-bottom: 16px;
}

.scenario-misc__label {
  font-size: 13px;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-misc__empty {
  font-size: 13px;
  color: var(--color-text-secondary, #9ca3af);
}

.scenario-misc__cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}

.scenario-misc__card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
}

.scenario-misc__card-body {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
}

.scenario-misc__note {
  margin: 0;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}
</style>
