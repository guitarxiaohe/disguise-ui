# ImageUpload 头像上传

更轻量的单图上传，适合头像、封面等只需要 URL 字符串的场景。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#_9-上传家族-值形态、状态与失败重试)。「附件与头像」标签页里与 FileUpload 并排出现，用来对比两者的差异：ImageUpload 的值只有 `string`，没有多图、裁剪与进度百分比。

<script setup>
import Basic from './demos/image-upload-basic.vue'
import source from './demos/image-upload-basic.vue?raw'
import States from './demos/image-upload-states.vue'
import statesSource from './demos/image-upload-states.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

上传成功后自动写入图片 URL，点删除按钮清空；类型或大小校验不通过时用 ElMessage 提示。悬停已上传图片可预览、删除。

## 尺寸、类型与禁用

三个实例分别用 SVG 数据地址回显、把 `accept` 收窄到只有 PNG（`image/svg+xml` 会被拒），以及用 `width` / `height` 改成非正方形预览框。开关控制 `disabled`。

<ClientOnly>
  <DemoBlock :source="statesSource" source-name="image-upload-states.vue">
    <States />
  </DemoBlock>
</ClientOnly>

## Props

| 名称         | 类型       | 默认值                                                       | 说明                                           |
| ------------ | ---------- | ------------------------------------------------------------ | ---------------------------------------------- |
| `modelValue` | `string`   | `''`                                                         | 图片 URL                                       |
| `width`      | `number`   | `96`                                                         | 预览宽度，单位 px                              |
| `height`     | `number`   | `96`                                                         | 预览高度，单位 px                              |
| `maxSize`    | `number`   | `5`                                                          | 大小限制，单位 MB；超出时提示并拒绝上传        |
| `accept`     | `string[]` | `['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']` | 允许的 MIME 类型（精确匹配，空数组不校验类型） |
| `disabled`   | `boolean`  | `false`                                                      | 是否禁用上传和删除                             |

## Events

| 名称                | 参数          | 说明                                                |
| ------------------- | ------------- | --------------------------------------------------- |
| `update:modelValue` | `url: string` | 上传或删除后更新图片 URL；使用 `v-model` 时自动绑定 |

## Slots

该组件暂无插槽。
