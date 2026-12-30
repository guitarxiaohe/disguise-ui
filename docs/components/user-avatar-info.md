# UserAvatarInfo 用户头像信息

展示头像、名称和部门摘要，支持点击打开用户详情抽屉。

头像角标、姓名配色和详情抽屉的样式随 `disguise-ui/style.css` 发布。引入组件库样式及 Element Plus 样式后，本组件无需宿主额外配置 Tailwind 扫描。

> **端到端用法**：见 [完整业务场景](/components/full-scenario#permission-online)。共享的 `userOnline` ID 集合改一次、页面上所有头像同步刷新；§12 另有 `#drawer-avatar` / `#drawer-name` / 默认插槽、局部 `drawer-fields` 覆盖全局配置、`openDrawer()` 与 `v-model:drawer-visible` 两种打开方式。

<script setup>
import Basic from './demos/user-avatar-info-basic.vue'
import source from './demos/user-avatar-info-basic.vue?raw'
import Drawer from './demos/user-avatar-info-drawer.vue'
import drawerSource from './demos/user-avatar-info-drawer.vue?raw'
import DrawerFields from './demos/user-avatar-info-drawer-fields.vue'
import drawerFieldsSource from './demos/user-avatar-info-drawer-fields.vue?raw'
</script>

## 基础用法

<ClientOnly>
  <DemoBlock :source="source">
    <Basic />
  </DemoBlock>
</ClientOnly>

触发区展示头像（`avatar` 插槽或名称首字）、名称和副标题。名称取 `nickName || name`，副标题取 `subtitle || deptName`；副标题溢出时 hover 显示全文。

## 在线状态

通过 `setupDisguise({ userOnline })` 全局注入在线用户 ID 列表，支持数组、Vue `ref` 或 getter。所有头像（含表格头像列）自动读取同一份列表，组件只需传 `userId`。

```ts
// 应用初始化时注入一次
import { ref } from 'vue';
import { setupDisguise } from 'disguise-ui';

const userOnline = ref<(string | number)[]>([]);
setupDisguise({ userOnline });

// 接入宿主已有 WebSocket，假设消息内容为完整在线 ID 数组 [1, 2, 3]
socket.addEventListener('message', (event) => {
  const ids: unknown = JSON.parse(event.data);
  if (Array.isArray(ids)) {
    userOnline.value = ids.filter(
      (id): id is string | number =>
        typeof id === 'string' || typeof id === 'number',
    );
  }
});
```

```vue
<template>
  <UserAvatarInfo :user-id="1" name="张三" />
  <UserAvatarInfo :user-id="4" name="李四" />
</template>
```

当在线列表是 `[1, 2, 3]` 时，张三显示绿色在线角标，李四显示离线角标。数字 `1` 与字符串 `'1'` 视为同一用户；未传有效 `userId` 时不展示角标。

注入时传 `ref` 本身（`setupDisguise({ userOnline })`），WebSocket 收到完整列表后更新 `userOnline.value`，所有角标自动同步，无需再次调用 `setupDisguise`。使用 Pinia 时可传 getter，例如 `setupDisguise({ userOnline: () => userStore.onlineIds })`。登出时将列表设为 `[]`。组件库不创建 WebSocket 连接；消息解析、增量合并及连接生命周期由宿主管理。

## 详情抽屉

`enableDrawer` 开启时点击头像区域（或聚焦后按 Enter / 空格）打开详情抽屉，显隐可用 `v-model:drawerVisible` 外部控制。提供 `default` 插槽后，抽屉正文由调用方完整接管。

<ClientOnly>
  <DemoBlock :source="drawerSource">
    <Drawer />
  </DemoBlock>
</ClientOnly>

未提供 `default` 插槽时渲染内置详情：姓名取 `nickName || name`，性别由 `gender` / `sex` 推断；年龄、工龄、职级、电话、邮箱、部门来自对应 props（部门未传时回退 `deptName`），为空时显示「暂无」。

## 自定义抽屉字段

配置详情卡片展示哪些字段、字段名（label）、顺序与图标，有两种注入方式：

- **全局注入**：`setupDisguise({ userAvatarDrawerFields })` 配置一套全局默认字段，所有 `UserAvatarInfo` 生效；
- **prop 覆盖**：组件 `drawerFields` prop，优先于全局配置，只影响当前组件。

两者都不传时保持默认 8 个字段（`name` / `gender` / `age` / `workYears` / `jobLevel` / `phone` / `email` / `department`）及其默认文案。

<ClientOnly>
  <DemoBlock :source="drawerFieldsSource">
    <DrawerFields />
  </DemoBlock>
</ClientOnly>

每个字段为 `UserAvatarDrawerField`：

- `key`：匹配内置取值、默认 label 与默认 icon 的字段 key；
- `label`：字段名，不传时内置字段取默认国际化文案，未知 key 回退为 `key` 本身；
- `icon`：字段图标，不传时取内置映射（未知 key 使用默认图标）；
- `value`：自定义展示值，优先于内置 key 的默认取值，空值统一显示「暂无」。

内置字段（`name` / `gender` / `age` / `workYears` / `jobLevel` / `phone` / `email` / `department`）不传 `value` 时仍取对应 props 的展示值；也可追加自定义字段（额外 `key` + `value` + `label` / `icon`）。

## Props

| 名称               | 类型                      | 默认值   | 说明                                                                                                            |
| ------------------ | ------------------------- | -------- | --------------------------------------------------------------------------------------------------------------- |
| `userId`           | `number \| string`        | —        | 用户 ID；传入后头像右下角展示在线状态角标                                                                       |
| `name`             | `string`                  | —        | 展示名称                                                                                                        |
| `nickName`         | `string`                  | `''`     | 昵称，优先于 `name` 展示                                                                                        |
| `subtitle`         | `string`                  | `''`     | 副标题，优先于 `deptName`；溢出时 hover 显示全文                                                                |
| `deptName`         | `string`                  | `''`     | 部门名称                                                                                                        |
| `src`              | `string`                  | —        | 头像地址                                                                                                        |
| `gender`           | `UserAvatarGenderInput`   | —        | 性别；`'male'` / `'female'` 时展示角标并着色                                                                    |
| `sex`              | `string`                  | `''`     | 性别编码，`'0'` 男 / `'1'` 女（`gender` 未传时生效）                                                            |
| `size`             | `number`                  | `30`     | 头像尺寸                                                                                                        |
| `avatar`           | `Record<string, unknown>` | —        | 透传给 `ElAvatar`                                                                                               |
| `drawerAvatarSize` | `number`                  | `64`     | 抽屉头像尺寸                                                                                                    |
| `age`              | `number \| string`        | —        | 年龄                                                                                                            |
| `workYears`        | `number \| string`        | —        | 工龄                                                                                                            |
| `email`            | `string`                  | —        | 邮箱（抽屉详情展示）                                                                                            |
| `phone`            | `string`                  | —        | 手机号（抽屉详情展示）                                                                                          |
| `department`       | `string`                  | —        | 部门（抽屉详情展示，未传时回退 `deptName`；触发区副标题取 `subtitle` / `deptName`）                             |
| `jobLevel`         | `string`                  | —        | 职级                                                                                                            |
| `enableDrawer`     | `boolean`                 | `true`   | 是否允许打开详情抽屉                                                                                            |
| `drawerTitle`      | `string`                  | 内置文案 | 抽屉标题                                                                                                        |
| `drawerSize`       | `number \| string`        | `'40%'`  | 抽屉宽度                                                                                                        |
| `drawerProps`      | `Record<string, unknown>` | —        | 透传给 `ElDrawer`                                                                                               |
| `drawerFields`     | `UserAvatarDrawerField[]` | —        | 抽屉详情卡片字段配置：展示哪些字段、label、顺序与图标；优先于全局 `userAvatarDrawerFields`，不传时为默认 8 字段 |
| `drawerVisible`    | `boolean`                 | `false`  | 详情抽屉显隐模型                                                                                                |

`UserAvatarGenderInput`：`1 | 2 | '' | 'F' | 'f' | 'female' | 'M' | 'm' | 'male' | 'unknown' | '女' | '男'`。当前仅 `'male'` / `'female'` 会触发角标与着色，其余取值按未识别处理。

`UserAvatarDrawerField`：

| 名称    | 类型               | 默认值 | 说明                                                         |
| ------- | ------------------ | ------ | ------------------------------------------------------------ |
| `key`   | `string`           | —      | 字段 key，匹配内置取值、默认 label 与默认 icon               |
| `label` | `string`           | —      | 字段名；内置字段回退默认国际化文案，未知 key 回退 `key` 本身 |
| `icon`  | `Component`        | —      | 字段图标；不传时取内置映射，未知 key 使用默认图标            |
| `value` | `string \| number` | —      | 自定义展示值，优先于内置取值；空值显示「暂无」               |

类型从 `disguise-ui` 导出：`import type { UserAvatarDrawerField } from 'disguise-ui'`。全局注入方式见 [运行时注入](../guide/runtime.md#useravatarinfo-抽屉字段)。

## Events

| 名称                   | 参数               | 说明             |
| ---------------------- | ------------------ | ---------------- |
| `update:drawerVisible` | `visible: boolean` | 详情抽屉显隐变化 |

## Slots

| 名称            | 插槽参数 | 说明                                     |
| --------------- | -------- | ---------------------------------------- |
| `avatar`        | —        | 触发区头像的后备内容                     |
| `name`          | —        | 触发区名称                               |
| `subtitle`      | —        | 触发区副标题，同时用于溢出提示           |
| `default`       | —        | 完整接管抽屉正文；提供后不再渲染内置详情 |
| `drawer-avatar` | —        | 抽屉摘要头像                             |
| `drawer-name`   | —        | 抽屉摘要名称                             |

## 暴露方法

| 名称            | 说明         |
| --------------- | ------------ |
| `openDrawer()`  | 打开详情抽屉 |
| `closeDrawer()` | 关闭详情抽屉 |

未通过 `setupDisguise` 注入 `userOnline` 时，在线状态角标默认为离线样式。
