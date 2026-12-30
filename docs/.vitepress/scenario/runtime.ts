import { ref } from 'vue';

import { paginateLocally, registerEntity, setupDisguise } from 'disguise-ui';
import { unregisterEntity } from '@/entities/registry';

import { hasAccessByCodes, revokedAccessCodes } from '../theme/access';
import {
  scenarioCategories,
  scenarioDictData,
  scenarioRequest,
  scenarioSuppliers,
  scenarioUploadFile,
  scenarioUserLookupFields,
  scenarioUsers,
} from './data';

/**
 * 在线用户 ID：改成响应式来源后，所有头像单元格的绿点同步更新。
 * 场景示例里用一个按钮切换，演示宿主 WebSocket 推送的效果。
 */
export const scenarioOnlineUserIds = ref<Array<number | string>>([1, 3, 4]);

/**
 * 被临时收回的权限码。默认空数组 = 全部放行，因此注入后不会影响其它页面的示例；
 * 权限演示只往这里写 `goods:remove` 这类具体编码，验证按钮实时增减。
 * 与文档站的 `v-access` 指令示例共用同一份集合，两种写法表现一致。
 */
export const scenarioRevokedCodes = revokedAccessCodes;

/** 场景页注册的实体键，热更新时按这份列表回收。 */
const SCENARIO_ENTITY_KEYS = ['category', 'supplier'];

let installed = false;

/**
 * 补充场景示例需要的运行时注入，幂等：可以在页面 `<script setup>` 里安全调用多次。
 *
 * `setupDisguise` 是合并写入，未传的选项保持原值，所以这里只覆盖场景需要的那几项；
 * 字典使用与 mock.ts 相同的键并额外追加商品相关编码，避免其它页面丢字典。
 */
export function setupScenarioRuntime() {
  if (installed) return;
  installed = true;

  setupDisguise({
    fetchAllDictData: async () => scenarioDictData,
    uploadFile: scenarioUploadFile,
    request: scenarioRequest,
    fetchAllUserData: async () => scenarioUsers,
    userLookupFields: { ...scenarioUserLookupFields },
    userOnline: () => scenarioOnlineUserIds.value,
    translateLanguages: [
      { code: 'en', label: 'English' },
      { code: 'zh_cn', label: '简体中文' },
      { code: 'de', label: 'Deutsch' },
      { code: 'ja', label: 'Japanese' },
      { code: 'ar', label: 'Arabic' },
    ],
    hasAccess: hasAccessByCodes,
  });

  registerEntity({
    key: 'supplier',
    labelKey: 'name',
    valueKey: 'id',
    subtitleKey: 'level',
    dialogTitle: '选择供应商',
    columns: [
      { title: '供应商名称', dataKey: 'name', key: 'name', width: 220 },
      { title: '联系人', dataKey: 'contact', key: 'contact', width: 100 },
      { title: '等级', dataKey: 'level', key: 'level', width: 90 },
      { title: '地区', dataKey: 'region', key: 'region', width: 90 },
      {
        title: '结算方式',
        dataKey: 'settle',
        key: 'settle',
        width: 120,
      },
    ],
    fetch: async (params) => {
      // 演示 selectedValues 回显：按值过滤后再本地分页。
      if (params.selectedValues?.length) {
        const items = scenarioSuppliers.filter((row) =>
          params.selectedValues?.includes(row.id),
        );
        return { items, total: items.length };
      }
      return paginateLocally(scenarioSuppliers, params, [
        'name',
        'contact',
        'region',
      ]);
    },
  });

  registerEntity({
    key: 'category',
    labelKey: 'name',
    valueKey: 'id',
    subtitleKey: 'code',
    dialogTitle: '选择商品分类',
    columns: [
      { title: '分类名称', dataKey: 'name', key: 'name', width: 200 },
      { title: '分类编码', dataKey: 'code', key: 'code', width: 140 },
      {
        title: '状态',
        dataKey: 'status',
        key: 'status',
        width: 100,
        type: 'dict',
        dictCode: 'goods_status',
      },
    ],
    fetch: async (params) => {
      const flat: Record<string, any>[] = [];
      scenarioCategories.forEach((node) => {
        flat.push({ ...node, children: undefined });
        node.children?.forEach((child) => flat.push(child));
      });
      return paginateLocally(flat, params, ['name', 'code']);
    },
  });
}

/** 反向操作：注销场景实体并允许下次重新注入，供热更新与用例收尾使用。 */
export function teardownScenarioRuntime() {
  SCENARIO_ENTITY_KEYS.forEach((key) => unregisterEntity(key));
  installed = false;
}

// 热更新会重跑本模块与页面 setup，先回收旧实体，避免 getEntity 拿到闭包过期的 fetch。
if (import.meta.hot) {
  import.meta.hot.dispose(() => teardownScenarioRuntime());
}
