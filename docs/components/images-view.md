# ImagesView 图片预览

把多张图片叠成一摞缩略图。悬停看大图，点击后用 Element Plus 的图片查看器全屏预览，可以左右切换。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#_12-dicttag-imagesview-basecard-disguiseicon)。可调 `size` / `maxStack` / `offset` 的叠放对照，含 `size < 80` 不显示数量角标、加载失败图层的占位表现、单图与空数组的 `#empty` 插槽。

<script setup>
import Basic from './demos/images-view-basic.vue'
import source from './demos/images-view-basic.vue?raw'
import Controls from './demos/images-view-controls.vue'
import controlsSource from './demos/images-view-controls.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

多于一张且 `size` 不小于 80 时，最上层右下角会显示总张数。表格 `picture` 单元格和表单里的图片只读态也是用这个组件渲染的。

## 尺寸、叠放与失败图层

拖动滑块实时改 `size` / `maxStack` / `offset`，开关会混入一张必然加载失败的地址，用来看占位层和它在预览器里的表现。

<ClientOnly>
  <DemoBlock :source="controlsSource" source-name="images-view-controls.vue">
    <Controls />
  </DemoBlock>
</ClientOnly>

## Props

| 名称       | 类型       | 默认值 | 说明                                         |
| ---------- | ---------- | ------ | -------------------------------------------- |
| `images`   | `string[]` | `[]`   | 图片地址。空数组时显示「暂无图片」           |
| `size`     | `number`   | `80`   | 单张缩略图边长，单位像素                     |
| `maxStack` | `number`   | `3`    | 最多叠放多少层，其余图片仍可在全屏预览里看到 |
| `offset`   | `number`   | `6`    | 每一层相对上一层的偏移，单位像素             |

## Events

该组件暂无自定义事件。点击缩略图会直接打开 Element Plus 图片预览器。

## Slots

| 名称    | 插槽参数 | 说明                                                                                        |
| ------- | -------- | ------------------------------------------------------------------------------------------- |
| `empty` | —        | `images` 为空时的内容，默认显示 i18n 文案 `components.imagesView.empty`（中文为“暂无图片”） |
