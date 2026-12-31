# DrawerFormPage 抽屉表单

把 `SchemaForm` 放进抽屉，用于新增、编辑和查看。推荐通过 `useDrawerFormPage` 打开。

抽屉里可以放下所有表单控件：输入、选择、上传、富文本、多语言翻译、插槽和自定义组件。顶部全屏、分区锚点和底部操作栏都是抽屉自己的能力。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#drawer-form-page)。同一个抽屉的两种写法：受控组件形态（`v-model` + `v-model:form-values` + `mode` + 实例方法）与 `useDrawerFormPage` 命令式形态（`api.open()` / `setValues()` / `setState()`），并演示 `#header`、`#footer`、默认插槽接管与「提交失败保持打开」。

<script setup>
import Basic from './demos/drawer-form-page-basic.vue'
import basicSource from './demos/drawer-form-page-basic.vue?raw'
import Full from './demos/drawer-form-page-full.vue'
import fullSource from './demos/drawer-form-page-full.vue?raw'
import Modes from './demos/drawer-form-page-modes.vue'
import modesSource from './demos/drawer-form-page-modes.vue?raw'
import Linkage from './demos/drawer-form-page-linkage.vue'
import linkageSource from './demos/drawer-form-page-linkage.vue?raw'
import schemaSource from './demos/drawer-form-schema.ts?raw'

const schemaFile = { name: 'drawer-form-schema.ts', source: schemaSource }
</script>

## 基础用法

`useDrawerFormPage` 返回 `[Drawer, api]`。把 `Drawer` 放进模板，用 `api.open()` / `api.close()` 控制。

<ClientOnly>
  <DemoBlock :source="basicSource">
    <Basic />
  </DemoBlock>
</ClientOnly>

## 全量控件

一份 schema 覆盖当前所有字段类型，并带上分组锚点、组合控件、字段显隐、上传、富文本翻译、评分插槽、主题色自定义组件，以及自定义底部按钮。

<ClientOnly>
  <DemoBlock :source="fullSource" source-name="drawer-form-page-full.vue" :files="[schemaFile]">
    <Full />
    <template #description>
      打开后可点顶部锚点跳转分区，也可点全屏。详情里的翻译会把源文复制到目标语言并加上标记，接入真实接口时替换 `translateConfig.translate` 即可。
    </template>
  </DemoBlock>
</ClientOnly>

完整字段定义在 `docs/components/demos/drawer-form-schema.ts`，「显示代码」里可切到对应标签页查看。

| 分区       | 用到的能力                                                                          |
| ---------- | ----------------------------------------------------------------------------------- |
| 基本信息   | `text`、`number`、`switch`、字典 `radio` / `select`、`async-select`、`hideOnCreate` |
| 售卖单位   | 非锚点 `group`，一个 label 下并排两个 `select`                                      |
| 展示与选项 | `checkbox`、`date`、`datetime`、注册的 `component`（颜色）、`slot`（评分）          |
| 链接与联动 | `hidden` / `required` / `disabled` 随类型变化                                       |
| 媒体与附件 | `picture` 单图和多图、`file`、`upload`                                              |
| 详情       | `textarea`、`rich-text` + `translateConfig`                                         |

## 新增、编辑与查看

同一份 schema，打开时传入不同 `mode`。查看模式把表头下方换成「面包屑 + 标题 + 锚点条」，内容区按描述列表呈现（文本、字典标签、图集与附件行、只读明细表），提交按钮隐藏；分区密度由抽屉宽度自己决定，`columns` 与 `normalColumns` 只影响新增/编辑态。查看态不渲染 `ElForm`，因此不会出现禁用控件与必填星号，溢出的文字统一省略号 + hover Tooltip。

<ClientOnly>
  <DemoBlock :source="modesSource" source-name="drawer-form-page-modes.vue" :files="[schemaFile]">
    <Modes />
    <template #description>
      新增时「编号」被 `hideOnCreate` 藏掉；编辑和查看时它只读出现。
    </template>
  </DemoBlock>
</ClientOnly>

```ts
api.open({ mode: 'create', title: '新增商品', values: {} });
api.open({ mode: 'edit', title: '编辑商品', values: row });
api.open({ mode: 'view', title: '商品详情', values: row });
```

## 字段联动

`hidden`、`disabled`、`required`、`options`、`props` 都可以是函数，读取当前 `mode` 和全量表单值。

<ClientOnly>
  <DemoBlock :source="linkageSource">
    <Linkage />
  </DemoBlock>
</ClientOnly>

## 控件类型

| type                | 渲染              | 说明                                         |
| ------------------- | ----------------- | -------------------------------------------- |
| `text`              | `ElInput`         | 带 clearable                                 |
| `textarea`          | `ElInput`         | 多行                                         |
| `number`            | `ElInputNumber`   | 数字                                         |
| `select`            | `AsyncSelect`     | 静态 `options` 或 `dictCode`                 |
| `radio`             | `ElRadioGroup`    | 同上                                         |
| `checkbox`          | `ElCheckboxGroup` | 值为数组                                     |
| `switch`            | `ElSwitch`        | 开关                                         |
| `date` / `datetime` | `ElDatePicker`    | `YYYY-MM-DD` / 带时分秒                      |
| `picture`           | `PictureUpload`   | 单图或多图，配置走 `props`                   |
| `file` / `upload`   | `FileUpload`      | 附件                                         |
| `async-select`      | `AsyncSelect`     | `apiOptions.entityKey` 对应 `registerEntity` |
| `rich-text`         | `RichTextEditor`  | 可叠加 `translateConfig`                     |
| `slot`              | 自定义            | 插槽名等于 `prop`                            |
| `component`         | 注册组件          | 先 `registerSchemaFormComponents`            |
| `group`             | 容器              | `anchor: true` 时成为抽屉分区                |

## 抽屉自身能力

| 能力         | 怎么用                                                                      |
| ------------ | --------------------------------------------------------------------------- |
| 打开 / 关闭  | `api.open(options)`、`api.close()`                                          |
| 全屏         | 默认显示按钮，或 `api.toggleFullscreen()`                                   |
| 分区导航     | 分组设置 `anchor: true`                                                     |
| 校验 / 取值  | `api.validate()`、`api.getValues()`、`api.setValues()`、`api.resetFields()` |
| 自定义底部   | `#footer="{ cancel, submit, submitting }"`                                  |
| 自定义字段   | `#字段prop`，参数为 `{ field, value, disabled, updateValue }`               |
| 提交中锁操作 | `submitting: true` 时禁用关闭和按钮                                         |

`open` 时传入的 `title`、`mode`、`schema`、`values` 会覆盖 hook 的默认值。

## 宽度

未显式传 `size` 时按 schema 推导，十几列的明细表塞进窄抽屉只能看到前两列：

| 情形                                | 宽度                                             |
| ----------------------------------- | ------------------------------------------------ |
| 全屏（`fullscreen` 或点顶部按钮）   | `100%`，优先于其它一切                           |
| 明细表声明了 `columns` 且列宽是像素 | `min(100%, 序号列 + 各列下限 + 操作列 + 内边距)` |
| 明细表没声明列，或列宽写成百分比    | `80%`，换算不出像素就不猜                        |
| 没有明细表的普通表单                | `560px`（推导结果最窄也不低于这个值）            |

求和用的是 `EditableSubTable` 解析列宽的同一份口径，所以抽屉宽度和表格实际渲染宽度不会各算各的；切全屏变宽时表格跟着铺满，右侧不会留空白。

## Props

| 名称                        | 类型                               | 默认值                         | 说明                     |
| --------------------------- | ---------------------------------- | ------------------------------ | ------------------------ |
| `title`                     | `string`                           | `''`                           | 抽屉标题                 |
| `modelValue`                | `boolean`                          | `false`                        | 抽屉显隐，支持 `v-model` |
| `breadcrumb`                | `string`                           | —                              | 标题上方路径文字         |
| `mode`                      | `'create' \| 'edit' \| 'view'`     | `'create'`                     | 表单模式                 |
| `schema`                    | `SchemaFormItem[]`                 | `[]`                           | 字段元数据               |
| `formValues`                | `Record`                           | `{}`                           | 表单值                   |
| `size`                      | `number \| string`                 | 按明细表列宽推导，见「宽度」   | 非全屏宽度               |
| `direction`                 | `'rtl' \| 'ltr' \| 'ttb' \| 'btt'` | `'rtl'`                        | 打开方向                 |
| `fullscreenButton`          | `boolean`                          | `true`                         | 是否显示全屏按钮         |
| `fullscreen`                | `boolean`                          | `false`                        | 初始是否全屏             |
| `normalColumns`             | `number`                           | 跟随 `schemaFormProps.columns` | 常规列数                 |
| `fullscreenColumns`         | `number`                           | 至少 3 列                      | 全屏列数                 |
| `showFooter`                | `boolean`                          | `true`                         | 底部操作栏               |
| `showCancelButton`          | `boolean`                          | `true`                         | 取消按钮                 |
| `showSubmitButton`          | `boolean`                          | `true`                         | 查看模式默认仍会隐藏     |
| `cancelText` / `submitText` | `string`                           | `'取消'` / `'确定'`            | 按钮文案                 |
| `statusText`                | `string`                           | 按 mode 生成                   | 标题右侧状态             |
| `loading`                   | `boolean`                          | `false`                        | 内容加载                 |
| `submitting`                | `boolean`                          | `false`                        | 提交中                   |
| `disabled`                  | `boolean`                          | `false`                        | 整表禁用                 |
| `schemaFormProps`           | 布局属性                           | `{}`                           | 透传给 SchemaForm        |
| `destroyOnClose`            | `boolean`                          | `false`                        | 关闭后是否销毁内容       |
| `closeOnClickModal`         | `boolean`                          | `true`                         | 点击遮罩是否关闭         |
| `closeOnPressEscape`        | `boolean`                          | `true`                         | Esc 是否关闭             |
| `appendToBody`              | `boolean`                          | `true`                         | 是否挂载到 body          |
| `lockScroll`                | `boolean`                          | `true`                         | 是否锁定页面滚动         |
| `drawerProps`               | `Record<string, any>`              | `{}`                           | 透传给 `ElDrawer`        |

## Events

| 名称                         | 参数         | 说明                 |
| ---------------------------- | ------------ | -------------------- |
| `update:modelValue`          | `visible`    | 抽屉显隐变化         |
| `update:formValues`          | `values`     | 表单值变化           |
| `update:fullscreen`          | `fullscreen` | 全屏状态变化         |
| `submit`                     | `values`     | 校验通过后提交       |
| `cancel` / `open` / `closed` | —            | 取消、打开、关闭完成 |

## Slots

| 名称          | 插槽参数                                  | 说明               |
| ------------- | ----------------------------------------- | ------------------ |
| `header`      | `{ fullscreen, title, toggleFullscreen }` | 自定义头部         |
| `footer`      | `{ cancel, submit, submitting }`          | 自定义底部         |
| `default`     | —                                         | 追加到表单后的正文 |
| `{fieldProp}` | `{ field, value, disabled, updateValue }` | 自定义字段         |

## 暴露方法

组件实例上 `defineExpose` 的是 `close()`、`getValues()`、`resetFields()`、`submit()`、`toggleFullscreen()`、`validate()`；受控写法下回填值走 `v-model:form-values`。`useDrawerFormPage` 返回的 `api` 在这几个方法之外还有 `open()`、`setValues()`、`setState()`。

```ts
api.open({ mode: 'edit', title: '编辑', values: row });
api.close();
api.toggleFullscreen();
await api.validate();
api.getValues();
api.setValues({ name: '新名称' });
api.setState({ mode: 'view', title: '商品详情' });
api.resetFields();
await api.submit();
```
