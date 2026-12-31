# EditableSubTable 明细行表格

在抽屉表单里录入一单多行：订单明细、报价明细、盘点明细、收发货明细。列由一份声明式配置描述，单元格直接复用 `SchemaForm` 的字段引擎，所以字典缓存、`registerEntity` 的远程实体、日期数字格式化和只读呈现都不用再写一遍。

> 需要的是"页面上只写列定义"，不是"每列都写插槽"。`type: 'slot'` 只是逃生口，用于表格、上传这类 SchemaForm 没有对应字段类型的控件。

<script setup>
import Basic from './demos/editable-sub-table-basic.vue'
import source from './demos/editable-sub-table-basic.vue?raw'
import States from './demos/editable-sub-table-states.vue'
import statesSource from './demos/editable-sub-table-states.vue?raw'
</script>

## 基础用法

下面的明细表把物料注册成实体，单位和金额由 `compute` 派生，工序走 `sys_job` 字典；点"校验并提交"会触发行级必填，未填的单元格就地标红。

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

## 查看态与行数约束

`readonly` 时单元格退化为文本：字典值渲染成 `DictTag`，实体值回显成名称，增删按钮与添行入口一起收起。只读单元格不再套 `ElFormItem`，表头也不铺必填星号，同时去掉纵向边框、表头收成 12px 次要色小字、行高固定，让多行数据可以逐行扫读。数值列与带 `aggregate` 的列在只读时自动右对齐（显式写了 `align` 仍以 `align` 为准），合计行照常显示。外层 `SchemaForm` 传 `mode="view"` 时会把每个字段都按只读呈现，明细表格走的正是这条路径。`maxRows` 到量后新增按钮自动收起，`required` 回调可以按行决定某个单元格是否必填。

<ClientOnly>
  <DemoBlock :source="statesSource" source-name="editable-sub-table-states.vue">
    <States />
  </DemoBlock>
</ClientOnly>

## 作为表单字段

推荐用 `SchemaForm` 的 `type: 'array'` 字段承载，值就是行数组，随整表一起提交与校验：

```ts
import type { SchemaFormItem } from 'disguise-ui';

const schema: SchemaFormItem[] = [
  {
    type: 'array',
    prop: 'items',
    label: '明细行',
    required: true,
    minRows: 1,
    defaultRow: () => ({ qty: 1 }),
    // 表格自身的呈现配置走 props
    props: { copyable: true, maxHeight: 320 },
    columns: [
      {
        prop: 'materialId',
        label: '物料',
        type: 'async-select',
        entityKey: 'material',
        required: true,
        // 选一条物料，名称与单位跟着带出来，不用为这几列写插槽
        fill: { productName: 'name', unit: 'unit' },
      },
      {
        prop: 'qty',
        label: '数量',
        type: 'number',
        required: true,
        defaultValue: 1,
      },
      {
        prop: 'amount',
        label: '金额',
        type: 'computed',
        compute: (row) => row.qty * row.price,
        aggregate: 'sum',
      },
    ],
  },
];
```

`CrudPage` 的 `fields` 里同样写这一段即可出现在抽屉表单中；明细字段默认不占列表列，需要展示时显式写 `table: { ... }`。

## 校验

- 字段的 `required` 校验"至少一行"，空数组不算已填；`minRows` 单独校验行数下限。
- 表单值里没有 `items` 这个键时（新建单据），`minRows` 会先补出对应空行，行内默认值取自列的 `defaultValue` 与字段的 `defaultRow`，与点"新增一行"完全一致；宿主回填了明细（哪怕是空数组）就不再干预。
- 单元格的内层字段带 `items[0].qty` 这样的路径，挂在外层 `ElForm` 上，因此 `SchemaForm.validate()` 会一并校验，错误就地显示在单元格里。
- 单元格的规则来自列的 `required`、`rules`，行级条件（`required: (row, index) => boolean`）按当前行求值。
- 脱离 `SchemaForm` 直接使用 `EditableSubTable` 且不传 `prop` 时，只做呈现不做校验，必填星号也不会出现。

## 列宽与容器变宽

- 数据列把 `width` 当下限参与剩余空间均分，序号列与 `fixed` 列按声明定宽——每列都定死时表格右侧会空出一条没人填的窄列，合计行跟着断在那里。
- 操作列宽度按当前语言的按钮文案算（`复制该行` / `Delete this row` 各不相同），不是写死的 128px，切语言也不会裁字。
- 容器变宽（抽屉切全屏）后表格跟着铺满：只要数据列按下限声明，剩余空间由 Element Plus 摊给这些列，不会在右侧留下空白。

## 列配置

| 名称           | 类型                                          | 默认值     | 说明                                                                                               |
| -------------- | --------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `label`        | `string`                                      | —          | 表头文字                                                                                           |
| `prop`         | `string`                                      | —          | 行数据键；纯展示列可省略                                                                           |
| `type`         | `SubTableColumnType`                          | `'text'`   | `text/textarea/number/date/datetime/select/radio/checkbox/switch/async-select/computed/slot/index` |
| `required`     | `boolean \| ((row, index) => boolean)`        | `false`    | 行级必填，表头星号按整表判断                                                                       |
| `rules`        | `FormItemRule[]`                              | —          | 单元格校验规则，与 `required` 合并                                                                 |
| `disabled`     | `boolean \| ((row, index) => boolean)`        | `false`    | 单元格禁用                                                                                         |
| `readonly`     | `boolean \| ((row, index) => boolean)`        | `false`    | 只读呈现为文本，值仍在提交范围内                                                                   |
| `defaultValue` | `any \| ((index) => any)`                     | —          | 新增该行时写入的初值，优先级高于 `defaultRow`                                                      |
| `placeholder`  | `string`                                      | 自动       | 控件占位符                                                                                         |
| `props`        | `object \| ((ctx) => object)`                 | —          | 透传给单元格控件，如 `{ min: 0, precision: 2 }`                                                    |
| `options`      | `FieldOption[]`                               | —          | `select/radio/checkbox` 的静态候选                                                                 |
| `dictCode`     | `string`                                      | —          | 走运行时字典缓存，状态列一律用它而不是硬编码                                                       |
| `entityKey`    | `string`                                      | —          | `async-select` 的实体键，需要宿主先 `registerEntity`                                               |
| `labelKey`     | `string`                                      | 实体配置   | 实体显示字段                                                                                       |
| `valueKey`     | `string`                                      | 实体配置   | 实体取值字段                                                                                       |
| `params`       | `object \| ((ctx) => object)`                 | —          | 实体查询的附加条件                                                                                 |
| `compute`      | `(row, index, rows) => any`                   | —          | 派生列取值，不参与输入                                                                             |
| `format`       | `(value, row, index) => any`                  | —          | 纯展示列的格式化，不改写行数据                                                                     |
| `onChange`     | `(ctx) => Record<string, any> \| void`        | —          | 值变化后的行内联动，返回值合并进当前行                                                             |
| `fill`         | `Record<string, string>`                      | —          | 实体列选中整条记录后回填其它列，键是行字段、值是实体字段，取不到的字段保持原值                     |
| `aggregate`    | `'sum' \| 'avg' \| 'max' \| 'min' \| 'count'` | —          | 合计行呈现方式，空单元格不参与平均                                                                 |
| `precision`    | `number`                                      | `2`        | 合计的小数位                                                                                       |
| `width`        | `number \| string`                            | —          | 列宽，按下限参与剩余空间均分；序号列与 `fixed` 列按声明定宽                                        |
| `minWidth`     | `number \| string`                            | 按类型兜底 | 列最小宽度                                                                                         |
| `align`        | `'left' \| 'center' \| 'right'`               | `'left'`   | 对齐，数值列建议 `right`；只读态下数值列与合计列未指定时自动 `right`                               |
| `fixed`        | `'left' \| 'right'`                           | —          | 冻结列                                                                                             |
| `tip`          | `string`                                      | —          | 表头问号气泡                                                                                       |
| `slot`         | `string`                                      | `prop`     | `type: 'slot'` 的具名插槽                                                                          |

## Props

| 名称          | 类型                              | 默认值    | 说明                                               |
| ------------- | --------------------------------- | --------- | -------------------------------------------------- |
| `modelValue`  | `Record<string, any>[]`           | `[]`      | 行数组                                             |
| `columns`     | `SubTableColumn[]`                | —         | 列定义，顺序即列顺序                               |
| `prop`        | `string`                          | —         | 外层字段在表单里的 prop，用于拼单元格校验路径      |
| `context`     | `FieldContext`                    | —         | 透传给单元格的表单上下文，条件规则与实体查询会读它 |
| `readonly`    | `boolean`                         | `false`   | 单元格退化为文本，隐藏增删按钮                     |
| `disabled`    | `boolean`                         | `false`   | 禁用全部控件并收起增删按钮，`view` 模式走这条      |
| `defaultRow`  | `object \| ((index) => object)`   | —         | 新增一行的初值                                     |
| `addable`     | `boolean`                         | `true`    | 显示新增按钮                                       |
| `removable`   | `boolean`                         | `true`    | 显示删除按钮                                       |
| `copyable`    | `boolean`                         | `false`   | 复制该行并在下一行插入副本，副本会剔除 `rowKey`    |
| `showIndex`   | `boolean`                         | `true`    | 首列行号                                           |
| `showSummary` | `boolean`                         | 自动      | 合计行，默认只要有 `aggregate` 列就显示            |
| `maxRows`     | `number`                          | —         | 行数上限，达到后收起新增按钮                       |
| `minRows`     | `number`                          | —         | 表单字段侧的行数下限                               |
| `rowKey`      | `string`                          | —         | 行主键，缺省按行下标                               |
| `maxHeight`   | `number \| string`                | —         | 表体最大高度，超出纵向滚动                         |
| `size`        | `'large' \| 'default' \| 'small'` | `'small'` | 单元格控件尺寸                                     |
| `description` | `string`                          | —         | 表格上方说明，缺省显示行数                         |
| `emptyText`   | `string`                          | 自动      | 空表文案                                           |

## Events

| 名称                | 回调参数       | 说明                                        |
| ------------------- | -------------- | ------------------------------------------- |
| `update:modelValue` | `(rows)`       | 行数组变化                                  |
| `change`            | `(rows)`       | 与 `update:modelValue` 同步，便于宿主做汇总 |
| `add`               | `(row, index)` | 新增或复制出一行                            |
| `remove`            | `(row, index)` | 删除一行                                    |

## Slots

| 名称                           | 插槽参数                                               | 说明                       |
| ------------------------------ | ------------------------------------------------------ | -------------------------- |
| `[column.slot \| column.prop]` | `{ row, index, column, value, disabled, updateValue }` | 仅 `type: 'slot'` 的列使用 |

## Expose

| 方法        | 签名                          | 说明     |
| ----------- | ----------------------------- | -------- |
| `addRow`    | `(values?) => void`           | 追加一行 |
| `removeRow` | `(index) => void`             | 删除一行 |
| `getRows`   | `() => Record<string, any>[]` | 取当前行 |

## 与后端配合

行数组随主单一次提交，服务端在同一个事务里按"删差异 + 批量插入"落库：主表 `insert`/`update` 之后调用 `batchInsert`，`items` 里带主键的行走 `update`，主表下已存在但本次未提交的行按外键删除。查看接口按主键回查明细即可，前端不需要额外的分页请求。
