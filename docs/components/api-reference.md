# 组件 API 总览

本页集中列出组件库顶层组件的全部公开属性，末尾另有导出的工具函数。组件类型以源码中的 TypeScript 定义为准；`—` 表示没有默认值或该属性为必填项。

## AsyncSelect

| 属性            | 类型                                                  | 默认值                   | 说明                                               |
| --------------- | ----------------------------------------------------- | ------------------------ | -------------------------------------------------- |
| `modelValue`    | `string \| number \| null \| Array<string \| number>` | —                        | 当前选中值                                         |
| `multiple`      | `boolean`                                             | `false`                  | 是否多选                                           |
| `fetcher`       | `AsyncSelectDataFetcher`                              | —                        | 分页、搜索和回显取数函数                           |
| `options`       | `Record<string, any>[]`                               | `[]`                     | 本地固定选项                                       |
| `dictCode`      | `string`                                              | —                        | 字典编码；未传 `fetcher` 时使用                    |
| `columns`       | `ColumnsItem[]`                                       | `[]`                     | 弹窗列表列配置                                     |
| `dialogSelect`  | `boolean`                                             | —                        | 是否显示弹窗选择入口；不传时配了 `columns` 即开启  |
| `params`        | `Record<string, any>`                                 | —                        | 固定附加条件，随每次取数交给 `fetcher` 的 `params` |
| `detailFetcher` | `AsyncSelectDetailFetcher`                            | —                        | 已选值的批量详情查询，用于回显                     |
| `valueKey`      | `string`                                              | `'id'`                   | 选项值字段名                                       |
| `labelKey`      | `string`                                              | 自动取第一列或 `'label'` | 选项标签字段名                                     |
| `subtitleKey`   | `string`                                              | `''`                     | 副标题字段名                                       |
| `placeholder`   | `string`                                              | 内置文案                 | 占位文案                                           |
| `disabled`      | `boolean`                                             | `false`                  | 是否禁用                                           |
| `dialogTitle`   | `string`                                              | 内置文案                 | 弹窗标题                                           |
| `perPage`       | `number`                                              | `20`                     | 下拉与弹窗分页条数                                 |

`fetcher`、`dictCode`、`options` 的优先级为 `fetcher` > `dictCode` > `options`，同时配置时开发模式会提示一次。事件除 `update:modelValue`、`change` 外还有取数失败抛出的 `error(cause)`；实例暴露 `reload()`、`retry()` 与 `allItems`。

## BaseCard

`BaseCard` 没有自定义 Props。除 `shadow` 由 `setupDisguise({ cardShadow })` 控制外，其他属性、事件和插槽全部透传给 Element Plus `ElCard`。

## CrudPage

| 属性                 | 类型                                          | 默认值                     | 说明                                        |
| -------------------- | --------------------------------------------- | -------------------------- | ------------------------------------------- |
| `fields`             | `CrudPageItem[]`                              | `[]`                       | 字段元数据                                  |
| `data`               | `Record[] \| TableEntityDataFetcher`          | `[]`                       | 表格数据或异步取数函数                      |
| `rowKey`             | `string`                                      | `'id'`                     | 行唯一字段                                  |
| `actions`            | `TableEntityActionName[]`                     | 按处理函数推导             | 行操作按钮                                  |
| `pushToolbarActions` | `CrudPageToolbarAction[]`                     | `[]`                       | 追加工具栏操作                              |
| `createTitle`        | `string`                                      | `'新增'`                   | 新增抽屉标题                                |
| `editTitle`          | `string`                                      | `'编辑'`                   | 编辑抽屉标题                                |
| `viewTitle`          | `string`                                      | `'详情'`                   | 查看抽屉标题                                |
| `addButtonText`      | `string`                                      | `'新增'`                   | 新增按钮文案                                |
| `permissionCode`     | `string`                                      | —                          | 权限编码前缀                                |
| `showImport`         | `boolean`                                     | `true`                     | 是否显示导入                                |
| `showExport`         | `boolean`                                     | `true`                     | 是否显示导出                                |
| `importUrl`          | `string \| ImportDialogUrlConfig`             | —                          | 导入接口配置                                |
| `exportUrl`          | `string`                                      | —                          | 导出接口地址；`exportConfig.url` 未配时用它 |
| `defaultValues`      | `Record<string, any>`                         | `{}`                       | 新增默认值                                  |
| `confirmDelete`      | `boolean`                                     | `true`                     | 删除前是否确认                              |
| `deleteConfirmText`  | `string \| ((row) => string)`                 | `'确定要删除这条数据吗？'` | 删除确认文案                                |
| `tableProps`         | `Partial<TableEntityProps>`                   | `{}`                       | 表格属性                                    |
| `searchFormProps`    | `CrudPageSearchFormProps`                     | `{}`                       | 搜索表单属性                                |
| `drawerProps`        | `Partial<DrawerFormPageProps>`                | `{}`                       | 抽屉属性                                    |
| `onCreate`           | `(values) => boolean \| void \| Promise`      | —                          | 新增处理函数                                |
| `onUpdate`           | `(values, row) => boolean \| void \| Promise` | —                          | 编辑处理函数                                |
| `onDelete`           | `(row) => boolean \| void \| Promise`         | —                          | 单行删除处理函数                            |
| `onBatchDelete`      | `(rows) => boolean \| void \| Promise`        | —                          | 批量删除处理函数                            |
| `exportConfig`       | `ExportConfig`                                | —                          | 自定义导出配置                              |
| `resolveFormValues`  | `(mode, row?) => Record \| Promise<Record>`   | —                          | 打开编辑或详情前补充数据                    |

### CrudPageSearchFormProps

`collapsedRows`、`columns`、`disabled`、`labelAlign`、`labelPosition`、`labelWidth`、`mode`、`schema`、`showActions`，含义与 `SearchForm` 同名属性一致。`mode` 默认 `'create'`，只作为字段条件函数的上下文，查询区的显隐只看 `hidden`，`hideOnCreate` / `hideOnEdit` 在这里不生效。

### ExportConfig

| 字段                 | 类型                                | 说明                                                                                                              |
| -------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `url`                | `string`                            | 导出下载地址；未配时回退 `CrudPage` 的 `exportUrl`                                                                |
| `name`               | `string`                            | 保存文件名（必填）；响应头没有 `content-disposition` 时使用，留空回退 `export.xlsx`                               |
| `method`             | `string`                            | 请求方法；不传时沿用宿主 `requestClient.download` 的默认方法                                                      |
| `idKey`              | `string`                            | 勾选行取主键的字段，默认用 `CrudPage` 的 `rowKey`                                                                 |
| `includeSelectedIds` | `boolean`                           | 默认 `false`；置为 `true` 才把勾选行主键的逗号串写进 `ids`                                                        |
| `onExport`           | `({ rows, queryParams }) => Record` | 返回随请求提交的参数；`rows` 为勾选行，`queryParams` 为当前查询条件。`queryParmas` 是保留的历史拼写，两者同值传入 |

导出走注入的 `requestClient.download`，并自动带上 `Authorization: Bearer <token>` 请求头，令牌来自 `setupDisguise({ getAccessToken })`，不会写进请求体。开启 `includeSelectedIds` 且确实取到主键时才传 `ids`，未勾选或一个主键都取不到时不传，由后端按查询条件导出全部；`onExport` 自行返回 `ids` 时不再注入。导出期间显示全屏加载、按钮置为 loading。导出按钮只在配了 `exportConfig` 或 `exportUrl` 且通过 `{permissionCode}:export` 判定时出现。

## DialogList

| 属性           | 类型                                    | 默认值    | 说明                                        |
| -------------- | --------------------------------------- | --------- | ------------------------------------------- |
| `visible`      | `boolean`                               | —         | 弹窗显隐                                    |
| `modelValue`   | `any \| any[]`                          | —         | 当前选中值                                  |
| `multiple`     | `boolean`                               | `true`    | 是否多选                                    |
| `fetcher`      | `(params) => Promise<{ items, total }>` | —         | 分页取数函数                                |
| `columns`      | `ColumnsItem[]`                         | `[]`      | 列配置                                      |
| `rowKey`       | `string`                                | `'id'`    | 行唯一字段                                  |
| `dialogTitle`  | `string`                                | `''`      | 弹窗标题                                    |
| `dialogWidth`  | `number \| string`                      | `'960px'` | 弹窗宽度                                    |
| `tableHeight`  | `number`                                | `420`     | 表格高度                                    |
| `perPage`      | `number`                                | `20`      | 每页条数                                    |
| `filterParams` | `Record<string, any>`                   | `{}`      | 作为 `params` 传给 `fetcher` 的额外筛选条件 |

`dialogWidth` 交给弹窗容器的 `width`（数字按 px，空值回退 `960px`），不再拼 Tailwind 的 `w-[…]` 任意值类。事件：`update:visible`、`update:modelValue`、`confirm(rows)`。`columns[].search` 生成顶部查询区，提交与重置只丢掉值为 `undefined` 的键、不会重置页码。

## DictTag

| 属性       | 类型                       | 默认值 | 说明                             |
| ---------- | -------------------------- | ------ | -------------------------------- |
| `code`     | `string`                   | `''`   | 字典编码                         |
| `dictType` | `string`                   | `''`   | `code` 的兼容别名                |
| `value`    | `string \| number \| null` | `null` | 字典值                           |
| `label`    | `string \| number \| null` | `null` | 直接指定显示文字，优先于字典结果 |
| `color`    | `string \| null`           | `null` | 语义色或 CSS 颜色                |

## DisguiseIcon

| 属性        | 类型     | 默认值           | 说明             |
| ----------- | -------- | ---------------- | ---------------- |
| `icon`      | `string` | `''`             | 图标名           |
| `className` | `string` | `'disguiseicon'` | 字体图标类名前缀 |

其余属性透传给 `ElIcon`。

## DrawerFormPage

| 属性                 | 类型                               | 默认值         | 说明                                  |
| -------------------- | ---------------------------------- | -------------- | ------------------------------------- |
| `modelValue`         | `boolean`                          | `false`        | 抽屉显隐                              |
| `title`              | `string`                           | `''`           | 标题                                  |
| `breadcrumb`         | `string`                           | —              | 标题上方路径文字                      |
| `statusText`         | `string`                           | 按模式生成     | 标题右侧状态                          |
| `mode`               | `'create' \| 'edit' \| 'view'`     | `'create'`     | 表单模式                              |
| `schema`             | `SchemaFormItem[]`                 | `[]`           | 字段配置                              |
| `formValues`         | `Record<string, any>`              | `{}`           | 表单值                                |
| `size`               | `number \| string`                 | 按 schema 推导 | 非全屏宽度，见 DrawerFormPage「宽度」 |
| `direction`          | `'btt' \| 'ltr' \| 'rtl' \| 'ttb'` | `'rtl'`        | 打开方向                              |
| `fullscreenButton`   | `boolean`                          | `true`         | 是否显示全屏按钮                      |
| `fullscreen`         | `boolean`                          | `false`        | 是否全屏                              |
| `normalColumns`      | `number`                           | 表单列数       | 普通模式列数                          |
| `fullscreenColumns`  | `number`                           | 至少 `3`       | 全屏模式列数                          |
| `showFooter`         | `boolean`                          | `true`         | 是否显示底部操作栏                    |
| `showCancelButton`   | `boolean`                          | `true`         | 是否显示取消按钮                      |
| `showSubmitButton`   | `boolean`                          | `true`         | 是否显示提交按钮；查看模式始终隐藏    |
| `cancelText`         | `string`                           | `'取消'`       | 取消文案                              |
| `submitText`         | `string`                           | `'确定'`       | 提交文案                              |
| `loading`            | `boolean`                          | `false`        | 内容加载状态                          |
| `submitting`         | `boolean`                          | `false`        | 提交状态                              |
| `disabled`           | `boolean`                          | `false`        | 是否禁用整表                          |
| `destroyOnClose`     | `boolean`                          | `false`        | 关闭后是否销毁内容                    |
| `closeOnClickModal`  | `boolean`                          | `true`         | 点击遮罩是否关闭                      |
| `closeOnPressEscape` | `boolean`                          | `true`         | Esc 是否关闭                          |
| `appendToBody`       | `boolean`                          | `true`         | 是否挂载到 body                       |
| `lockScroll`         | `boolean`                          | `true`         | 是否锁定页面滚动                      |
| `drawerProps`        | `Record<string, any>`              | `{}`           | 透传给 `ElDrawer`                     |
| `schemaFormProps`    | `DrawerFormSchemaProps`            | `{}`           | 透传给 `SchemaForm`                   |

## EditableSubTable

明细行表格。列由 `SubTableColumn[]` 描述，单元格复用 `SchemaForm` 的字段引擎（字典缓存、`registerEntity` 实体、日期数字格式化、只读呈现）；实体列还可用 `fill` 把选中记录的字段回填到同一行的其它列。操作列宽度按当前语言的按钮文案算。完整列配置与示例见 [EditableSubTable](/components/editable-sub-table)。

| 属性          | 类型                              | 默认值    | 说明                                |
| ------------- | --------------------------------- | --------- | ----------------------------------- |
| `modelValue`  | `Record<string, any>[]`           | `[]`      | 行数组                              |
| `columns`     | `SubTableColumn[]`                | —         | 列定义                              |
| `prop`        | `string`                          | —         | 外层字段 prop，用于拼单元格校验路径 |
| `context`     | `FieldContext`                    | —         | 透传给单元格的表单上下文            |
| `readonly`    | `boolean`                         | `false`   | 查看态                              |
| `disabled`    | `boolean`                         | `false`   | 禁用控件                            |
| `defaultRow`  | `object \| ((index) => object)`   | —         | 新增行初值                          |
| `addable`     | `boolean`                         | `true`    | 新增按钮                            |
| `removable`   | `boolean`                         | `true`    | 删除按钮                            |
| `copyable`    | `boolean`                         | `false`   | 复制行，副本剔除 `rowKey`           |
| `showIndex`   | `boolean`                         | `true`    | 首列行号                            |
| `showSummary` | `boolean`                         | 自动      | 合计行                              |
| `maxRows`     | `number`                          | —         | 行数上限                            |
| `rowKey`      | `string`                          | 行下标    | 行主键                              |
| `maxHeight`   | `number \| string`                | —         | 表体最大高度                        |
| `size`        | `'large' \| 'default' \| 'small'` | `'small'` | 单元格控件尺寸                      |
| `description` | `string`                          | 行数      | 表格上方说明                        |
| `emptyText`   | `string`                          | 自动      | 空表文案                            |

事件：`update:modelValue(rows)`、`change(rows)`、`add(row, index)`、`remove(row, index)`；动态插槽（名等于列的 `slot` 或 `prop`，仅 `type: 'slot'` 渲染）参数为 `{ row, index, column, value, disabled, updateValue }`；实例方法：`addRow(values?)`、`removeRow(index)`、`getRows()`。

## FileUpload

| 属性           | 类型                                           | 默认值                 | 说明                                                    |
| -------------- | ---------------------------------------------- | ---------------------- | ------------------------------------------------------- |
| `modelValue`   | `string \| AttachmentData \| AttachmentData[]` | `''`                   | 文件值                                                  |
| `disabled`     | `boolean`                                      | `false`                | 是否禁用                                                |
| `maxSize`      | `number`                                       | `2000`                 | 单个文件大小上限，MB                                    |
| `accept`       | `string[]`                                     | `[]`                   | 允许的文件类型，`[]` 不限制；归一化后按后缀或 MIME 匹配 |
| `width`        | `number`                                       | `200`                  | 已废弃：当前实现未使用，尺寸请用外层容器控制            |
| `height`       | `number`                                       | `40`                   | 已废弃：当前实现未使用，尺寸请用外层容器控制            |
| `showPreview`  | `boolean`                                      | `true`                 | 是否显示预览                                            |
| `showDownload` | `boolean`                                      | `true`                 | 是否显示下载                                            |
| `showRemove`   | `boolean`                                      | `true`                 | 是否显示删除                                            |
| `fileName`     | `string`                                       | —                      | 自定义显示文件名                                        |
| `placeholder`  | `string`                                       | 内置文案（`点击上传`） | 占位文案                                                |
| `selected`     | `boolean`                                      | `false`                | 是否显示选中状态                                        |
| `errorMessage` | `string`                                       | `''`                   | 错误状态文案                                            |
| `maxCount`     | `number`                                       | `1`                    | 最大文件数；大于 1 时启用多文件模式                     |
| `baseFolder`   | `string`                                       | —                      | OSS 保存目录，相对 `attachment/v3`，随上传请求透传      |
| `addWatermark` | `boolean`                                      | —                      | 图片上传时叠加中心水印                                  |
| `silent`       | `boolean`                                      | `false`                | 静默模式，不弹内置的成功/失败提示                       |

`accept` 的归一化与 ImageUpload、PictureUpload、ImportDialog 共用一份实现：裸后缀自动补点，`.` 开头按文件名后缀匹配、含 `/` 按 MIME 匹配（`image/*` 归一为 `image/` 前缀），`*`、`*/*` 与空数组不限制，比较忽略大小写。

## ImageUpload

| 属性         | 类型       | 默认值                                                       | 说明                                   |
| ------------ | ---------- | ------------------------------------------------------------ | -------------------------------------- |
| `modelValue` | `string`   | `''`                                                         | 图片 URL                               |
| `accept`     | `string[]` | `['image/png', 'image/jpeg', 'image/svg+xml', 'image/webp']` | 允许的类型，归一化后按后缀或 MIME 匹配 |
| `disabled`   | `boolean`  | `false`                                                      | 是否禁用                               |
| `height`     | `number`   | `96`                                                         | 预览高度，px                           |
| `maxSize`    | `number`   | `5`                                                          | 大小上限，MB                           |
| `width`      | `number`   | `96`                                                         | 预览宽度，px                           |

上传走 `setupDisguise({ uploadFile })` 注入的上传服务；除 `update:modelValue` 外，仅上传失败时抛出 `error(error: Error)`，类型与大小校验不通过只弹内置提示、不抛事件。

## ImagesView

| 属性       | 类型       | 默认值 | 说明           |
| ---------- | ---------- | ------ | -------------- |
| `images`   | `string[]` | `[]`   | 图片地址       |
| `size`     | `number`   | `80`   | 缩略图边长，px |
| `maxStack` | `number`   | `3`    | 最大叠放层数   |
| `offset`   | `number`   | `6`    | 每层偏移量，px |

## ImportDialog

| 属性              | 类型                                             | 默认值              | 说明                                                              |
| ----------------- | ------------------------------------------------ | ------------------- | ----------------------------------------------------------------- |
| `modelValue`      | `boolean`                                        | `false`             | 弹窗显隐                                                          |
| `api`             | `string`                                         | —                   | 导入上传接口                                                      |
| `templateUrl`     | `string`                                         | —                   | 模板下载接口                                                      |
| `templateMethod`  | `'GET' \| 'POST'`                                | `'POST'`            | 模板下载方法                                                      |
| `templateName`    | `string`                                         | 内置文案            | 模板下载文件名；未传取 `components.importDialog.templateFileName` |
| `title`           | `string`                                         | 内置文案            | 标题                                                              |
| `defaultMode`     | `ImportDialogMode`                               | `'create'`          | 默认导入模式                                                      |
| `modes`           | `ImportDialogModeOption[]`                       | 内置新增、更新      | 导入模式列表；当前无选择入口                                      |
| `accept`          | `string[]`                                       | `['.xls', '.xlsx']` | 允许的类型，归一化后按后缀或 MIME 匹配                            |
| `maxSize`         | `number`                                         | `5`                 | 文件大小上限，MB                                                  |
| `maxPreviewCount` | `number`                                         | `100`               | 预览汇总文案中的最大统计行数                                      |
| `tips`            | `string[]`                                       | 内置文案            | 上传提示                                                          |
| `importDesc`      | `string`                                         | —                   | 导入说明文字，未传不显示                                          |
| `skipSteps`       | `Array<'preview' \| 'mapping'>`                  | `[]`                | 跳过的流程步骤，跳过后上传确认即直接导入                          |
| `targetFields`    | `ImportDialogTargetField[]`                      | `[]`                | 目标字段                                                          |
| `parseFile`       | `(payload) => Promise<ImportDialogParseResult>`  | —                   | 自定义解析                                                        |
| `submitImport`    | `(payload) => Promise<ImportDialogSubmitResult>` | —                   | 自定义提交                                                        |
| `resetOnClose`    | `boolean`                                        | `true`              | 关闭后是否重置                                                    |
| `uploadProps`     | `Partial<UploadProps>`                           | `{}`                | 透传给内部 `ElUpload`，同名属性以此为准                           |
| `templateShow`    | `boolean`                                        | `true`              | 是否显示「下载模板」行                                            |

事件：`update:modelValue`、`downloadTemplate`、`fileChange`、`success`、`error`、`cancel`。插槽：`desc-title`、`desc-content`、`after-upload`。无暴露方法。

`submitImport` 返回 `successCount` / `failureCount`（数字）时结果页追加一行「成功 {success} 条，失败 {failure} 条」，缺失的一侧按 `0` 计；直传模式下这两个值从上传接口响应里同名的数字字段取。模板下载请求期间下载按钮禁用，不会重复发起。

## PictureUpload

| 属性           | 类型                                                       | 默认值        | 说明                                                               |
| -------------- | ---------------------------------------------------------- | ------------- | ------------------------------------------------------------------ |
| `modelValue`   | `string \| string[] \| AttachmentData \| AttachmentData[]` | `''`          | 图片值；为数组时进入多图模式                                       |
| `disabled`     | `boolean`                                                  | `false`       | 是否禁用                                                           |
| `maxSize`      | `number`                                                   | `5`           | 单图大小上限，MB                                                   |
| `accept`       | `string[]`                                                 | `['image/*']` | 允许的类型，归一化后按后缀或 MIME 匹配                             |
| `width`        | `number`                                                   | `96`          | 预览宽度，px                                                       |
| `height`       | `number`                                                   | `96`          | 预览高度，px                                                       |
| `showPreview`  | `boolean`                                                  | `true`        | 是否显示预览                                                       |
| `showDownload` | `boolean`                                                  | `true`        | 是否显示下载                                                       |
| `showRemove`   | `boolean`                                                  | `true`        | 是否显示删除                                                       |
| `selected`     | `boolean`                                                  | `false`       | 是否显示选中状态                                                   |
| `errorMessage` | `string`                                                   | `''`          | 错误状态文案                                                       |
| `baseFolder`   | `string`                                                   | `''`          | OSS 保存目录，相对 `attachment/v3`                                 |
| `addWatermark` | `boolean`                                                  | —             | 是否给图片加中心水印                                               |
| `maxCount`     | `number`                                                   | —             | 最大图片数；传 `1` 强制单图，未传时 `v-model` 为数组即多图且不限数 |
| `silent`       | `boolean`                                                  | `false`       | 静默模式，不弹内置的成功/失败与校验提示                            |
| `crop`         | `PictureCropOptions`                                       | —             | 上传前裁剪配置；支持开关、固定比例、结果格式和输出质量             |
| `dimensions`   | `PictureDimensionOptions`                                  | —             | 最终图片固定或最小/最大像素尺寸限制                                |

`PictureCropOptions`：`enabled?`、`aspectRatio?`、`aspectRatios?`、`mimeType?`、`quality?`。`aspectRatios` 的元素格式为 `{ label: string, value: number | null }`，其中 `null` 表示自由比例。

`PictureDimensionOptions`：`width?`、`height?`、`minWidth?`、`minHeight?`、`maxWidth?`、`maxHeight?`。

插槽：`placeholder`（或默认插槽）、`loading`、`picture`。详见 [PictureUpload](/components/picture-upload)。

## RichTextEditor

| 属性                     | 类型                      | 默认值        | 说明                                                 |
| ------------------------ | ------------------------- | ------------- | ---------------------------------------------------- |
| `modelValue`             | `string`                  | `''`          | HTML 内容                                            |
| `editable`               | `boolean`                 | `true`        | 是否可编辑                                           |
| `placeholder`            | `string`                  | 内置文案      | 占位文案                                             |
| `maxHeight`              | `string`                  | `'400px'`     | 编辑区域最大高度                                     |
| `imageUploadConcurrency` | `number`                  | `3`           | 同时在途的图片上传数量                               |
| `imageBaseFolder`        | `string`                  | `'rich-text'` | 图片上传的 OSS 目录                                  |
| `imageMaxSize`           | `number`                  | `5`           | 单张图片体积上限，MB；粘贴的 base64 图同样受限       |
| `imageMaxCount`          | `number`                  | `10`          | 一次最多插入的图片数量，`0` 不限制                   |
| `imageAlt`               | `string`                  | —             | 插入图片的 `alt`；不传回退文件名，空串表示装饰性图片 |
| `richTextTools`          | `RichTextTool[]`          | `[]`          | 自定义工具                                           |
| `toolContext`            | `Record<string, unknown>` | `{}`          | 传给自定义工具的额外上下文                           |

事件 `update:modelValue(html: string)`；插槽 `toolbar-append`；暴露 `editor`、`clearFormat()`。详见 [RichTextEditor](/components/rich-text-editor)。

## SchemaForm

| 属性                   | 类型                            | 默认值     | 说明                                              |
| ---------------------- | ------------------------------- | ---------- | ------------------------------------------------- |
| `modelValue`           | `Record<string, any>`           | `{}`       | 表单数据                                          |
| `columns`              | `number`                        | `1`        | 栅格列数                                          |
| `disabled`             | `boolean`                       | `false`    | 是否禁用整表                                      |
| `underline`            | `boolean`                       | `false`    | 输入框是否只显示下边框                            |
| `labelAlign`           | `'center' \| 'left' \| 'right'` | —          | 标签文字对齐                                      |
| `itemGap`              | `number \| string`              | `30`       | 表单项纵向间距                                    |
| `groupGap`             | `number \| string`              | `0`        | 分组额外间距                                      |
| `labelGap`             | `number \| string`              | `20`       | 标签与控件间距                                    |
| `labelPosition`        | `'left' \| 'right' \| 'top'`    | `'top'`    | 标签位置                                          |
| `labelWidth`           | `number \| string`              | `'auto'`   | 标签宽度                                          |
| `loading`              | `boolean`                       | `false`    | 加载状态                                          |
| `mode`                 | `'create' \| 'edit' \| 'view'`  | `'create'` | 表单模式                                          |
| `schema`               | `SchemaFormItem[]`              | `[]`       | 字段配置                                          |
| `ignoreModeVisibility` | `boolean`                       | `false`    | 忽略 `hideOnCreate` / `hideOnEdit`，只认 `hidden` |

事件 `update:modelValue(values)`、`field-change(field, value)`；动态插槽（名等于字段 `prop`，仅 `type: 'slot'` 渲染）参数为 `{ field, value, disabled, updateValue }`；实例方法类型为 `SchemaFormExpose`（已从包入口导出）：`validate()`、`clearValidate()`、`resetFields()`（复位到组件自管的初值快照并清空校验态）、`getValues()`（可见字段取当前值，隐藏字段仅在改动过后带上，非 schema 键原样保留）。详见 [SchemaForm](/components/schema-form)。

### SchemaForm 字段属性

| 属性              | 类型                              | 默认值          | 说明                                                      |
| ----------------- | --------------------------------- | --------------- | --------------------------------------------------------- |
| `type`            | `FieldType`                       | —               | 控件类型；含表格专用的 `listExpand`，表单侧按只读文本渲染 |
| `prop`            | `string`                          | —               | 表单字段名                                                |
| `label`           | `string`                          | —               | 标签                                                      |
| `component`       | `Component \| string \| config`   | —               | 自定义组件                                                |
| `copyable`        | `boolean`                         | 跟随 `readonly` | 只读时是否显示复制按钮                                    |
| `defaultValue`    | `any`                             | —               | 默认值                                                    |
| `disabled`        | `boolean \| (context) => boolean` | `false`         | 是否禁用                                                  |
| `hideOnCreate`    | `boolean`                         | `false`         | 新增时隐藏                                                |
| `hideOnEdit`      | `boolean`                         | `false`         | 编辑时隐藏                                                |
| `hidden`          | `boolean \| (context) => boolean` | `false`         | 是否隐藏                                                  |
| `newRow`          | `boolean`                         | `false`         | 是否另起一行                                              |
| `placeholder`     | `string`                          | 自动生成        | 占位文案                                                  |
| `props`           | `Record \| (context) => Record`   | `{}`            | 底层控件属性                                              |
| `readonly`        | `boolean`                         | `false`         | 是否只读                                                  |
| `required`        | `boolean \| (context) => boolean` | `false`         | 是否必填                                                  |
| `rules`           | `FormItemRule[]`                  | `[]`            | 校验规则                                                  |
| `span`            | `number`                          | 按列数均分      | 24 栅格占位                                               |
| `tip`             | `string`                          | —               | 控件下提示                                                |
| `translateConfig` | `TranslateConfig`                 | —               | 多语言编辑配置                                            |
| `apiOptions`      | `ApiFieldOptions`                 | —               | 异步选择配置                                              |
| `dictCode`        | `string`                          | —               | 字典编码                                                  |
| `optionSource`    | `'api' \| 'dict' \| 'static'`     | —               | 选项来源                                                  |
| `options`         | `FieldOption[] \| resolver`       | —               | 静态或动态选项                                            |

### SchemaForm 明细行字段

`type: 'array'` 的字段在通用属性之外还有：

| 属性         | 类型                            | 默认值 | 说明                                              |
| ------------ | ------------------------------- | ------ | ------------------------------------------------- |
| `columns`    | `SubTableColumn[]`              | —      | 明细列定义，顺序即列顺序                          |
| `defaultRow` | `object \| ((index) => object)` | —      | 新增一行的初值                                    |
| `minRows`    | `number`                        | —      | 行数下限，独立于 `required`；初值缺失时按它补空行 |
| `maxRows`    | `number`                        | —      | 行数上限，达到后收起新增按钮                      |
| `props`      | `SchemaSubTableProps`           | `{}`   | 透传给 `EditableSubTable` 的呈现配置              |

`required` 校验"至少一行"，单元格的必填与 `rules` 由列定义给出并挂到外层 `ElForm`，因此 `validate()` 一次校验整单。详见 [EditableSubTable](/components/editable-sub-table)。

### SchemaForm 分组属性

| 属性           | 类型                     | 默认值  | 说明             |
| -------------- | ------------------------ | ------- | ---------------- |
| `type`         | `'group'`                | —       | 固定值           |
| `label`        | `string`                 | —       | 分组标签         |
| `children`     | `SchemaFormGroupChild[]` | —       | 子字段           |
| `description`  | `string`                 | —       | 锚点分组说明     |
| `disabled`     | `FieldCondition`         | `false` | 整组禁用         |
| `hideOnCreate` | `boolean`                | `false` | 新增时隐藏       |
| `hideOnEdit`   | `boolean`                | `false` | 编辑时隐藏       |
| `hidden`       | `FieldCondition`         | `false` | 是否隐藏         |
| `anchor`       | `boolean`                | `false` | 是否加入锚点导航 |
| `newRow`       | `boolean`                | `false` | 是否另起一行     |
| `span`         | `number`                 | `24`    | 24 栅格占位      |
| `tip`          | `string`                 | —       | 辅助提示         |

## SearchForm

| 属性            | 类型                            | 默认值     | 说明                                     |
| --------------- | ------------------------------- | ---------- | ---------------------------------------- |
| `modelValue`    | `Record<string, any>`           | `{}`       | 搜索值                                   |
| `collapsedRows` | `number`                        | `2`        | 收起时显示行数                           |
| `columns`       | `number`                        | `4`        | 列数                                     |
| `disabled`      | `boolean`                       | `false`    | 是否禁用                                 |
| `labelAlign`    | `'center' \| 'left' \| 'right'` | `'left'`   | 标签文字对齐                             |
| `labelGap`      | `number \| string`              | `6`        | 标签与控件的间距                         |
| `labelPosition` | `'left' \| 'right' \| 'top'`    | `'left'`   | 标签位置                                 |
| `labelWidth`    | `number \| string`              | `'auto'`   | 标签宽度                                 |
| `mode`          | `'create' \| 'edit' \| 'view'`  | `'create'` | 传给字段条件函数的模式，不影响查询区显隐 |
| `schema`        | `SearchFormItem[]`              | `[]`       | 搜索字段                                 |
| `showActions`   | `boolean`                       | `true`     | 是否显示搜索、重置和展开按钮             |

事件 `search(query)`、`reset(query)` 的参数都是归一化后的查询条件；内部字段渲染复用 `SchemaForm` 并开启 `ignoreModeVisibility`，因此字段的显隐只认 `hidden`，`hideOnCreate` / `hideOnEdit` 在查询区不生效。实例暴露 `getValues()`（归一化后的查询条件）、`validate()`、`reset()`、`search()`。归一化规则见 [SearchForm · 查询条件归一化](/components/search-form#query-normalize)。

## TableEntity

| 属性                     | 类型                                 | 默认值               | 说明                                                                 |
| ------------------------ | ------------------------------------ | -------------------- | -------------------------------------------------------------------- |
| `columns`                | `ColumnsItem[]`                      | `[]`                 | 列配置                                                               |
| `data`                   | `Record[] \| TableEntityDataFetcher` | `[]`                 | 数据或异步取数函数                                                   |
| `height`                 | `number \| \`${number}%\``           | `'100%'`             | 表格高度；百分比按表格起始位置到视口底部的可用空间计算，例如 `'50%'` |
| `rowHeight`              | `number`                             | `40`                 | 行高                                                                 |
| `cache`                  | `number`                             | `1`                  | 可视区外预渲染行数                                                   |
| `width`                  | `number`                             | 容器宽度             | 表格宽度                                                             |
| `selectable`             | `boolean`                            | `true`               | 是否可选择                                                           |
| `multiple`               | `boolean`                            | `true`               | 是否多选                                                             |
| `rowKey`                 | `string`                             | `'id'`               | 行唯一字段                                                           |
| `selectedKeys`           | `any[]`                              | `[]`                 | 已选 key                                                             |
| `tree`                   | `boolean`                            | `false`              | 是否树形表格                                                         |
| `treeChildrenKey`        | `string`                             | `'children'`         | 子节点字段                                                           |
| `expandColumnKey`        | `string`                             | `''`                 | 展开列字段                                                           |
| `expandedRowKeys`        | `TableEntityRowKey[]`                | —                    | 受控展开行                                                           |
| `defaultExpandedRowKeys` | `TableEntityRowKey[]`                | `[]`                 | 默认展开行                                                           |
| `indentSize`             | `number`                             | `12`                 | 树节点缩进                                                           |
| `iconSize`               | `number`                             | `12`                 | 展开图标尺寸                                                         |
| `total`                  | `number`                             | 异步结果或 `0`       | 总条数                                                               |
| `per_page`               | `number`                             | `100`                | 每页条数                                                             |
| `current_page`           | `number`                             | `1`                  | 当前页                                                               |
| `query`                  | `Record<string, any>`                | `{}`                 | 异步查询条件                                                         |
| `showPagination`         | `boolean`                            | `true`               | 是否显示分页                                                         |
| `showActions`            | `boolean`                            | `true`               | 是否显示操作列                                                       |
| `maxVisibleActions`      | `number`                             | —                    | 已废弃兼容属性                                                       |
| `actionColumnWidth`      | `number`                             | —                    | 操作列宽配置                                                         |
| `actionColumnTitle`      | `string`                             | `''`                 | 操作列标题                                                           |
| `actions`                | `TableEntityActionName[]`            | `['edit', 'delete']` | 内置操作                                                             |
| `pushActions`            | `TableEntityPushAction[]`            | `[]`                 | 追加操作                                                             |
| `rowDraggable`           | `boolean`                            | `false`              | 是否可拖动排序                                                       |
| `rowDragHandle`          | `string`                             | —                    | 拖动把手选择器                                                       |
| `rowDragDisabled`        | `(row) => boolean`                   | —                    | 禁止拖动判断                                                         |
| `resizable`              | `boolean`                            | `true`               | 是否可调整列宽                                                       |
| `minColumnWidth`         | `number`                             | `30`                 | 最小列宽                                                             |
| `showColumnSettings`     | `boolean`                            | `true`               | 是否显示列设置                                                       |
| `permissionCode`         | `string`                             | `''`                 | 权限编码前缀                                                         |
| `importDialog`           | `TableEntityImportDialogConfig`      | —                    | 内置导入弹窗配置                                                     |

### ColumnsItem 扩展属性

除 Element Plus `Column` 属性外，还支持 `width`、`dataKey`、`dataIndex`、`headerAlign`、`verticalAlign`、`type`、`dictCode`、`dictType`、`maxPreviewCount`、`cellProps`、`props`、`sortable`、`sortOrder` 和 `valueType`。

事件：`update:selectedKeys`、`selection-change`、`update:current_page`、`update:page`、`pageChange`、`update:per_page`、`change`、`refresh`、`handle-action`、`update:expandedRowKeys`、`expandedRowsChange`、`rowExpand`、`rowSort`、`importSuccess`、`importError`。插槽：`buttons`、`{dataKey}Col`（`{dataKey}` 为列字段名）、`actionsCol`。暴露 `reload(page?)`、`getSelectedRows()`、`clearSelection()`、`getSelectedCount()`、`setSelectedKeys(keys)`、`openImport()`。详见 [TableEntity](/components/table-entity)。

## UserAvatarInfo

| 属性               | 类型                      | 默认值   | 说明                                                                           |
| ------------------ | ------------------------- | -------- | ------------------------------------------------------------------------------ |
| `userId`           | `number \| string`        | —        | 用户 ID；传入后展示在线状态角标                                                |
| `name`             | `string`                  | —        | 展示名称                                                                       |
| `nickName`         | `string`                  | `''`     | 昵称，优先于 `name` 展示                                                       |
| `subtitle`         | `string`                  | `''`     | 副标题，优先于 `deptName`                                                      |
| `deptName`         | `string`                  | `''`     | 部门名称                                                                       |
| `src`              | `string`                  | —        | 头像地址                                                                       |
| `gender`           | `UserAvatarGenderInput`   | —        | 性别；`'male'` / `'female'` 时展示角标并着色                                   |
| `sex`              | `string`                  | `''`     | 性别编码，`'0'` 男 / `'1'` 女                                                  |
| `size`             | `number`                  | `30`     | 头像尺寸                                                                       |
| `avatar`           | `Record<string, unknown>` | —        | 透传给 `ElAvatar`                                                              |
| `drawerAvatarSize` | `number`                  | `64`     | 抽屉头像尺寸                                                                   |
| `age`              | `number \| string`        | —        | 年龄                                                                           |
| `workYears`        | `number \| string`        | —        | 工龄                                                                           |
| `email`            | `string`                  | —        | 邮箱（抽屉详情展示）                                                           |
| `phone`            | `string`                  | —        | 手机号（抽屉详情展示）                                                         |
| `department`       | `string`                  | —        | 部门（抽屉详情展示，未传时回退 `deptName`）                                    |
| `jobLevel`         | `string`                  | —        | 职级                                                                           |
| `enableDrawer`     | `boolean`                 | `true`   | 是否允许打开详情抽屉                                                           |
| `drawerTitle`      | `string`                  | 内置文案 | 抽屉标题                                                                       |
| `drawerSize`       | `number \| string`        | `'40%'`  | 抽屉宽度                                                                       |
| `drawerProps`      | `Record<string, unknown>` | —        | 透传给 `ElDrawer`                                                              |
| `drawerFields`     | `UserAvatarDrawerField[]` | —        | 抽屉详情卡片字段配置，优先于全局 `userAvatarDrawerFields`，不传时为默认 8 字段 |
| `drawerVisible`    | `boolean`                 | `false`  | 详情抽屉显隐模型                                                               |

事件：`update:drawerVisible`。插槽：`avatar`、`name`、`subtitle`、`default`、`drawer-avatar`、`drawer-name`。暴露方法：`openDrawer()`、`closeDrawer()`。 `UserAvatarDrawerField`：`{ key, label?, icon?, value? }`，用于配置抽屉详情卡片字段，也可通过 `setupDisguise({ userAvatarDrawerFields })` 全局注入。

在线状态通过 `setupDisguise({ userOnline })` 全局注入，支持在线用户 ID 数组、Vue `ref` 或 getter。组件按 `userId` 自动匹配，详见 [在线状态](./user-avatar-info.md#在线状态)。

## 全局加载

组件库另外导出 `openGlobalLoading` 与 `withGlobalLoading`，用于导出、批量提交等需要盖住整页的耗时操作。两者按调用次数计数，嵌套或并发时只有最后一次关闭才会收起遮罩；`CrudPage` 的导出已内置，无需页面再接。

```ts
import { openGlobalLoading, withGlobalLoading } from 'disguise-ui';

// 推荐：任务结束（含异常）自动关闭
await withGlobalLoading(() => exportAll(), { text: '正在导出，请稍候…' });

// 需要跨回调手动收尾时使用句柄
const loading = openGlobalLoading({ text: '正在导出，请稍候…' });
try {
  await exportAll();
} finally {
  loading.close();
}
```

| 函数                | 参数                                  | 返回                    | 说明                                   |
| ------------------- | ------------------------------------- | ----------------------- | -------------------------------------- |
| `openGlobalLoading` | `LoadingOptions?`                     | `{ close: () => void }` | 打开全屏加载，`close` 幂等，可重复调用 |
| `withGlobalLoading` | `() => Promise<T>`、`LoadingOptions?` | `Promise<T>`            | 包裹异步任务，任务结束或抛错时自动关闭 |

`LoadingOptions` 与 Element Plus `ElLoading.service` 一致（`text`、`background`、`svg` 等），默认 `fullscreen: true`、`lock: true`。

## 其他导出

除组件与上面的加载函数外，包入口还导出原先只在内层使用的工具：实体注册的 `registerEntity`、`getEntity`、`unregisterEntity`、`clearEntities`、`paginateLocally` 与 `EntityDefinition` / `EntityFetchParams` / `EntityFetchResult` 类型；运行时的 `useAccess`、`$t` / `t`、`uploadFileApi`、`formatDate` / `formatDateTime`、`DICT_DATA_ALL_QUERY_KEY`、`USER_DATA_ALL_QUERY_KEY` 以及 `DictValueItem` 类型。宿主做二次封装或写自定义单元格时可以直接从 `disguise-ui` 取，不必再摸内部路径。
