# BaseCard 卡片

对 Element Plus `ElCard` 的薄封装，统一内边距和阴影。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#_12-dicttag-imagesview-basecard-disguiseicon)。两张卡片对照 `#header` / 默认 / `#footer` 插槽，并演示调用方传的 `shadow` 会被全局 `cardShadow` 覆盖。

<script setup>
import Basic from './demos/base-card-basic.vue'
import source from './demos/base-card-basic.vue?raw'
import Layout from './demos/base-card-layout.vue'
import layoutSource from './demos/base-card-layout.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

阴影由 `setupDisguise({ cardShadow: 'hover' | 'always' | 'never' })` 控制。其余属性和插槽透传给 `ElCard`。

## 插槽与属性透传

左边的卡片用满 `header` / 默认 / `footer` 三段；右边的卡片同时传了 `shadow="always"`、`body-class` 和点击监听——只有 `shadow` 被全局配置吃掉，其余都落到 `ElCard` 上。

<ClientOnly>
  <DemoBlock :source="layoutSource" source-name="base-card-layout.vue">
    <Layout />
  </DemoBlock>
</ClientOnly>

## Props

`BaseCard` 没有自定义属性。除 `shadow` 由全局 `cardShadow` 配置控制外，Element Plus `ElCard` 的属性都会透传。

## Events

没有自定义事件，原生属性与监听器会透传给 `ElCard`。

## Slots

| 名称      | 插槽参数 | 说明         |
| --------- | -------- | ------------ |
| `default` | —        | 卡片正文     |
| `header`  | —        | 卡片标题区域 |
| `footer`  | —        | 卡片底部区域 |

除此之外，当前 Element Plus `ElCard` 支持的具名插槽也会按原名称、原参数透传。
