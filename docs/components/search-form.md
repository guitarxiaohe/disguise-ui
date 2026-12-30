# SearchForm 搜索表单

基于 `SchemaForm` 的查询表单，带折叠、重置和查询按钮。`CrudPage` 内部默认使用它。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#search-form)。超过 `columns × collapsedRows` 才出现折叠按钮、`hidden` 函数控制字段显隐、选择类控件改值即自动搜索，以及 `showActions: false` 时由外部调用 `search()` / `reset()` / `getValues()`。

<script setup>
import Basic from './demos/search-form-basic.vue'
import source from './demos/search-form-basic.vue?raw'
import Collapse from './demos/search-form-collapse.vue'
import collapseSource from './demos/search-form-collapse.vue?raw'
import Quick from './demos/search-form-quick.vue'
import quickSource from './demos/search-form-quick.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

## 折叠与展开

可见字段数超过 `columns × collapsedRows` 时自动收起，只保留前 `collapsedRows` 行；点击「展开」显示全部条件，再点「收起」恢复。`showActions: false` 时不折叠。

<ClientOnly>
  <DemoBlock :source="collapseSource">
    <Collapse />
    <template #description>
      6 个字段、每行 3 个、只保留 1 行，超出的部分收进「展开」。
    </template>
  </DemoBlock>
</ClientOnly>

## 快捷触发搜索

文本和数字输入框按回车会立即查询；选择普通下拉（`select`）、异步下拉（`async-select`）或级联（`cascader`）选项后也会自动查询，无需再次点击搜索按钮。

<ClientOnly>
  <DemoBlock :source="quickSource">
    <Quick />
    <template #description>
      在「关键词」输入后按回车，或切换「状态」「岗位」下拉，都会立即触发一次查询。
    </template>
  </DemoBlock>
</ClientOnly>

## 标签与控件的间距

`labelWidth: 'auto'` 时 Element Plus 会把所有标签对齐到最长的那一个，短标签因此被顶开几十像素。查询条不需要这种对齐，默认用 `labelGap: 6` 让标签贴紧控件；想留更宽的呼吸空间就调大它，传字符串时按 CSS 长度原样使用。

```vue
<SearchForm :schema="schema" label-gap="12" />
```

## Props

| 名称            | 类型                            | 默认值     | 说明                                     |
| --------------- | ------------------------------- | ---------- | ---------------------------------------- |
| `modelValue`    | `Record<string, any>`           | `{}`       | 当前查询值，支持 `v-model`               |
| `schema`        | `SearchFormItem[]`              | `[]`       | 字段，类型同 SchemaForm                  |
| `columns`       | `number`                        | `4`        | 每行列数                                 |
| `collapsedRows` | `number`                        | `2`        | 折叠时保留的行数                         |
| `disabled`      | `boolean`                       | `false`    | 是否禁用全部查询控件                     |
| `labelAlign`    | `'center' \| 'left' \| 'right'` | `'left'`   | 标签文字对齐                             |
| `labelGap`      | `number \| string`              | `6`        | 标签与控件的间距                         |
| `labelPosition` | `'left' \| 'right' \| 'top'`    | `'left'`   | 标签位置                                 |
| `labelWidth`    | `number \| string`              | `'auto'`   | 标签宽度                                 |
| `mode`          | `'create' \| 'edit' \| 'view'`  | `'create'` | 传给字段条件函数的模式，不影响查询区显隐 |
| `showActions`   | `boolean`                       | `true`     | 是否显示查询 / 重置                      |

## Events

| 名称                | 参数     | 说明                                                         |
| ------------------- | -------- | ------------------------------------------------------------ |
| `update:modelValue` | `values` | 查询值变化，为表单的实时值；使用 `v-model` 时自动绑定        |
| `search`            | `values` | 点击查询、输入框回车或下拉选项变化，参数为归一化后的查询条件 |
| `reset`             | `values` | 点击重置，参数为复位到字段默认值后归一化的结果               |

## 查询条件归一化 {#query-normalize}

`search` / `reset` 的参数和 `getValues()` 的返回值都来自这份规则（`normalizeSearchQuery`），`CrudPage` 的 `search` 插槽也走同一份：

| 字段值                      | 归一结果                                          |
| --------------------------- | ------------------------------------------------- |
| `' 张三 '`                  | `'张三'`，字符串两端去空白                        |
| `''` / `null` / `undefined` | 该键整个剔除，界面上没填就等于不参与查询          |
| `[]`                        | 该键整个剔除                                      |
| `['a', '', ' b ']`          | `['a', 'b']`，逐项去空白后剔除空项                |
| `[start, end]` 日期区间     | 拆成 `${prop}Start`、`${prop}End`，空的一端不输出 |
| `0` / `false`               | 原样保留，不算空值                                |

区间按值形态识别（`Date` 对象或以 `YYYY-MM-DD` 这类日期开头的字符串），两个数字 id 的多选值不会被误判成区间；`v-model` 绑定值仍是原始表单值，只有交给接口的这份结果被归一化。

查询区的显隐只认字段上的 `hidden`：`hideOnCreate`、`hideOnEdit` 描述的是抽屉表单的新增与编辑，在查询区不生效；`mode` 只作为字段回调里的上下文，默认 `'create'`。

## Slots

| 名称          | 插槽参数                                  | 说明                                                           |
| ------------- | ----------------------------------------- | -------------------------------------------------------------- |
| `{fieldProp}` | `{ field, value, disabled, updateValue }` | 自定义字段控件，插槽名等于字段 `prop`，原样透传给 `SchemaForm` |

## 暴露方法

| 名称          | 说明                                  |
| ------------- | ------------------------------------- |
| `getValues()` | 归一化后的查询条件，可直接交给接口    |
| `validate()`  | 校验当前表单并返回 `Promise<boolean>` |
| `search()`    | 按当前值归一化后触发查询事件          |
| `reset()`     | 恢复字段默认值并触发重置事件          |
