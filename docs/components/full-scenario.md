---
pageClass: docs-wide
---

# 完整业务场景：商品管理

本页用一个连贯的业务——**工业连接器的商品管理**——把 17 个组件各写一份示例：一条数据从搜索、列表、抽屉录入、上传附件与富文本详情、导入导出，到权限控制和用户信息展示，全链路走通。

所有示例共用同一套场景数据与运行时注入（`docs/.vitepress/scenario/`），不复用其它页面用的 `docs/.vitepress/mock.ts`；数据存在内存里，新增、删除、拖拽排序只对当前会话生效。

<script setup>
import ProductPage from './demos/scenario-product-page.vue'
import productPageSource from './demos/scenario-product-page.vue?raw'
import TableStates from './demos/scenario-table-states.vue'
import tableStatesSource from './demos/scenario-table-states.vue?raw'
import TreeCategory from './demos/scenario-tree-category.vue'
import treeCategorySource from './demos/scenario-tree-category.vue?raw'
import PermissionOnline from './demos/scenario-permission-online.vue'
import permissionOnlineSource from './demos/scenario-permission-online.vue?raw'
import SearchDemo from './demos/scenario-search-form.vue'
import searchSource from './demos/scenario-search-form.vue?raw'
import SchemaPlayground from './demos/scenario-schema-playground.vue'
import schemaPlaygroundSource from './demos/scenario-schema-playground.vue?raw'
import DrawerForm from './demos/scenario-drawer-form.vue'
import drawerFormSource from './demos/scenario-drawer-form.vue?raw'
import UserPicker from './demos/scenario-user-picker.vue'
import userPickerSource from './demos/scenario-user-picker.vue?raw'
import UploadLifecycle from './demos/scenario-upload-lifecycle.vue'
import uploadLifecycleSource from './demos/scenario-upload-lifecycle.vue?raw'
import RichText from './demos/scenario-rich-text.vue'
import richTextSource from './demos/scenario-rich-text.vue?raw'
import ImportDemo from './demos/scenario-import-dialog.vue'
import importSource from './demos/scenario-import-dialog.vue?raw'
import Misc from './demos/scenario-misc.vue'
import miscSource from './demos/scenario-misc.vue?raw'

import { setupScenarioRuntime } from '../.vitepress/scenario/runtime'
import fieldsSource from './demos/scenario-fields.ts?raw'
import widgetsSource from './demos/scenario-widgets.ts?raw'
import accessSource from '../.vitepress/theme/access.ts?raw'
import dataSource from '../.vitepress/scenario/data.ts?raw'
import runtimeSource from '../.vitepress/scenario/runtime.ts?raw'

const fieldsFile = { name: 'scenario-fields.ts', source: fieldsSource }
const widgetsFile = { name: 'scenario-widgets.ts', source: widgetsSource }
const accessFile = { name: 'theme/access.ts', source: accessSource }
const dataFile = { name: 'scenario/data.ts', source: dataSource }
const runtimeFile = { name: 'scenario/runtime.ts', source: runtimeSource }

// 页面加载时注入一次；示例组件各自调用会让首个示例在注入前挂载。
setupScenarioRuntime()
</script>

## 场景设定 {#scenario-setup}

商品实体 `goods` 有 30 多个字段，刻意包含真实项目里最容易踩坑的形态：

| 维度   | 本场景里的取值形态                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------- |
| 文本   | 单行、多行、只读纯文本、需要复制的编号、需要多语言（5 种语言）的名称与详情                                           |
| 选项   | 字典驱动（品牌 / 品类 / 状态 / 单位 / 币种）、静态数组、随其它字段变化的动态选项、多选级联（区域）与末级级联（分类） |
| 数值   | 价格（表格用划线价单元格）、库存区间校验、重量精度、以「分」存储但按「元」录入的自定义控件                           |
| 关联   | 供应商（远程分页 + 弹窗选择 + 按表单值收窄候选）、审核人（用户候选 + 头像单元格）、创建人（用户字段映射）            |
| 附件   | 图集（多图 + 裁剪 + 拖拽排序）、主图（单图 + 水印）、规格附件（多类型）、说明书（`upload` 类型）                     |
| 富文本 | 商品详情，工具栏追加自定义按钮与自定义组件，图片可拖拽缩放、上传失败可重试                                           |
| 边界   | 空值、加载失败的图片、`null` 字典值、缺货行、待归类节点、只读查看态                                                  |

字段元数据写在 `docs/components/demos/scenario-fields.ts` 里，**一份声明驱动三处**：`table` 生成表格列、`form` 生成抽屉表单、`search` 生成搜索项；值为 `false` 表示该侧不出现，写成对象表示「出现并覆盖配置」。

自定义控件（复选框协议、元↔分换算、富文本字数统计）在 `docs/components/demos/scenario-widgets.ts`。

## 运行时注入 {#runtime-injection}

本页在 `<script setup>` 里调用一次 `setupScenarioRuntime()`（实现在 `docs/.vitepress/scenario/runtime.ts`），页面内所有示例共用同一份注入，示例组件不再各自调用。它做的是宿主应用 `main.ts` 里该做的事：

| 注入项               | 场景里的作用                                                                            |
| -------------------- | --------------------------------------------------------------------------------------- |
| `fetchAllDictData`   | 商品相关字典（品牌带自定义色、状态带语义色）+ 与基础 mock 同键的系统字典，避免互相覆盖  |
| `uploadFile`         | 分阶段进度的上传实现；文件名以 `fail` 开头必定失败，用于演示失败态与重试                |
| `request`            | `getBaseUrl` / 下载 / 上传三个入口，导入导出的接口模式走它                              |
| `fetchAllUserData`   | 6 个用户，头像为内联 SVG，供头像单元格与用户抽屉取数                                    |
| `userLookupFields`   | `createBy` / `updateBy` / `auditor` → `userName` 的字段映射，行数据里只有字符串也能查人 |
| `userOnline`         | 响应式在线 ID 集合，模拟宿主收到推送后的共享状态                                        |
| `translateLanguages` | 5 种语言，其中 `ar` 用于验证多语言字段的 RTL 表现                                       |
| `hasAccess`          | 默认全部放行；权限演示往 `scenarioRevokedCodes` 里写编码来实时增减按钮                  |
| `registerEntity`     | 注册 `supplier`、`category` 两个实体，取数走 `paginateLocally`，`params` 会逐键收窄     |

## 1. CrudPage：一页搞定搜索、表格与抽屉 {#crud-page}

<ClientOnly>
  <DemoBlock :source="productPageSource" source-name="scenario-product-page.vue" :files="[fieldsFile, widgetsFile, dataFile, runtimeFile]">
    <ProductPage />
    <template #description>
      点「新增」把控件全过一遍；点「查看」看详情态，字段都换成文本与图片附件单元格；勾选几行再点「批量删除」；拖动行手柄验证行排序；「导入」「导出」按钮分别接自定义流程与接口直传——导出带上当前搜索条件，勾选行时 CSV 只包含勾选行，过程中有全屏加载。工具栏的「归档已下架」读取当前勾选行，旁边的「自定义按钮」是 <code>pushToolbarActions</code> 的 component 形态。
    </template>
  </DemoBlock>
</ClientOnly>

`fields` 是唯一入口，其余配置按「谁负责什么」分给四个对象：

| 配置                                            | 负责                                                                |
| ----------------------------------------------- | ------------------------------------------------------------------- |
| `data`                                          | 函数形态，签名同 `TableEntityDataFetcher`，收到分页 / 排序 / 搜索值 |
| `actions` + `pushActions`（在 `tableProps` 内） | 操作列按钮，行级 `show` 控制显隐                                    |
| `tableProps`                                    | 把任意 `TableEntity` 属性透传给内部表格（含 `importDialog`）        |
| `drawerProps`                                   | 把任意 `DrawerFormPage` 属性透传给抽屉                              |
| `searchFormProps`                               | 把任意 `SearchForm` 属性透传给搜索区                                |

本例覆盖到的能力：

- **详情补拉**：`resolveFormValues(mode, row)` 让抽屉先展示行数据、详情接口返回后覆盖，编辑大表单时不必等接口。
- **行级显隐**：`pushActions` 里的「一键下架」只在 `row.status === 'on'` 时出现。
- **权限**：`permission-code="goods"` 使操作码拼成 `goods:edit`、`goods:remove`（见第 4 节）。
- **导出范围**：`exportConfig.onExport({ rows, queryParams })` 返回的对象即请求体；勾选行的主键要配 `includeSelectedIds: true` 才会写进 `payload.ids`，不勾选就按当前搜索条件导出全部，导出期间显示全屏加载。
- **插槽**：搜索区的 `#createTime` 与表单里的 `#rating` 是字段插槽（名等于 `prop`），`#statusCol` 是列插槽（名等于 `dataKey` + `Col`），会接管该列渲染。
- **事件**：`@action` 收自定义操作、`@row-sort` 收行拖拽、`@toolbar-action` 收工具栏按钮 `name`。

`onCreate` / `onUpdate` / `onDelete` / `onBatchDelete` 返回 Promise 时表格会自动等待并刷新。

## 2. TableEntity：选择、持久化与单元格 {#table-entity}

<ClientOnly>
  <DemoBlock :source="tableStatesSource" source-name="scenario-table-states.vue" :files="[dataFile]">
    <TableStates />
    <template #description>
      勾选行、拖动列宽、在「列设置」里隐藏或换序，然后刷新页面——偏好按 <code>storage-key</code> 恢复。切换到单选模式后表头不再有全选框，勾选列在未选中时显示序号。
    </template>
  </DemoBlock>
</ClientOnly>

| 能力             | 本例写法                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 受控选择         | `:selected-keys` + `@update:selected-keys`，命令式用 `setSelectedKeys()` / `clearSelection()` / `getSelectedRows()` / `getSelectedCount()` |
| 单元格类型       | `dict`、`price`、`picture`、`listExpand`，以及 `valueType: 'date' / 'datetime'`                                                            |
| 函数式 cellProps | `price` 列按当前行决定币种符号与是否显示划线价——`cellProps` 支持对象与函数两种形态                                                         |
| 列插槽           | `#nameCol` 在名称后面补一个「缺货」标签                                                                                                    |
| 工具栏           | `#buttons` 插槽放自定义按钮                                                                                                                |
| 排序             | 列上 `sortable: true`，点表头切换升 / 降 / 不排序                                                                                          |

`listExpand` 单元格接收对象数组（按 `labelKey` 取文案）或多行字符串（按换行拆分），超出 `max` 折叠，`unit` 是角标文案。

## 3. TableEntity：树形分类 {#tree-category}

<ClientOnly>
  <DemoBlock :source="treeCategorySource" source-name="scenario-tree-category.vue" :files="[dataFile]">
    <TreeCategory />
    <template #description>
      展开箭头默认落在第一列，<code>expand-column-key</code> 指定落点，<code>indent-size</code> 调缩进。拖动行手柄只会在同一父级内交换顺序，「待归类」被 <code>row-drag-disabled</code> 命中后既不能拖也不能当落点。第二张表的子节点字段叫 <code>subs</code>。
    </template>
  </DemoBlock>
</ClientOnly>

- `v-model:expanded-row-keys` 是受控展开，因此「展开全部 / 收起全部」由外部改数组即可；非受控时组件自己维护。
- `@row-expand` 回传 `{ rowData, expanded }`，`@row-sort` 回传 `{ rows, oldIndex, newIndex, parentRowKey }`，根层的 `parentRowKey` 为 `null`。
- 树数据要放进 `ref`：排序回写后组件才会重渲染。`tree-children-key` 只做渲染换算，不改写行数据本身。

## 4. 权限码与在线状态 {#permission-online}

<ClientOnly>
  <DemoBlock :source="permissionOnlineSource" source-name="scenario-permission-online.vue" :files="[runtimeFile, dataFile, accessFile]">
    <PermissionOnline />
    <template #description>
      下面的按钮往 <code>hasAccess</code> 的判定结果里注入「已收回」的编码，表格操作列会实时增减——注意查看固定映射成 <code>goods:query</code>、删除映射成 <code>goods:remove</code>。在线状态改的是共享的 ID 集合，表格单元格与独立组件同时刷新。
    </template>
  </DemoBlock>
</ClientOnly>

| 组件           | 权限 / 状态相关配置                                                                                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| TableEntity    | `permission-code`（拼成 `{code}:{action}`）、`actions`、`pushActions[].name`、`showColumnSettings`；无权限的按钮直接不渲染                                                          |
| UserAvatarInfo | `enable-drawer`、`v-model:drawer-visible`、`openDrawer()`、`drawer-fields`（局部优先于全局 `userAvatarDrawerFields`）、`drawer-props`、`#drawer-avatar` / `#drawer-name` / 默认插槽 |

库本身不导出指令，按钮权限也在库内判定：`CrudPage` 工具栏的增删导入导出与 `TableEntity` 的操作列都调用 `useAccess().hasAccessByCodes(['{code}:{action}'])`，判定结果来自 `setupDisguise({ hasAccess })`，不依赖宿主注册 `v-access` 指令。没有配 `permissionCode` 或未注入 `hasAccess` 时一律放行，只在开发环境提示一次；无权限的按钮不渲染而不是隐藏。宿主仍可以自己注册名为 `access` 的指令处理业务侧元素的显隐，文档站在 `docs/.vitepress/theme/index.ts` 的 `enhanceApp` 里注册了一份可用实现（`docs/.vitepress/theme/access.ts`，见上方源码），供示例里的宿主按钮使用：判定复用同一个编码集合，再用 `effectScope` + `watch` 跟踪变化，收回编码时把元素的 `display` 置为 `none`，恢复时还原。

## 5. SearchForm：折叠、联动与外部驱动 {#search-form}

<ClientOnly>
  <DemoBlock :source="searchSource" source-name="scenario-search-form.vue" :files="[runtimeFile]">
    <SearchDemo />
    <template #description>
      字段数超过 <code>columns × collapsedRows</code> 才出现「展开 / 收起」。「关键字」是 <code>hidden</code> 函数示例（名称为空时隐藏）。关掉 <code>showActions</code> 后按钮交给外部，用实例上的 <code>search()</code> / <code>reset()</code> / <code>getValues()</code> 驱动。输入框里按回车等同点击搜索。
    </template>
  </DemoBlock>
</ClientOnly>

SearchForm 是 SchemaForm 的搜索外壳：字段配置写法完全一致，额外负责列数、折叠、回车提交，以及**选择类控件改值即自动搜索**。日期区间没有内置控件，用 `type: 'slot'` 接自定义选择器。

## 6. SchemaForm：全部字段类型与联动 {#schema-form}

<ClientOnly>
  <DemoBlock :source="schemaPlaygroundSource" source-name="scenario-schema-playground.vue" :files="[widgetsFile, runtimeFile]">
    <SchemaPlayground />
    <template #description>
      切换 <code>mode</code> 到 view 观察详情态：每个字段都换成文本、字典标签、图片与附件单元格，多语言字段逐个语言给文本，不再摆禁用控件；只有配了 <code>readonly</code> 的文本字段才带复制按钮。「加急」演示 <code>disabled</code> 函数只在新增时可改；「上架声明」演示 <code>required</code> 函数依赖状态；「品类 = 套装」时编码规则会跨字段报错。
    </template>
  </DemoBlock>
</ClientOnly>

17 种 `type` 全部在场：`text`、`textarea`、`number`、`select`、`radio`、`checkbox`、`switch`、`date`、`datetime`、`cascader`、`async-select`、`picture`、`file`、`upload`、`rich-text`、`slot`、`component`，外加 `group` 容器。

| 联动写法                                      | 本例位置                                                                                  |
| --------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `hidden` / `disabled` / `required` 的函数形态 | 副标题、加急、上架声明、尺寸分组                                                          |
| `options` 的函数形态                          | 计量单位按「可拆分销售」切换候选                                                          |
| 跨字段校验                                    | `rules[].validator` 的第四个参数是整张表单的值                                            |
| 异步校验                                      | 供应商最多 2 个，`asyncValidator` 内 `throw`                                              |
| `props` 的函数形态                            | 划线价的 placeholder 与失焦自动纠正（可读 `values` 和 `updateValue`）                     |
| `component` 覆盖内置控件                      | `type: 'number'` 换成「输入元、存分」的控件，配 `valueExtractor`                          |
| 非标准 v-model 协议                           | 对象形态 `{ component, modelProp, updateEvent }`                                          |
| 布局                                          | `span`（24 栅格）、`newRow`、分组 `anchor` 锚点导航、`itemGap` / `labelGap` / `underline` |
| 其它                                          | `tip`、`defaultValue`、`hideOnCreate`、`readonly` + `copyable`、`translateConfig`         |

暴露方法：`validate()`、`clearValidate()`、`resetFields()`、`getValues()`；事件 `@field-change(field, value)`。

## 7. DrawerFormPage：受控组件与命令式两种写法 {#drawer-form-page}

<ClientOnly>
  <DemoBlock :source="drawerFormSource" source-name="scenario-drawer-form.vue" :files="[runtimeFile]">
    <DrawerForm />
    <template #description>
      组件形态把显隐、表单值、模式全部交给外部；<code>useDrawerFormPage</code> 形态由 <code>api.open()</code> 携带一次性配置。两种写法都演示了「提交失败保持打开」：组件形态不自动关闭、由调用方收；composable 的 <code>onSubmit</code> 返回 <code>false</code> 即不关闭。
    </template>
  </DemoBlock>
</ClientOnly>

| 分区 | 可接管的内容                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 头部 | `title`、`status-text`、`fullscreen-button`，或整个 `#header` 插槽（拿到 `fullscreen` / `title` / `toggleFullscreen`）                                 |
| 主体 | `schema` + `normal-columns` / `fullscreen-columns`、字段插槽、默认插槽（表单之后的滚动内容区）                                                         |
| 底部 | `cancel-text` / `submit-text`，或整个 `#footer` 插槽（拿到 `submit` / `cancel` / `submitting`）                                                        |
| 状态 | `loading`（详情回填中）、`submitting`、`mode` 三态                                                                                                     |
| 实例 | 组件形态 `validate()` / `submit()` / `resetFields()` / `toggleFullscreen()`；composable `open()` / `setValues()` / `setState()` / `toggleFullscreen()` |

`close-on-click-modal` 关掉后只能靠按钮关闭；`submitting` 期间取消按钮无效，避免提交中关窗。

## 8. AsyncSelect 与 DialogList：远程选人选供应商 {#async-select-dialog-list}

<ClientOnly>
  <DemoBlock :source="userPickerSource" source-name="scenario-user-picker.vue" :files="[dataFile, runtimeFile]">
    <UserPicker />
    <template #description>
      <code>perPage</code> 调成 3 后，下拉里滚到底会追加下一页并在底部显示加载条；输入关键字走远程搜索。回显已选值时组件会带上 <code>selectedValues</code> 再取一次数，所以 fetcher 必须支持「按值过滤」。第三个下拉传了 <code>columns</code> 才出现弹窗选择按钮。
    </template>
  </DemoBlock>
</ClientOnly>

| 数据源写法   | 说明                                                                          |
| ------------ | ----------------------------------------------------------------------------- |
| `:fetcher`   | `({ keyword, page, per_page, params, selectedValues }) => { items, total }`   |
| `entity-key` | 取 `registerEntity` 注册的实体，连 `columns`、`dialogTitle` 一起复用          |
| `:options`   | 本地数组，不启用异步；`flag` 渲染成左侧图标，`subtitle` 需配合 `subtitle-key` |
| `dict-code`  | 选项来自 `fetchAllDictData` 缓存                                              |

DialogList 独立使用时，列上的 `search` 元数据生成弹窗内搜索表单，`filter-params` 与搜索值合并后作为 `params` 交给 `fetcher`（同名时搜索值覆盖）。点击确定时 `update:modelValue` 回传 key（`multiple: false` 时是单个 key 或 `null`），`@confirm` 回传选中的行对象；实例上只暴露内部表格引用 `tableRef`，分页选择交给它。AsyncSelect 的实例另有 `reload()` 与 `allItems`。

## 9. 上传家族：值形态、状态与失败重试 {#upload-family}

<ClientOnly>
  <DemoBlock :source="uploadLifecycleSource" source-name="scenario-upload-lifecycle.vue" :files="[dataFile, runtimeFile]">
    <UploadLifecycle />
    <template #description>
      上传实现按 10 / 42 / 76 / 100 推进进度。把文件名改成以 <code>fail</code> 开头（例如 <code>fail-a.png</code>）即可复现失败态：失败项不写入 <code>v-model</code>，删除后重新选择可再次上传。第三个标签页里最后一张图故意用了不存在的地址，看组件的占位表现。
    </template>
  </DemoBlock>
</ClientOnly>

| 组件          | 值形态                                                  | 独有能力                                                                                                                                              |
| ------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| PictureUpload | `string` / 逗号分隔串 / `string[]` / `AttachmentData[]` | `maxCount`、`crop`、`dimensions`、`baseFolder`、`addWatermark`、拖拽排序、`errorMessage` / `selected` / `showPreview` / `showDownload` / `showRemove` |
| FileUpload    | `AttachmentData` / `AttachmentData[]`                   | `maxSize`、视频弹窗预览、多文件并发与拖动排序                                                                                                         |
| ImageUpload   | 只有 `string`                                           | 头像尺寸场景，无多图、无裁剪、无进度百分比                                                                                                            |

`accept` 在四个入口共用同一份归一化（`src/components/file-upload/composables/accept.ts`），归一化结果同时写进 `input[accept]` 和上传前校验，不会出现「选择器能选中、校验却拒绝」：**裸后缀自动补点**，`.` 开头按文件名后缀匹配、含 `/` 按 MIME 匹配且 `image/*` 归一为 `image/` 前缀，`*`、`*/*` 与空数组表示不限制，比较忽略大小写。识别不出 `file.type` 的本地文件只有后缀规则能命中，所以推荐显式写成带点的 `.pdf` 或带斜杠的 `image/*`。

## 10. RichTextEditor：详情编辑与图片操作 {#rich-text-editor}

<ClientOnly>
  <DemoBlock :source="richTextSource" source-name="scenario-rich-text.vue" :files="[widgetsFile, runtimeFile]">
    <RichText />
    <template #description>
      工具栏末尾追加了三个自定义工具：两个按钮形态（其中一个 <code>disabled</code> 读当前 HTML，插入过规格表就变灰）和一个组件形态。图片可拖拽四角缩放、可在工具栏里精确填宽高；上传中的图片显示进度，失败的图片保留原位并提供「重试 / 删除」。
    </template>
  </DemoBlock>
</ClientOnly>

`rich-text-tools` 数组项的写法：给 `onClick` 渲染成按钮（`icon` / `order` / `visible` / `disabled` 可用函数读取上下文），给 `component` 直接渲染组件（收到 `context` 与 `disabled`）。context 里同时有编辑器能力（`value` / `getValue` / `updateValue` / `editable`）与表单上下文（`formData` / `getFormData` / `mode`），因此同一个工具在查看态能自动禁用。

事件 `update:modelValue(html)`；插槽 `toolbar-append`；暴露 `editor` 与 `clearFormat()`。

## 11. ImportDialog：自定义流程与接口直传 {#import-dialog}

<ClientOnly>
  <DemoBlock :source="importSource" source-name="scenario-import-dialog.vue" :files="[dataFile, runtimeFile]">
    <ImportDemo />
    <template #description>
      自定义模式走「上传 → 确认数据 → 字段映射 → 导入」，两个开关可以分别跳过中间步骤。<code>submitImport</code> 里调 <code>onProgress(percent, message)</code> 推进度条，返回 <code>success: false</code> 会展示失败标题与 <code>detail</code> 明细并触发 <code>@error</code>。关掉「模拟全部成功」可看到部分失败的明细表。
    </template>
  </DemoBlock>
</ClientOnly>

| 模式       | 触发条件                          | 特点                                                                                |
| ---------- | --------------------------------- | ----------------------------------------------------------------------------------- |
| 自定义解析 | 提供 `parseFile` + `submitImport` | 有步骤条，可 `skipSteps`，可 `#desc-title` / `#desc-content` / `#after-upload` 插槽 |
| 接口直传   | 只提供 `api`                      | 无步骤条，用注入的 `request` 上传；`template-url` + `template-method` 下载模板      |

没配 `template-url` 时，模板下载按钮只发 `@download-template` 事件，需要自己处理；`template-show` 控制按钮显隐。事件：`@success`、`@error`、`@file-change`、`@download-template`、`@cancel`；`reset-on-close` 让每次打开都是干净状态。

## 12. DictTag / ImagesView / BaseCard / DisguiseIcon {#misc-widgets}

<ClientOnly>
  <DemoBlock :source="miscSource" source-name="scenario-misc.vue" :files="[dataFile, runtimeFile]">
    <Misc />
    <template #description>
      字典标签依次取 <code>color</code>、<code>cssClass</code>，语义色走内置样式、其它值当自定义色值；匹配不到字典直接显示原始值，空值显示 <code>--</code>。图片叠放按 <code>max-stack</code>，<code>size &lt; 80</code> 时不显示数量角标；点任意一层进入全屏预览。卡片阴影来自全局 <code>cardShadow</code>。
    </template>
  </DemoBlock>
</ClientOnly>

- **DictTag**：`code`（或别名 `dict-type`）+ `value`，支持数字值；`label` / `color` 可覆盖字典结果。
- **ImagesView**：`images`、`size`、`maxStack`、`offset`、`#empty`；失败图层显示占位图标。
- **BaseCard**：只负责按全局配置套 `shadow` 并透传其余属性与插槽给 `ElCard`，调用方传的 `shadow` 会被覆盖。
- **DisguiseIcon**：把 `icon` 拼成 `disguiseicon-{name}`（可用 `class-name` 替换前缀）后透传给 `ElIcon`，字体文件由宿主引入——文档站没加载字体，所以这里只有尺寸占位。

## 组件职责速查 {#responsibility-map}

| 组件                                           | 在这个场景里负责                                                      | 上文位置 |
| ---------------------------------------------- | --------------------------------------------------------------------- | -------- |
| [CrudPage](/components/crud-page)              | 一份 `fields` 生成搜索 + 表格 + 抽屉，串起增删改查与导入导出          | §1       |
| [TableEntity](/components/table-entity)        | 虚拟化列表、选择、列设置持久化、单元格类型、行/树拖拽、操作列与权限码 | §2 §3 §4 |
| [SearchForm](/components/search-form)          | 搜索区折叠、联动隐藏、回车提交、外部驱动                              | §5       |
| [SchemaForm](/components/schema-form)          | 控件渲染、校验、联动、只读态、多语言、自定义组件接入                  | §6       |
| [DrawerFormPage](/components/drawer-form-page) | 录入抽屉的外壳：头部 / 主体 / 底部 / 状态，两种写法                   | §7       |
| [AsyncSelect](/components/async-select)        | 供应商与选人示例的远程下拉（分页、搜索、回显、弹窗选择）              | §8       |
| [DialogList](/components/dialog-list)          | 弹窗内多/单选供应商，也可被 AsyncSelect 复用                          | §8       |
| [PictureUpload](/components/picture-upload)    | 主图与图集：裁剪、尺寸限制、多图排序、失败重试                        | §9       |
| [FileUpload](/components/file-upload)          | 规格附件与说明书：多文件、类型与大小限制、视频预览                    | §9       |
| [ImageUpload](/components/image-upload)        | 用户头像这类单图小尺寸上传                                            | §9       |
| [RichTextEditor](/components/rich-text-editor) | 商品详情正文与自定义工具栏                                            | §10      |
| [ImportDialog](/components/import-dialog)      | 批量导入的两条链路（前端解析 / 接口直传）                             | §11      |
| [DictTag](/components/dict-tag)                | 状态、品牌等字典值着色                                                | §12      |
| [ImagesView](/components/images-view)          | 表格与详情里的图片叠放预览                                            | §12      |
| [UserAvatarInfo](/components/user-avatar-info) | 头像 + 姓名 + 在线点 + 资料抽屉                                       | §4 §12   |
| [BaseCard](/components/base-card)              | 统一阴影的卡片外壳                                                    | §12      |
| [DisguiseIcon](/components/disguise-icon)      | iconfont 类名图标封装                                                 | §12      |

## 落地时的注意事项 {#gotchas}

- **`fields` 的三侧覆盖**：`table: false` / `form: false` / 不写 `search` 决定字段出现在哪一侧；分组（`type: 'group'`）只参与表单与搜索，不生成表格列，且不支持再嵌套分组。
- **`CrudPage` 的表格列来自顶层字段**，`prop` → `dataIndex` / `key`，`label` → `title`。
- **导入后需要自己刷新**：`CrudPage` 不会在 `importSuccess` 之后自动重载列表，在 `tableProps.importDialog` 里配 `@success` 或调用实例的 `reload()`。
- **`TableEntity` 的 `importDialog` 只转发部分属性**，需要完整能力时直接在外层放独立 `ImportDialog` 并用 `openImport()` 打开。
- **查看态就是整表 `readonly`**：`mode: 'view'` 把每个字段换成文本 / DictTag / 图片附件单元格 / 只读明细表，不出现禁用控件。区别只在复制按钮——字段自己声明 `readonly: true` 才默认带 `copyable`，整表查看态默认不带。
- **`DialogList` 的弹窗宽度**通过 `dialog-width` 交给弹窗容器的 `width`（数字按 px，空值回退 `960px`），不再拼 Tailwind 的 `w-[…]` 任意值类，宿主没有对应工具类也能生效。
- **场景数据是内存态**：刷新页面即恢复初始 26 条商品，方便反复演示新增、删除与排序，不要把它当持久化后端。
