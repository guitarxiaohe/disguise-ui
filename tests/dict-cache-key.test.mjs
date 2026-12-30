import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { computed, h, nextTick, reactive } from 'vue';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';

import {
  createAppWithInstance,
  createTestRenderer,
} from './helpers/record-renderer.mjs';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('dict-cache-key');
after(() => server.close());
const { setupDisguise } = await server.ssrLoadModule('/src/setup.ts');
const { DICT_DATA_ALL_QUERY_KEY, dictDataQueryKey } =
  await server.ssrLoadModule('/src/runtime/dict.ts');
const { useDictData } = await server.ssrLoadModule(
  '/src/composables/use-dict-data.ts',
);
const { getLocale } = await server.ssrLoadModule('/src/runtime/context.ts');

const { renderer } = createTestRenderer();
const apps = [];
const clients = [];
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount();
  for (const client of clients.splice(0)) client.clear();
  setupDisguise({ locale: 'zh-CN', fetchAllDictData: null });
});

function queryClient() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  return client;
}

/** 在真实组件作用域里调用 useDictData，断言渲染出来的标签而不只是返回值。 */
function mountDict(input, client) {
  const props = reactive(input);
  let view;
  const mounted = createAppWithInstance(
    renderer,
    () =>
      h(
        'div',
        { class: 'dict-cell', 'data-label': view.label.value },
        view.label.value,
      ),
    () => {
      const query = useDictData(props.code);
      view = {
        data: query.data,
        options: query.options,
        label: computed(() => query.options.value[0]?.label ?? ''),
      };
    },
  );
  mounted.app.use(VueQueryPlugin, { queryClient: client });
  mounted.app.mount(mounted.root);
  apps.push(mounted.app);
  return { root: mounted.root, view, props };
}

async function until(condition, message) {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    await nextTick();
    if (condition()) return;
    await sleep(1);
  }
  assert.fail(message ?? 'The dict query did not reach the expected state');
}

const cacheKeys = (client) =>
  client
    .getQueryCache()
    .getAll()
    .map((entry) => entry.queryKey.join('|'));

test('the dict cache key carries locale and data source version', () => {
  setupDisguise({ locale: 'zh-CN', fetchAllDictData: async () => ({}) });
  const zh = dictDataQueryKey().value;
  assert.deepEqual(zh.slice(0, DICT_DATA_ALL_QUERY_KEY.length), [
    'disguise-ui',
    'dict',
    'all',
  ]);
  assert.equal(zh[DICT_DATA_ALL_QUERY_KEY.length], 'zh-CN');
  setupDisguise({ locale: 'en-US' });
  const en = dictDataQueryKey().value;
  assert.equal(en[DICT_DATA_ALL_QUERY_KEY.length], 'en-US');
  assert.notEqual(en.join('|'), zh.join('|'));
  const version = en.at(-1);
  setupDisguise({ fetchAllDictData: async () => ({}) });
  assert.notEqual(
    dictDataQueryKey().value.at(-1),
    version,
    'a new loader means a new source',
  );
});

test('one locale shares a single request and cache entry across consumers', async () => {
  let calls = 0;
  setupDisguise({
    locale: 'zh-CN',
    fetchAllDictData: async () => {
      calls += 1;
      return { status: [{ code: '1', name: '启用' }] };
    },
  });
  const client = queryClient();
  const first = mountDict({ code: 'status' }, client);
  const second = mountDict({ code: 'status' }, client);
  await until(() => first.view.options.value.length === 1);
  assert.equal(calls, 1, 'the second consumer must hit the shared cache');
  assert.equal(cacheKeys(client).length, 1);
  assert.equal(second.view.label.value, '启用');
  assert.equal(first.root.children[0].props['data-label'], '启用');
});

test('switching locale refetches and keeps both cache entries', async () => {
  const labels = { 'zh-CN': '启用', 'en-US': 'Enabled' };
  let calls = 0;
  setupDisguise({
    locale: 'zh-CN',
    fetchAllDictData: async () => {
      calls += 1;
      return {
        status: [{ code: '1', name: labels[getLocale().value] ?? '' }],
      };
    },
  });
  const client = queryClient();
  const table = mountDict({ code: 'status' }, client);
  await until(() => table.view.label.value === '启用');
  assert.equal(calls, 1);
  // 版本号会随其他用例重新注入字典源递增，这里按当前值断言
  const version = dictDataQueryKey().value.at(-1);
  setupDisguise({ locale: 'en-US' });
  await until(() => calls === 2);
  assert.deepEqual(
    cacheKeys(client).sort(),
    [
      [...DICT_DATA_ALL_QUERY_KEY, 'zh-CN', version].join('|'),
      [...DICT_DATA_ALL_QUERY_KEY, 'en-US', version].join('|'),
    ].sort(),
  );
  await until(() => table.view.label.value === 'Enabled');
  assert.equal(table.root.children[0].props['data-label'], 'Enabled');
});

test('a re-injected loader isolates the cache from the previous session', async () => {
  setupDisguise({
    locale: 'zh-CN',
    fetchAllDictData: async () => ({ status: [{ code: '1', name: '旧账号' }] }),
  });
  const client = queryClient();
  const table = mountDict({ code: 'status' }, client);
  await until(() => table.view.label.value === '旧账号');
  setupDisguise({
    fetchAllDictData: async () => ({ status: [{ code: '1', name: '新账号' }] }),
  });
  await until(() => table.view.label.value === '新账号');
  assert.equal(cacheKeys(client).length, 2);
});
