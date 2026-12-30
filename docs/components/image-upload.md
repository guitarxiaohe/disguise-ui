# ImageUpload 头像上传

更轻量的单图上传，适合头像、封面等只需要 URL 字符串的场景。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#upload-family)。「附件与头像」标签页里与 FileUpload 并排出现，用来对比两者的差异：ImageUpload 的值只有 `string`，没有多图、裁剪与进度百分比。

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

上传成功后自动写入图片 URL，点删除按钮清空；类型或大小校验不通过时用 ElMessage 提示，上传本身失败时除了提示还会抛出 `error`。悬停已上传图片可预览、删除。

上传走 `setupDisguise({ uploadFile })` 注入的同一个上传服务（与 FileUpload、PictureUpload 共用 `services/file-upload` 的 `uploadFileApi`），宿主替换上传实现时这里一并生效；未注入时调用会抛「请先调用 setupDisguise，并传入 uploadFile」，该错误同样以 `error` 事件和内置提示暴露。写入 `v-model` 的 URL 取返回结果的 `fileUrl`，回退 `url`。

## 尺寸、类型与禁用

三个实例分别用 SVG 数据地址回显、把 `accept` 收窄到只有 PNG（`image/svg+xml` 会被拒），以及用 `width` / `height` 改成非正方形预览框。开关控制 `disabled`。

`accept` 走和 FileUpload 一样的归一化：裸后缀会自动补点，`.` 开头按文件名后缀匹配、含 `/` 按 MIME 匹配（`image/*` 归一为 `image/` 前缀），`*`、`*/*` 与空数组表示不限制，比较忽略大小写。因此 `image/*` 与 `.png` 都有效，但 `.png` 只比对文件名，改名上传的 `foo.txt`（内容是 PNG）会被拒；需要严格限制格式时写完整 MIME。

<ClientOnly>
  <DemoBlock :source="statesSource" source-name="image-upload-states.vue">
    <States />
  </DemoBlock>
</ClientOnly>

## Props

| 名称         | 类型       | 默认值                                                       | 说明                                                   |
| ------------ | ---------- | ------------------------------------------------------------ | ------------------------------------------------------ |
| `modelValue` | `string`   | `''`                                                         | 图片 URL                                               |
| `width`      | `number`   | `96`                                                         | 预览宽度，单位 px                                      |
| `height`     | `number`   | `96`                                                         | 预览高度，单位 px                                      |
| `maxSize`    | `number`   | `5`                                                          | 大小限制，单位 MB；超出时提示并拒绝上传                |
| `accept`     | `string[]` | `['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']` | 允许的类型，归一化后按后缀或 MIME 匹配（空数组不校验） |
| `disabled`   | `boolean`  | `false`                                                      | 是否禁用上传和删除                                     |

## Events

| 名称                | 参数           | 说明                                                         |
| ------------------- | -------------- | ------------------------------------------------------------ |
| `update:modelValue` | `url: string`  | 上传或删除后更新图片 URL；使用 `v-model` 时自动绑定          |
| `error`             | `error: Error` | 仅上传失败时抛出（类型与大小校验不通过不抛），组件内已弹提示 |

## Slots

该组件暂无插槽。
