<script setup lang="ts">
import type { ColumnsItem, UserAvatarDrawerField } from 'disguise-ui';

import { ref } from 'vue';

import { ElButton, ElMessage, ElTag } from 'element-plus';
import { TableEntity, UserAvatarInfo } from 'disguise-ui';

import {
  scenarioProducts,
  scenarioUsers,
} from '../../.vitepress/scenario/data';
import {
  scenarioOnlineUserIds,
  scenarioRevokedCodes,
} from '../../.vitepress/scenario/runtime';

const columns: ColumnsItem[] = [
  { title: '商品编码', dataKey: 'code', key: 'code', width: 130 },
  { title: '商品名称', dataKey: 'name', key: 'name', width: 240 },
  {
    title: '状态',
    dataKey: 'status',
    key: 'status',
    type: 'dict',
    dictCode: 'goods_status',
    width: 100,
  },
];

const rows = scenarioProducts.slice(0, 5);

const ALL_CODES = [
  'goods:query',
  'goods:edit',
  'goods:copy',
  'goods:remove',
  'goods:offline',
];

function toggleRevoke(code: string) {
  const index = scenarioRevokedCodes.value.indexOf(code);
  if (index >= 0) scenarioRevokedCodes.value.splice(index, 1);
  else scenarioRevokedCodes.value.push(code);
}

function restoreAll() {
  scenarioRevokedCodes.value.splice(0, scenarioRevokedCodes.value.length);
  ElMessage.success('已恢复全部权限码');
}

/* --------------------------- 在线状态与头像抽屉 --------------------------- */

const drawerVisible = ref(false);
const avatarRef = ref<InstanceType<typeof UserAvatarInfo>>();

/** 局部 drawerFields：优先级高于全局 userAvatarDrawerFields 配置。 */
const compactFields: UserAvatarDrawerField[] = [
  { key: 'name' },
  { key: 'jobLevel', label: '职级' },
  { key: 'online', label: '在线状态', value: '是（自定义字段直接给 value）' },
  { key: 'email' },
];

function toggleOnline(userId: number) {
  const list = scenarioOnlineUserIds.value;
  const index = list.indexOf(userId);
  if (index >= 0) list.splice(index, 1);
  else list.push(userId);
}
</script>

<template>
  <div class="scenario-access">
    <h4 class="scenario-access__sub">权限码控制操作列</h4>
    <p class="scenario-access__desc">
      传 <code>permission-code="goods"</code> 后，每个操作会拼成
      <code>goods:edit</code>、<code>goods:copy</code>
      这样的编码，其中查看固定映射成 <code>goods:query</code>、删除映射成
      <code>goods:remove</code>。下面的开关就是往
      <code>setupDisguise({ hasAccess })</code>
      的判定结果里注入「已收回」的编码， 按钮会实时增减；<code
        >pushActions</code
      >
      里带 <code>name</code> 的按钮同样受控。
    </p>

    <div class="scenario-access__toolbar">
      <ElButton
        v-for="code in ALL_CODES"
        :key="code"
        size="small"
        :type="scenarioRevokedCodes.includes(code) ? 'danger' : 'default'"
        @click="toggleRevoke(code)"
      >
        {{ scenarioRevokedCodes.includes(code) ? '已收回' : '有权限' }}
        {{ code }}
      </ElButton>
      <ElButton size="small" text type="primary" @click="restoreAll">
        全部恢复
      </ElButton>
    </div>

    <TableEntity
      :columns="columns"
      :data="rows"
      :height="240"
      :show-pagination="false"
      permission-code="goods"
      :actions="['view', 'edit', 'copy', 'delete']"
      :push-actions="[{ name: 'offline', label: '下架', type: 'warning' }]"
      @handle-action="
        ({ action, row }) => ElMessage.info(`${action}: ${row.code}`)
      "
    />

    <h4 class="scenario-access__sub">宿主侧的 v-access 指令</h4>
    <p class="scenario-access__desc">
      库不导出指令，DOM 级显隐由宿主实现：文档站在
      <code>enhanceApp</code> 里注册了
      <code>app.directive('access', …)</code>，内部复用同一份
      <code>hasAccess</code> 判定，并用 <code>effectScope</code> +
      <code>watch</code> 跟踪编码集合，所以按钮会跟着上面的开关增减。 CrudPage
      工具栏与 TableEntity 操作列用的就是这条指令。
    </p>
    <div class="scenario-access__toolbar">
      <ElButton v-access="['goods:remove']" size="small" type="danger">
        v-access="['goods:remove']"
      </ElButton>
      <ElButton v-access="['goods:edit', 'goods:copy']" size="small">
        v-access="['goods:edit', 'goods:copy']"（需同时具备）
      </ElButton>
      <ElTag v-access="['goods:query']" size="small" type="success">
        普通元素同样可用
      </ElTag>
    </div>

    <h4 class="scenario-access__sub">在线状态与用户抽屉</h4>
    <p class="scenario-access__desc">
      绿点来自 <code>setupDisguise({ userOnline })</code>，是一个共享的 ID
      集合：宿主收到 WebSocket
      推送后改这个数组，页面上所有头像（表格单元格与独立组件）同步刷新。
      点击头像姓名打开资料抽屉，<code>#drawer-avatar</code> /
      <code>#drawer-name</code> 可接管抽屉头部，<code>drawer-fields</code>
      接管详情条目。
    </p>

    <div class="scenario-access__users">
      <UserAvatarInfo
        v-for="user in scenarioUsers"
        :key="user.userId"
        :user-id="user.userId"
        :name="user.name"
        :src="user.avatar"
        :subtitle="user.subtitle"
        :gender="user.gender"
        :age="user.age"
        :work-years="user.workYears"
        :job-level="user.jobLevel"
        :email="user.email"
        :phone="user.phone"
        :department="user.deptName"
        :size="36"
      />
    </div>

    <div class="scenario-access__toolbar">
      <ElButton
        v-for="user in scenarioUsers"
        :key="user.userId"
        size="small"
        @click="toggleOnline(user.userId)"
      >
        {{ user.name }}
        <ElTag
          size="small"
          :type="
            scenarioOnlineUserIds.includes(user.userId) ? 'success' : 'info'
          "
        >
          {{ scenarioOnlineUserIds.includes(user.userId) ? '在线' : '离线' }}
        </ElTag>
      </ElButton>
    </div>

    <div class="scenario-access__drawer">
      <UserAvatarInfo
        ref="avatarRef"
        v-model:drawer-visible="drawerVisible"
        :user-id="1"
        :name="scenarioUsers[0].name"
        :nick-name="scenarioUsers[0].name"
        :src="scenarioUsers[0].avatar"
        :dept-name="scenarioUsers[0].deptName"
        :gender="scenarioUsers[0].gender"
        :age="scenarioUsers[0].age"
        :work-years="scenarioUsers[0].workYears"
        :job-level="scenarioUsers[0].jobLevel"
        :email="scenarioUsers[0].email"
        :phone="scenarioUsers[0].phone"
        :size="44"
        drawer-title="商品运营 · 陈晨"
        drawer-size="420px"
        :drawer-fields="compactFields"
        :drawer-props="{ direction: 'rtl' }"
      >
        <template #drawer-avatar>
          <span class="scenario-access__badge">局部</span>
        </template>
        <template #drawer-name>
          <b>{{ scenarioUsers[0].name }}</b>
          <ElTag size="small" type="warning">{{
            scenarioUsers[0].jobLevel
          }}</ElTag>
        </template>
        <template #default>
          <p class="scenario-access__extra">
            抽屉里表单下方的自定义内容区，常用来放操作记录或关联单据。
          </p>
        </template>
      </UserAvatarInfo>

      <ElButton size="small" @click="avatarRef?.openDrawer()">
        openDrawer() 打开
      </ElButton>
      <ElButton size="small" @click="drawerVisible = true">
        v-model:drawer-visible 打开
      </ElButton>

      <UserAvatarInfo
        :user-id="2"
        :name="scenarioUsers[1].name"
        :src="scenarioUsers[1].avatar"
        :dept-name="scenarioUsers[1].deptName"
        :gender="scenarioUsers[1].gender"
        :enable-drawer="false"
        :size="44"
      />
      <span class="scenario-access__hint">
        <code>enable-drawer="false"</code>：只展示，不可点击
      </span>
    </div>
  </div>
</template>

<style scoped>
.scenario-access__sub {
  margin: 0 0 8px;
  font-size: 15px;
}

.scenario-access__desc {
  margin: 0 0 12px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--color-text-secondary, #6b7280);
}

.scenario-access__toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-bottom: 12px;
}

.scenario-access__users {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  margin-bottom: 12px;
}

.scenario-access__drawer {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
  padding-top: 16px;
  margin-top: 16px;
  border-top: 1px dashed var(--el-border-color-lighter, #e5e7eb);
}

.scenario-access__badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 56px;
  height: 56px;
  font-size: 13px;
  color: #fff;
  background: var(--el-color-primary);
  border-radius: 50%;
}

.scenario-access__extra {
  margin: 12px 0 0;
  font-size: 13px;
}

.scenario-access__hint {
  font-size: 13px;
  color: var(--color-text-secondary, #6b7280);
}
</style>
