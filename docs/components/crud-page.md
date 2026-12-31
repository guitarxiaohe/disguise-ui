# CrudPage 增删改查页

`CrudPage` 使用一份字段元数据，同时生成搜索表单、`TableEntity` 和 `DrawerFormPage`。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#crud-page)。商品管理主页：一份 `fields` 驱动搜索 / 表格 / 抽屉三侧，含 `pushToolbarActions` 的 label 与 component 两种形态、`pushActions` 的行级 `show`、`exportConfig.onExport` 配 `includeSelectedIds` 按勾选范围导出、`resolveFormValues` 的详情补拉，以及字段插槽与列插槽。

<script setup>
import Basic from './demos/crud-page-basic.vue'
import source from './demos/crud-page-basic.vue?raw'
import Full from './demos/crud-page-full.vue'
import fullSource from './demos/crud-page-full.vue?raw'
import Batch from './demos/crud-page-batch.vue'
import batchSource from './demos/crud-page-batch.vue?raw'
import Sort from './demos/crud-page-sort.vue'
import sortSource from './demos/crud-page-sort.vue?raw'
import fullSchemaSource from './demos/crud-page-schema.ts?raw'
import mockSource from '../.vitepress/mock.ts?raw'

const fullSchemaFile = { name: 'crud-page-schema.ts', source: fullSchemaSource }
const mockFile = { name: 'mock.ts', source: mockSource }
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source" source-name="crud-page-basic.vue" :files="[mockFile]">
    <Basic />
    <template #description>
      查询、新增、编辑、删除都写在这一页里。数据存在内存中，刷新页面会恢复初始示例。
    </template>
  </DemoBlock>
</ClientOnly>

`data` 支持两种形态：

- 数组：直接作为表格数据
- 函数：签名同 `TableEntityDataFetcher`，分页、排序和搜索条件由表格传入

搜索提交后，查询条件会先按 [查询条件归一化](#query-normalize) 处理，再作为 `query` 传给数据函数；点「重置」时 `SearchForm` 抛回复位后的默认条件，组件同样带着它重新请求，不会保留上一次的查询值。两种情况都会回到第 1 页，避免条件换了却停在第 N 页拿到一片空白。

## 全量示例

一份 `fields` 同时覆盖 `SchemaForm` 的全部控件类型和 `TableEntity` 的全部内置单元格，字段定义在 `docs/components/demos/crud-page-schema.ts`，「显示代码」里可切到对应标签页查看。

<ClientOnly>
  <DemoBlock :source="fullSource" source-name="crud-page-full.vue" :files="[fullSchemaFile, mockFile]">
    <Full />
    <template #description>
      点「新增」打开抽屉可以看到全部表单控件；表格里有字典、图片、附件、头像、列表展开和价格单元格。搜索字段超过一行时自动折叠。
    </template>
  </DemoBlock>
</ClientOnly>

| 侧   | 覆盖内容                                                                                                                                                                                      |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 表单 | `text`、`textarea`、`number`、`select`、`radio`、`checkbox`、`switch`、`date`、`datetime`、`cascader`、`async-select`、`picture`、`file`、`upload`、`rich-text`、`slot`、`component`、`group` |
| 表格 | `dict`、`picture`、`file`、`avatar`、`listExpand`、`price` 单元格，以及 `valueType: 'date' / 'datetime'` 日期列                                                                               |

## 字段

字段类型与 `SchemaForm` 相同。表格列由**顶层字段**生成（分组子字段不生成列）：`prop` 映射为 `dataIndex` / `key`，`label` 映射为 `title`。

| 配置            | 说明                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------- |
| `table`         | 默认出现在表格；对象会合并进列配置，`dataIndex` / `key` / `title` 缺省取 `prop` / `prop` / `label`             |
| `table: false`  | 不出现在表格                                                                                                   |
| `form: 对象`    | 覆盖抽屉表单字段配置，`props` 与顶层 `props` 合并                                                              |
| `form: false`   | 不出现在抽屉表单                                                                                               |
| `search: true`  | 复用字段配置生成搜索项；只有**顶层字段**参与搜索                                                               |
| `search: 对象`  | 覆盖搜索项配置（`label`、`hidden`、`required`、`props`、`options` 等），未列入搜索配置的键会合并进控件 `props` |
| `view: false`   | 不出现在查看抽屉；默认查看抽屉包含全部表单字段，外加只在表格里出现的只读列（单号、创建人、时间一类审计字段）   |
| `view: 对象`    | 覆盖查看用的字段配置，`props` 与表单侧解析出的 `props` 合并；插槽列靠它换成可读类型才会进查看抽屉              |
| `type: 'group'` | 只用于表单和搜索，不会生成表格列；分组配置 `search: true` 后组内子字段整体进入搜索区                           |

查看抽屉取的是整行数据：`form: false` 且 `table: false` 的字段视为内部数据，两边都不展示；`type: 'slot'` 的列没有只读形态，默认也排除。配了 `resolveFormValues` 时，详情返回值会盖过列表行，列表行再补上详情没返回的只读列，详情接口不返回审计字段也不会空着。

`translateConfig`（多语言页签和翻译工具条）只作用于抽屉表单：搜索值是单个关键字，`search: true` 不会把它带进搜索区。

`hidden`、`disabled`、`required`、`options` 和 `props` 都可以是函数，读取当前 `mode` 和 `values`。

顶层 `props`、`form.props` 和 `search.props` 都支持对象或 `({ mode, values, updateValue }) => ({ ... })`。函数在渲染时接收所属表单的当前上下文，`values` 是该表单的实时值，`updateValue` 回写当前字段。

控件属性按浅合并处理：表单为「顶层 `props` → `form.props`」；搜索为「顶层 `props` → `search` 平铺控件属性 → `search.props`」，后者覆盖同名属性。`form` 的覆盖不会影响搜索。

```ts
const categoryOptions = ref([]);
const fields: CrudPageField[] = [
  {
    prop: 'category_id',
    label: '分类',
    type: 'cascader',
    table: false,
    props: () => ({
      options: categoryOptions.value,
      props: {
        label: 'name',
        value: 'id',
        children: 'children',
        emitPath: true,
      },
    }),
    form: {
      props: ({ mode }) => ({ clearable: mode === 'create' }),
    },
    search: {
      defaultValue: '',
      props: ({ updateValue }) => ({
        clearable: true,
        fitInputWidth: true,
        onClear: () => updateValue(''),
      }),
    },
  },
];
```

级联选项写成 `props: () => ({ options: categoryOptions.value })`，由外层函数追踪响应式数据；`options` 本身应为数组。

`searchFormProps` 调整搜索区布局，类型 `CrudPageSearchFormProps` 列出的是 `columns`、`collapsedRows`、`disabled`、`labelAlign`、`labelPosition`、`labelWidth`、`mode`、`schema`、`showActions`，含义与 `SearchForm` 同名属性一致；其中 `schema` 传入后会完全接管搜索字段，不再由 `fields.search` 生成。其余 `SearchForm` 属性（如 `labelGap`）不在类型里，但组件是整包透传的，写进来同样生效。搜索区默认让标签贴紧控件（`labelGap: 6`），不会被最长标签顶开。

`searchFormProps.mode` 默认 `'create'`，只决定字段回调里读到的 `mode`；查询区的显隐只看 `hidden`，`hideOnCreate`、`hideOnEdit` 在搜索区不生效（这两个开关描述的是抽屉的新增与编辑），字段上的 `translateConfig` 也不会带进搜索区。

## 提交与删除

| 处理函数                       | 调用时机                                |
| ------------------------------ | --------------------------------------- |
| `onCreate(values)`             | 新增提交。返回 `false` 时不关闭、不刷新 |
| `onUpdate(values, row)`        | 编辑提交                                |
| `onDelete(row)`                | 行内删除                                |
| `onBatchDelete(rows)`          | 批量删除，优先级高于逐行 `onDelete`     |
| `resolveFormValues(mode, row)` | 编辑或查看打开前拉取详情                |

`actions` 不传时按处理函数推导：有 `onUpdate` 加入 `edit`，有 `onDelete` 加入 `delete`；显式传入则覆盖推导结果，`tableProps.showActions` 可单独控制操作列显隐。

## 批量删除与追加工具栏

勾选多行后点「删除选中」：配置了 `onBatchDelete` 时整批一次提交，否则逐行调用 `onDelete`。`pushToolbarActions` 追加的按钮点击后回传 `toolbarAction` 事件。

<ClientOnly>
  <DemoBlock :source="batchSource" source-name="crud-page-batch.vue" :files="[mockFile]">
    <Batch />
    <template #description>
      勾选多行点「删除选中」可整批删除；点「同步数据」触发 toolbarAction。
    </template>
  </DemoBlock>
</ClientOnly>

`pushToolbarActions` 每项的字段：

| 字段        | 类型                            | 说明                                                 |
| ----------- | ------------------------------- | ---------------------------------------------------- |
| `name`      | `string`                        | 唯一标识，无 `component` 时用于 `toolbarAction` 回传 |
| `label`     | `string`                        | 按钮文字，无 `component` 时生效                      |
| `type`      | `'primary' \| 'success' \| ...` | 按钮颜色，默认 `'primary'`                           |
| `component` | `Component \| () => VNode`      | 自定义渲染，传入后忽略 `name` / `label` / `type`     |

## 行拖动排序

`tableProps.rowDraggable` 打开行拖动，完成后触发 `row-sort`，参数 `rows` 是排序后的完整数据，写回数据源即可生效。

<ClientOnly>
  <DemoBlock :source="sortSource">
    <Sort />
    <template #description>
      拖动行左侧把手调整顺序，下方会显示位置变化。
    </template>
  </DemoBlock>
</ClientOnly>

## 导入与导出

`importUrl` 传入后自动接入内置 `ImportDialog`（字符串直接作为导入接口，对象会与 `tableProps.importDialog` 合并）。导出地址取 `exportConfig.url`，未配置时回退 `exportUrl`，两者都没有时点击不发请求；完成后按响应头 `filename` 保存，否则用 `name` 兜底，`name` 也没写时用 `export.xlsx`。

导出请求由 `requestClient.download` 发出，请求体是 `onExport` 的返回值，未配置 `onExport` 时直接提交当前归一化后的查询条件。令牌只随请求头走：`setupDisguise({ getAccessToken })` 注入了访问令牌时带上 `Authorization: Bearer <token>`，不写进请求体，未注入时不带该头。

导出遵循「搜索 + 多选」，但默认不改变既有导出范围：勾选行需要参与导出时设置 `includeSelectedIds: true`，组件按 `exportConfig.idKey ?? rowKey` 取主键逗号串补进 `ids`；未开启、未勾选或一个主键都取不到时都不传 `ids`，由后端按查询条件导出全部；`onExport` 自己返回了 `ids` 时以页面为准、不再注入。导出期间显示全屏加载文案、按钮转为 loading 且不会重复发起。

```ts
// 导入：string 直接作为导入接口，传入后工具栏出现「导入」按钮
<CrudPage :fields="fields" :data="fetchList" import-url="/api/user/import" />

// 导出：url 为下载地址，onExport 的返回值作为请求体（自动附带 Authorization 头）
<CrudPage
  :fields="fields"
  :data="fetchList"
  row-key="userId"
  :export-config="{
    url: '/api/user/export',
    name: '用户列表.xlsx',
    includeSelectedIds: true,
    onExport: ({ queryParams }) => ({ ...queryParams }),
  }"
/>
```

主键字段与 `rowKey` 不同（例如按 `userId` 勾选、接口收 `user_id`）时用 `idKey` 指定；后端把 `ids` 收进 `BaseEntity.params` 再用 `find_in_set` 过滤即可，接口不必新增字段。

`exportConfig` 字段：

| 字段                 | 类型                                | 说明                                                                                                                                      |
| -------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `url`                | `string`                            | 导出下载地址                                                                                                                              |
| `name`               | `string`                            | 兜底文件名，默认 `export.xlsx`                                                                                                            |
| `method`             | `string`                            | 请求方法；不传时沿用宿主 `requestClient.download` 的默认方法                                                                              |
| `includeSelectedIds` | `boolean`                           | 默认 `false`；置为 `true` 才把勾选行主键写进 `ids`，未勾选或取不到主键时不写                                                              |
| `idKey`              | `string`                            | 勾选行取主键的字段，默认用 `rowKey`                                                                                                       |
| `onExport`           | `({ rows, queryParams }) => Record` | 返回随请求提交的参数；`rows` 为勾选行，`queryParams` 为当前查询条件。`queryParmas` 为保留的历史拼写，两者同值传入，新代码用 `queryParams` |

`showImport: false` 隐藏导入按钮，`showExport: false` 隐藏导出按钮；导出按钮只在配了 `exportConfig` 或 `exportUrl` 时出现。导入、导出都依赖后端接口，示例环境未接入。全屏加载也可单独使用，见 [组件 API 总览 · 全局加载](./api-reference#全局加载)。

工具栏和行内按钮的权限在库内判定，走 `useAccess().hasAccessByCodes`，不依赖宿主注册 `v-access` 指令。未配置 `permissionCode`（也没配 `tableProps.permissionCode`）时一律放行；配置后工具栏按 `{code}:add`、`{code}:remove`、`{code}:import`、`{code}:export` 过滤，行内按钮按 `TableEntity` 的 `{code}:query`、`{code}:edit`、`{code}:copy`、`{code}:remove` 过滤。未注入 `setupDisguise({ hasAccess })` 时判定结果默认放行，组件只在开发环境提示一次。

## Props

| 名称                                      | 类型                                        | 默认值             | 说明                                        |
| ----------------------------------------- | ------------------------------------------- | ------------------ | ------------------------------------------- |
| `fields`                                  | `CrudPageField[]`                           | `[]`               | 字段元数据                                  |
| `data`                                    | `Record[] \| TableEntityDataFetcher`        | `[]`               | 表格数据或取数函数                          |
| `rowKey`                                  | `string`                                    | `'id'`             | 行唯一标识                                  |
| `actions`                                 | `TableEntityActionName[]`                   | 按处理函数推导     | 行内按钮                                    |
| `pushToolbarActions`                      | `CrudPageToolbarAction[]`                   | `[]`               | 追加工具栏操作                              |
| `createTitle` / `editTitle` / `viewTitle` | `string`                                    | 新增 / 编辑 / 详情 | 抽屉标题                                    |
| `addButtonText`                           | `string`                                    | `'新增'`           | 新增按钮文案                                |
| `permissionCode`                          | `string`                                    | —                  | 按钮权限前缀                                |
| `showImport`                              | `boolean`                                   | `true`             | 是否显示导入                                |
| `showExport`                              | `boolean`                                   | `true`             | 是否显示导出                                |
| `importUrl`                               | `string \| ImportDialogUrlConfig`           | —                  | 导入接口配置                                |
| `exportUrl`                               | `string`                                    | —                  | 导出地址兜底，`exportConfig.url` 未传时使用 |
| `defaultValues`                           | `Record<string, any>`                       | `{}`               | 新增默认值                                  |
| `confirmDelete`                           | `boolean`                                   | `true`             | 删除前是否确认                              |
| `deleteConfirmText`                       | `string \| (row) => string`                 | 内置文案           | 删除确认文案                                |
| `tableProps`                              | `Partial<TableEntityProps>`                 | `{}`               | 透传给表格                                  |
| `drawerProps`                             | `Partial<DrawerFormPageProps>`              | `{}`               | 透传给抽屉                                  |
| `searchFormProps`                         | `CrudPageSearchFormProps`                   | `{}`               | 搜索表单布局                                |
| `onCreate` / `onUpdate`                   | `Function`                                  | —                  | 新增、更新处理函数                          |
| `onDelete` / `onBatchDelete`              | `Function`                                  | —                  | 单行、批量删除处理函数                      |
| `exportConfig`                            | `ExportConfig`                              | —                  | 自定义导出配置                              |
| `resolveFormValues`                       | `(mode, row?) => Record \| Promise<Record>` | —                  | 打开表单前补充数据                          |

## Events

| 名称            | 参数                        | 说明                     |
| --------------- | --------------------------- | ------------------------ |
| `action`        | `{ action, row }`           | 表格行操作               |
| `rowSort`       | `TableEntityRowSortPayload` | 行拖动完成               |
| `toolbarAction` | `action: string`            | 点击追加的普通工具栏按钮 |

## Slots

| 名称           | 插槽参数                                     | 说明                 |
| -------------- | -------------------------------------------- | -------------------- |
| `prepend`      | —                                            | 搜索区之前的内容     |
| `search`       | `{ values, search, reset }`                  | 完整接管搜索区域     |
| `buttons`      | `{ selectedRows }`                           | 完整接管工具栏按钮   |
| `{dataKey}Col` | `{ row, value, cellData, column, rowIndex }` | 自定义表格列         |
| `actionsCol`   | 同列插槽                                     | 完整接管操作列       |
| `{fieldProp}`  | `{ field, value, disabled, updateValue }`    | 自定义搜索和抽屉字段 |
| `header`       | `{ fullscreen, title, toggleFullscreen }`    | 抽屉头部             |
| `footer`       | `{ cancel, submit, submitting }`             | 抽屉底部             |
| `default`      | —                                            | 追加到抽屉表单之后   |

## 查询条件归一化 {#query-normalize}

内置查询表单与 `search` 插槽共用 `SearchForm` 那份归一化规则（字符串两端去空白、`''` / `null` / `undefined` / `[]` 的键整个剔除、日期区间拆成 `${prop}Start` 与 `${prop}End`），`search`、`reset` 事件以及插槽里 `search()` / `reset()` 交给接口的 payload 因此完全一致，完整规则见 [SearchForm · 查询条件归一化](/components/search-form#query-normalize)。

`getSearchValues()` 返回的就是归一化之后的条件，可直接用于导出、分页请求；查询区隐藏的字段不会出现在里面。

## 暴露方法

| 名称                | 说明                                                                                                                                                           |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `openCreate()`      | 打开新增抽屉                                                                                                                                                   |
| `openEdit(row)`     | 打开编辑抽屉                                                                                                                                                   |
| `openView(row)`     | 打开查看抽屉                                                                                                                                                   |
| `openCopy(row)`     | 以新增模式打开抽屉并预填该行，会去掉 `rowKey`                                                                                                                  |
| `reload(page?)`     | 重新加载表格，可指定页码                                                                                                                                       |
| `close()`           | 关闭抽屉                                                                                                                                                       |
| `getSearchValues()` | 归一化后的查询条件副本                                                                                                                                         |
| `getSelectedRows()` | 获取表格勾选行                                                                                                                                                 |
| `clearSelection()`  | 清空表格勾选                                                                                                                                                   |
| `drawerApi`         | 已废弃：抽屉 API，同 `useDrawerFormPage` 返回值；直接 `open()` 会绕过当前模式与行上下文，请改用 `openCreate` / `openEdit` / `openView` / `openCopy` / `reload` |

```ts
pageRef.value?.openCreate();
pageRef.value?.openEdit(row);
pageRef.value?.openCopy(row);
pageRef.value?.reload(1); // 可传页码
pageRef.value?.getSelectedRows();
pageRef.value?.getSearchValues(); // 归一化后的查询条件
```
