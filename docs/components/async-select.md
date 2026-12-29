# AsyncSelect 远程选择

带分页搜索的下拉框，右侧按钮可打开弹窗列表。选项可以来自 `fetcher`、静态 `options` 或 `dictCode`。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#_8-asyncselect-与-dialoglist-远程选人选供应商)。滚动翻页 + 关键字远程搜索 + 回显时的 `selectedValues` 补拉、`entityKey` 复用注册实体、`options` 本地选项的 `flag` / `subtitle`、`dict-code` 取字典，以及实例上的 `reload()` 与 `allItems`。

<script setup>
import Basic from './demos/async-select-basic.vue'
import source from './demos/async-select-basic.vue?raw'
import Remote from './demos/async-select-remote.vue'
import remoteSource from './demos/async-select-remote.vue?raw'
import LocalOptions from './demos/async-select-options.vue'
import localOptionsSource from './demos/async-select-options.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

远程数据优先通过 `registerEntity` 注册，表单字段里写 `apiOptions.entityKey` 即可。独立使用时把实体上的 `fetch` 传给 `fetcher`。

## 远程分页与弹窗选择

`fetcher` + `columns` 同时启用下拉滚动翻页和右侧的弹窗列表按钮。这里的初始值不在第一页，展开或打开弹窗时组件会带上 `selectedValues` 补拉这些记录用于回显。下方的按钮演示实例上的 `reload()` 与 `allItems`。

<ClientOnly>
  <DemoBlock :source="remoteSource" source-name="async-select-remote.vue">
    <Remote />
    <template #description>
      展开下拉并滚到底会追加下一页；累计请求数随翻页增长，说明数据是按页取而不是一次拉全量。
    </template>
  </DemoBlock>
</ClientOnly>

## 本地选项与禁用

传 `options` 时不走远程：`label` / `value` 缺省字段名可用 `labelKey`、`valueKey` 改，副标题由 `subtitleKey` 指定字段，`flag` 固定取选项上的同名字段。

<ClientOnly>
  <DemoBlock :source="localOptionsSource" source-name="async-select-options.vue">
    <LocalOptions />
    <template #description>
      开关控制 `disabled`；`@change` 除了值还会回传选中行，可直接取行上的其他字段。
    </template>
  </DemoBlock>
</ClientOnly>

## Props

| 名称          | 类型                                    | 默认值   | 说明                                                 |
| ------------- | --------------------------------------- | -------- | ---------------------------------------------------- |
| `modelValue`  | `string \| number \| null \| array`     | —        | 选中值，多选时为数组                                 |
| `fetcher`     | `(params) => Promise<{ items, total }>` | —        | 服务端分页取数                                       |
| `options`     | `object[]`                              | `[]`     | 本地选项                                             |
| `dictCode`    | `string`                                | —        | 读取缓存字典                                         |
| `valueKey`    | `string`                                | `'id'`   | 值字段                                               |
| `labelKey`    | `string`                                | `''`     | 标签字段，为空时取 `columns[0].dataKey` 或 `'label'` |
| `multiple`    | `boolean`                               | `false`  | 多选                                                 |
| `columns`     | `ColumnsItem[]`                         | `[]`     | 弹窗列表列                                           |
| `subtitleKey` | `string`                                | `''`     | 下拉选项副标题字段                                   |
| `placeholder` | `string`                                | 内置文案 | 占位文字                                             |
| `disabled`    | `boolean`                               | `false`  | 是否禁用                                             |
| `dialogTitle` | `string`                                | 内置文案 | 选择弹窗标题                                         |
| `perPage`     | `number`                                | `20`     | 下拉请求及弹窗列表的每页条数                         |

未列出的属性会继续透传给 Element Plus `ElSelectV2`。

## Events

| 名称                | 参数               | 说明                                  |
| ------------------- | ------------------ | ------------------------------------- |
| `update:modelValue` | `value: SelectVal` | 选中值变化；使用 `v-model` 时自动绑定 |
| `change`            | `value, rows`      | 从弹窗确认选择后触发，同时返回选中行  |

## Slots

该组件暂无对外插槽；选中标签与下拉选项使用组件内置布局。

## 暴露方法

| 名称       | 说明                     |
| ---------- | ------------------------ |
| `reload()` | 强制重新请求远程第一页   |
| `allItems` | 当前已加载的原始选项引用 |

## 服务端分页

`fetcher` 的每次调用都会携带 `page`、`per_page` 和可选的 `keyword`。接口必须只返回当前页的 `items`，并通过 `total` 返回符合条件的数据总数；下拉懒加载和弹窗分页都使用同一套参数，不应先获取全量数据再由前端切片。

```ts
const fetcher: AsyncSelectDataFetcher = async ({
  page,
  per_page,
  keyword,
  selectedValues,
}) => {
  const result = await getProductList({
    page,
    pageSize: per_page,
    keyword,
    ids: selectedValues,
  });
  return {
    items: result.list,
    total: result.total,
  };
};
```

组件为回显尚未加载的选中项时会传入 `selectedValues`。接口应按值字段过滤这些记录；不要为回显返回全量列表。

## 下拉滚动加载

下拉展开时才请求第一页；列表滚动到底部请求下一页并把结果追加到已有选项后面，底部显示加载提示。追加时保持当前滚动位置，不会回到顶部；只有滚到底才翻页，滚回顶部不会触发请求。是否还有下一页由 `total` 与 `perPage` 推算，因此接口返回的 `total` 必须是符合条件的数据总数。

输入关键字搜索会重置到第一页，此时下拉显示整表加载态。
