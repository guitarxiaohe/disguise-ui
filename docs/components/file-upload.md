# FileUpload 文件上传

支持单文件、多文件、上传进度、预览、下载和删除。实际上传通过 `setupDisguise({ uploadFile })` 注入。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#upload-family)。多文件并发与拖动排序（顺序写回 `v-model`）、视频附件弹窗预览，以及 `accept` 与另外三个上传入口共用同一份归一化：裸后缀会自动补点，`.` 开头按文件名后缀匹配、含 `/` 按 MIME 匹配（`image/*` 归一为 `image/` 前缀），`*`、`*/*` 与空数组表示不限制，比较忽略大小写。识别不出 MIME 的本地文件只能靠后缀规则命中，推荐显式写成带点的 `.pdf` 或带斜杠的 `image/*`。

<script setup>
import Basic from './demos/file-upload-basic.vue'
import source from './demos/file-upload-basic.vue?raw'
import States from './demos/file-upload-states.vue'
import statesSource from './demos/file-upload-states.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

`maxCount > 1` 时进入多文件模式：文件并发上传、逐条显示进度，已上传数量加上传中数量达到上限后不再渲染上传入口。单个文件超过 20MB 自动分片上传。预览时视频文件（mp4、webm、mov 等）在内置弹窗中播放，其余类型在新窗口打开。
多文件模式下可拖动已上传文件调整顺序，顺序变化会通过 `update:modelValue` 同步到绑定值。

## 类型限制与状态

三个实例分别演示 `accept` + `maxSize` 拦截、`showPreview` / `showDownload` 关闭并打开 `selected` 选中态，以及由表单校验传入的 `errorMessage`（有值时强制进入错误态并显示该文案）。事件会写进下方的日志区。

<ClientOnly>
  <DemoBlock :source="statesSource" source-name="file-upload-states.vue">
    <States />
  </DemoBlock>
</ClientOnly>

`fileName` 只在单文件模式下改写显示名，绑定值仍然是接口返回的文件对象。

## Props

| 名称           | 类型                                           | 默认值                 | 说明                                                                                                                                                                          |
| -------------- | ---------------------------------------------- | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `modelValue`   | `string \| AttachmentData \| AttachmentData[]` | `''`                   | 文件值                                                                                                                                                                        |
| `disabled`     | `boolean`                                      | `false`                | 是否禁用                                                                                                                                                                      |
| `maxSize`      | `number`                                       | `2000`                 | 单文件大小上限，MB；超出时提示并拒绝上传                                                                                                                                      |
| `accept`       | `string[]`                                     | `[]`                   | 允许的文件类型；`[]` 不限制，裸后缀会自动补点，`.` 开头按文件名后缀匹配、含 `/` 按 MIME 匹配（`image/*` 归一为 `image/` 前缀），`*`、`*/*` 与空数组表示不限制，比较忽略大小写 |
| `width`        | `number`                                       | `200`                  | 已废弃：当前实现未使用，仅为兼容既有调用保留，尺寸请用外层容器控制                                                                                                            |
| `height`       | `number`                                       | `40`                   | 已废弃：当前实现未使用，仅为兼容既有调用保留，尺寸请用外层容器控制                                                                                                            |
| `showPreview`  | `boolean`                                      | `true`                 | 是否显示预览                                                                                                                                                                  |
| `showDownload` | `boolean`                                      | `true`                 | 是否显示下载                                                                                                                                                                  |
| `showRemove`   | `boolean`                                      | `true`                 | 是否显示删除                                                                                                                                                                  |
| `fileName`     | `string`                                       | —                      | 自定义显示文件名                                                                                                                                                              |
| `placeholder`  | `string`                                       | 内置文案（`点击上传`） | 占位文案                                                                                                                                                                      |
| `selected`     | `boolean`                                      | `false`                | 是否显示选中状态                                                                                                                                                              |
| `errorMessage` | `string`                                       | `''`                   | 错误状态文案                                                                                                                                                                  |
| `maxCount`     | `number`                                       | `1`                    | 最大文件数；大于 1 时启用多文件模式                                                                                                                                           |
| `baseFolder`   | `string`                                       | —                      | OSS 保存目录，相对 `attachment/v3`                                                                                                                                            |
| `addWatermark` | `boolean`                                      | —                      | 图片上传时叠加中心水印                                                                                                                                                        |
| `silent`       | `boolean`                                      | `false`                | 静默模式，不弹内置的成功/失败提示，由宿主自行处理                                                                                                                             |

`disabled` 只关掉上传与删除：已上传的文件仍保留在行里，预览和下载照点，收起来的只是「点击上传」入口和删除按钮。放进 `SchemaForm` 时不用它——`mode="view"` 会让字段换成表格用的 `FileCell` 文件列表，等价于给字段配 `readonly: true`。

## Events

| 名称                | 参数    | 说明       |
| ------------------- | ------- | ---------- |
| `update:modelValue` | `value` | 文件值变化 |
| `uploadSuccess`     | `file`  | 上传成功   |
| `uploadError`       | `error` | 上传失败   |
| `remove`            | `file`  | 删除文件   |
| `preview`           | `file`  | 预览文件   |
| `download`          | `file`  | 下载文件   |

## Slots

该组件暂无插槽。
