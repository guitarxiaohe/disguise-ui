# DictTag 字典标签

按字典编码把原始值渲染成彩色标签。字典数据来自 `setupDisguise({ fetchAllDictData })`。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#_12-dicttag-imagesview-basecard-disguiseicon)。一组对照：语义色与字典项 `cssClass` 自定义色、`dict-type` 别名写法、数字型 `value`、匹配不到字典回退原始值、空值显示 `--`，以及 `label` / `color` 覆盖。

<script setup>
import Basic from './demos/dict-tag-basic.vue'
import source from './demos/dict-tag-basic.vue?raw'
import Modes from './demos/dict-tag-modes.vue'
import modesSource from './demos/dict-tag-modes.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

未匹配到字典项时显示原始值。也可以直接传 `label` 和 `color`。

## 取值与配色

切换下拉可以看到数字、字符串、未匹配和空值四种结果；下面的行演示 `dict-type` 别名、字符串型字典编码（`sys_job`）、以及 `color` 传语义名或任意 CSS 颜色。

<ClientOnly>
  <DemoBlock :source="modesSource" source-name="dict-tag-modes.vue">
    <Modes />
  </DemoBlock>
</ClientOnly>

## Props

| 名称       | 类型                       | 默认值 | 说明                                                          |
| ---------- | -------------------------- | ------ | ------------------------------------------------------------- |
| `code`     | `string`                   | `''`   | 字典编码                                                      |
| `dictType` | `string`                   | `''`   | `code` 的兼容别名                                             |
| `value`    | `string \| number \| null` | `null` | 字典值                                                        |
| `label`    | `string \| number \| null` | `null` | 直接指定显示文字，优先于字典结果                              |
| `color`    | `string \| null`           | `null` | `primary/success/warning/danger/info` 等语义色或任意 CSS 颜色 |

## Events

该组件暂无自定义事件。

## Slots

该组件暂无插槽。
