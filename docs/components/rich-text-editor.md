# RichTextEditor 富文本

基于 Tiptap 的编辑器，支持字体、字号、标题、对齐、颜色、链接、表格和图片。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#rich-text-editor)。独立编辑器 + 自定义工具栏：按钮形态（`icon` / `order` / 函数式 `visible` / `disabled`）与组件形态（收到 `context` 与 `disabled`），并覆盖图片拖拽缩放、精确宽高，以及上传失败后保留原位提供「重试 / 删除」。

<script setup>
import Basic from './demos/rich-text-editor-basic.vue'
import source from './demos/rich-text-editor-basic.vue?raw'
import Tools from './demos/rich-text-editor-tools.vue'
import toolsSource from './demos/rich-text-editor-tools.vue?raw'
import ImageResize from './demos/rich-text-editor-image-resize.vue'
import imageResizeSource from './demos/rich-text-editor-image-resize.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

工具栏插入图片、粘贴图片和拖入图片都会调用 `setupDisguise({ uploadFile })` 注入的上传方法；上传成功后使用返回的 `url` 插入图片。请在初始化组件库时配置 `uploadFile`，避免把本地图片数据直接存入内容。

图片开始上传时，图片按钮显示 loading，并自动在按钮上方弹出文件列表，展示每张图片的等待、上传进度、完成或失败状态。上传方法通过 `options.onProgress(percent)` 回传 0–100 的实际进度；未回传进度时显示不定进度动画，接口返回成功后才显示完成。关闭气泡不会中断上传，再次点击图片按钮可查看本批次结果，也可继续添加图片。失败的图片可点击「重新上传」使用原文件重试，或点击「删除」移除记录；成功的图片可点击「删除」，同时移除编辑器中对应的图片，支持撤销。删除不会影响同名或同 URL 的其他图片，也不会调用远程文件删除接口。继续添加图片会保留已有列表，便于处理失败项目。

单击图片会显示边框和 8 个拖拽控制点：拖动角点等比缩放，拖动上下边缘调整高度、左右边缘调整宽度；拖动边缘时按住 Shift 可保持比例。拖拽结束后尺寸会写入 HTML，支持撤销、重做；只读模式不显示控制点。

双击图片，或选中图片后点击工具栏的「图片尺寸」，可精确输入宽高。宽高支持 px、百分比或 auto，不填单位时按 px 处理；留空为自动，只设置宽度、高度留空可保持图片比例。「恢复自动」会清空尺寸设置，保存后生效。设置会写入 HTML，支持撤销、重做，取消弹窗不会修改图片。

编辑器会保留导入 HTML 中的嵌套 `div`、块级 `class`/`style`、图片样式和 `h1` 到 `h6` 标题。未被编辑器 schema 支持的特殊标签仍会按 Tiptap 规则转换或剥离。

一次选择的图片超过 `imageUploadConcurrency` 时不会并发全发，多出来的排在队列里显示「等待上传」，前面的完成或失败后自动补位；等待中与在途的行都有「取消上传」按钮，取消只让这一条作废（在途回包不再写回进度与结果），已成功的图片不受影响。取消和失败的行可以「重新上传」复用原文件重试，已完成的行则提供「删除」。「重新上传」只在失败与已取消两种状态出现，成功的行不会再持有原文件。

体积与数量限制由 `imageMaxSize`、`imageMaxCount` 决定：选择或拖入的图片超出限制时按次汇总提示一次，不会逐张刷屏，超出的图片不插入。粘贴 HTML 中内嵌的 base64 图片同样按 `imageMaxSize` 判断，超过阈值的会被丢弃并提示改用图片按钮上传，避免整段 base64 写进文档撑大 `v-model`。

链接与图片地址都走协议白名单：链接允许 `http`、`https`、`mailto`、`tel`，图片允许 `http`、`https`、`blob` 与 `data:image/*`。以 `.`、`/`、`#`、`?` 开头的相对路径原样保留，图片的裸相对地址（`assets/a.png`）交给宿主 `imageBaseUrl` 拼接，链接的裸域名会补上 `https://`；其余带协议但不在白名单内的地址（如 `javascript:`）在插入链接、插入图片和粘贴清洗时统一拦下。

点击工具栏的链接按钮可配置 URL、显示文字、标题及打开方式（当前窗口或新窗口）。选中文字后插入链接会保留原有格式；未选中文字时，会在光标处插入显示文字，留空时使用 URL。点击编辑区中的已有链接，或将光标放在链接内再点击链接按钮，可回填并修改配置，也可移除链接。取消弹窗不会修改内容。

字体与字号下拉框作用于当前选区；没有选区时作用于接下来输入的文字。选择 `System Font` 可恢复默认字体。

## 图片拖拽缩放

<ClientOnly>
  <DemoBlock :source="imageResizeSource">
    <ImageResize />
  </DemoBlock>
</ClientOnly>

缩放后点击「重新载入内容」可以验证保存到 HTML 的尺寸。取消「允许编辑图片」可切换到只读模式：工具栏与图片控制点一起收起，双击图片也不再弹尺寸弹窗。

## Props

| 名称                     | 类型             | 默认值                     | 说明                                                     |
| ------------------------ | ---------------- | -------------------------- | -------------------------------------------------------- |
| `modelValue`             | `string`         | `''`                       | HTML 内容                                                |
| `editable`               | `boolean`        | `true`                     | 是否可编辑；为 `false` 时工具栏整体收起，只呈现内容      |
| `placeholder`            | `string`         | `''`（为空时使用内置文案） | 占位文案                                                 |
| `maxHeight`              | `string`         | `'400px'`                  | 编辑区最大高度                                           |
| `imageUploadConcurrency` | `number`         | `3`                        | 同时在途的图片上传数量，超出的排在队列里等待             |
| `imageBaseFolder`        | `string`         | `'rich-text'`              | 图片上传的 OSS 目录，透传给注入的上传方法                |
| `imageMaxSize`           | `number`         | `5`                        | 单张图片体积上限，单位 MB；粘贴的 base64 图同样受限      |
| `imageMaxCount`          | `number`         | `10`                       | 一次最多插入的图片数量，`0` 表示不限制                   |
| `imageAlt`               | `string`         | —                          | 插入图片的 `alt`；不传时回退文件名，传空串表示装饰性图片 |
| `richTextTools`          | `RichTextTool[]` | `[]`                       | 追加到内置工具栏末尾的自定义工具                         |
| `toolContext`            | `object`         | `{}`                       | 为工具补充业务上下文；通常由 `SchemaForm` 自动注入       |

## Events

| 名称                | 参数           | 说明                                      |
| ------------------- | -------------- | ----------------------------------------- |
| `update:modelValue` | `html: string` | 编辑器内容变化；使用 `v-model` 时自动绑定 |

## Slots

| 名称             | 插槽参数 | 说明                                                   |
| ---------------- | -------- | ------------------------------------------------------ |
| `toolbar-append` | —        | 在内置工具栏末尾、`richTextTools` 之前插入任意工具内容 |

## 暴露方法

| 名称            | 说明                          |
| --------------- | ----------------------------- |
| `editor`        | 当前 Tiptap `Editor` 实例引用 |
| `clearFormat()` | 清除当前选区的格式            |

## 自定义工具栏工具

`richTextTools` 支持按钮工具和自定义组件工具。按钮工具使用 `onClick`，自定义组件工具使用 `component`，两者不能同时配置。`key` 是必填的唯一标识，`label` 是按钮提示（未提供 `icon` 时兼作按钮文字），`order` 只控制自定义工具之间的顺序（默认 `0`，数值越小越靠前）。`visible` 与 `disabled` 可以传布尔或 `(ctx) => boolean`；编辑器不可编辑时按钮工具始终禁用。

<ClientOnly>
  <DemoBlock :source="toolsSource">
    <Tools />
    <template #description>
      工具追加在内置工具栏末尾，visible 为 false 时整个按钮不渲染。
    </template>
  </DemoBlock>
</ClientOnly>

工具上下文包含：

| 名称          | 类型                      | 说明                                  |
| ------------- | ------------------------- | ------------------------------------- |
| `editor`      | `Editor`                  | 当前 Tiptap 编辑器实例                |
| `value`       | `string`                  | 调用工具时的 HTML                     |
| `editable`    | `boolean`                 | 当前是否可编辑                        |
| `getValue`    | `() => string`            | 获取最新 HTML，适合异步操作完成后调用 |
| `updateValue` | `(value: string) => void` | 更新 HTML 并同步 `v-model`            |

自定义组件会收到 `context` 和 `disabled` 两个属性，也可以通过工具项的 `props` 传入额外属性。
