import assert from 'node:assert/strict';
import { after, afterEach, beforeEach, test } from 'node:test';
import { computed, h, nextTick, reactive, ref, toRef } from 'vue';

import {
  byClass,
  collectText,
  createAppWithInstance,
  createTestRenderer,
} from './helpers/record-renderer.mjs';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('table-persistence');
after(() => server.close());
const load = (name) =>
  server.ssrLoadModule(`/src/components/table-entity/composables/${name}.ts`);
const { useColumnSettings } = await load('use-column-settings');
const { useColumnFixed } = await load('use-column-fixed');
const { useColumnResize } = await load('use-column-resize');
const { useTablePersistence } = await load('use-table-persistence');
const { setupDisguise } = await server.ssrLoadModule('/src/setup.ts');

const { renderer } = createTestRenderer();
const apps = [];
let storage;
const originalWindow = globalThis.window;
const originalDocument = globalThis.document;
beforeEach(() => {
  setupDisguise({ storageKey: '' });
  storage = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  };
});
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount();
  setupDisguise({ storageKey: '' });
  if (originalWindow === undefined) delete globalThis.window;
  else globalThis.window = originalWindow;
  if (originalDocument === undefined) delete globalThis.document;
  else globalThis.document = originalDocument;
});
const key = (name) => `disguise-ui:table-entity:${name}`;
const columns = () => [
  {
    key: 'name',
    title: 'Name',
    width: 120,
    align: 'center',
    headerAlign: 'right',
  },
  { key: 'age', title: 'Age', width: 80 },
];
function mount(input = {}, initialColumns = columns()) {
  const props = reactive(input);
  const source = ref(initialColumns);
  let api;
  const table = createAppWithInstance(
    renderer,
    // 列宽、对齐、固定都写成 DOM 属性与类名，断言覆盖真正的渲染产物
    () =>
      h(
        'div',
        { class: 'table-persistence' },
        api.rendered.value.map((col) => {
          const classes = ['table-col', `is-${col.fixed ?? 'static'}`];
          if (col.align) classes.push(`align-${col.align}`);
          if (col.headerAlign) classes.push(`head-${col.headerAlign}`);
          return h(
            'span',
            {
              class: classes.join(' '),
              'data-key': col.key,
              'data-width': col.width ?? '',
            },
            col.title ?? col.key,
          );
        }),
      ),
    () => {
      const settings = useColumnSettings(source);
      const fixed = useColumnFixed(source);
      const resize = useColumnResize(30);
      const dimensions = useTablePersistence({
        storageKey: toRef(props, 'storageKey'),
        height: toRef(props, 'height'),
        rowHeight: toRef(props, 'rowHeight'),
        columns: source,
        settings,
        fixed,
        resize,
      });
      api = { settings, fixed, resize, ...dimensions };
      api.rendered = computed(() =>
        fixed.applyFixed(
          settings.applyAlign(
            resize.applyColumnWidths(settings.visibleColumns.value),
          ),
        ),
      );
    },
  );
  table.app.mount(table.root);
  apps.push(table.app);
  return {
    ...api,
    props,
    source,
    root: table.root,
    unmount: () => {
      table.app.unmount();
      apps.splice(apps.indexOf(table.app), 1);
    },
  };
}
/** 读取真正渲染出来的列节点，属性缺失或值不对时会返回空/错值。 */
function renderedColumns(table) {
  return byClass(table.root, 'table-col').map((el) => ({
    key: el.props['data-key'],
    width: String(el.props['data-width'] ?? ''),
    classes: String(el.props.class).split(' '),
    text: collectText(el),
  }));
}

test('all column preferences and dimensions survive a remount without mutating columns', async () => {
  const original = columns();
  const table = mount(
    { storageKey: 'users', height: '70%', rowHeight: 56 },
    original,
  );
  table.settings.reorderSettings(
    [...table.settings.orderedSettings.value].reverse(),
  );
  table.settings.toggleColumn('age');
  table.settings.setHeaderAlign('name', 'left');
  table.settings.setContentAlign('name', 'right');
  table.fixed.setFixed('name', 'right');
  table.resize.setWidth('name', 240);
  await nextTick();
  table.unmount();
  const restored = mount({ storageKey: 'users' });
  assert.equal(restored.height.value, '70%');
  assert.equal(restored.rowHeight.value, 56);
  assert.deepEqual(restored.settings.getState().orderedKeys, ['age', 'name']);
  assert.deepEqual(restored.settings.getState().hiddenKeys, ['age']);
  assert.deepEqual(renderedColumns(restored), [
    {
      key: 'name',
      width: '240',
      classes: ['table-col', 'is-right', 'align-right', 'head-left'],
      text: 'Name',
    },
  ]);
  assert.deepEqual(original, columns());
});

test('explicit heights take precedence and later prop changes are saved', async () => {
  mount({ storageKey: 'users', height: 640, rowHeight: 48 }).unmount();
  const table = mount({ storageKey: 'users', height: '50%', rowHeight: 60 });
  assert.equal(table.height.value, '50%');
  assert.equal(table.rowHeight.value, 60);
  table.props.height = 500;
  table.props.rowHeight = 72;
  await nextTick();
  table.unmount();
  const restored = mount({ storageKey: 'users' });
  assert.equal(restored.height.value, 500);
  assert.equal(restored.rowHeight.value, 72);
});

test('async columns restore cached settings; new columns are visible and removed keys are ignored', async () => {
  const first = mount({ storageKey: 'async' });
  first.settings.toggleColumn('name');
  first.resize.setWidth('name', 200);
  first.fixed.setFixed('name', 'left');
  first.unmount(); // Flush even when unmounted before the watcher runs.
  const table = mount({ storageKey: 'async' }, []);
  await nextTick();
  assert.deepEqual(JSON.parse(storage.get(key('async'))).hiddenKeys, ['name']);
  table.source.value = [...columns(), { key: 'email', width: 140 }];
  await nextTick();
  assert.deepEqual(table.settings.getState().hiddenKeys, ['name']);
  assert.deepEqual(
    renderedColumns(table).map((col) => col.key),
    ['age', 'email'],
  );
  assert.equal(table.resize.widthOverrides.name, 200);
  table.source.value = [{ key: 'email', width: 140 }];
  await nextTick();
  const saved = JSON.parse(storage.get(key('async')));
  assert.deepEqual(saved.orderedKeys, ['email']);
  assert.deepEqual(saved.hiddenKeys, []);
  assert.deepEqual(saved.widths, {});
});

test('keys isolate tables, can change dynamically and an omitted key disables storage', async () => {
  const table = mount({ storageKey: 'one' });
  table.settings.toggleColumn('name');
  table.resize.setWidth('age', 160);
  await nextTick();
  table.props.storageKey = 'two';
  await nextTick();
  assert.deepEqual(table.settings.getState().hiddenKeys, []);
  assert.deepEqual(table.resize.widthOverrides, {});
  table.settings.toggleColumn('age');
  await nextTick();
  table.props.storageKey = 'one';
  await nextTick();
  assert.deepEqual(table.settings.getState().hiddenKeys, ['name']);
  assert.equal(table.resize.widthOverrides.age, 160);
  assert.deepEqual(
    mount({ storageKey: 'two' }).settings.getState().hiddenKeys,
    ['age'],
  );
  const count = storage.size;
  const plain = mount();
  plain.settings.toggleColumn('name');
  await nextTick();
  assert.equal(storage.size, count);
  assert.deepEqual(mount().settings.getState().hiddenKeys, []);
});

test('reset clears persisted overrides, including column widths and alignment', async () => {
  const table = mount({ storageKey: 'reset' });
  table.resize.setWidth('name', 250);
  table.settings.setHeaderAlign('name', 'left');
  table.settings.setContentAlign('name', 'right');
  table.settings.toggleColumn('name');
  table.fixed.setFixed('name', 'left');
  await nextTick();
  table.settings.reset();
  table.fixed.reset();
  table.resize.reset();
  await nextTick();
  table.unmount();
  const [restored] = renderedColumns(mount({ storageKey: 'reset' }));
  assert.equal(restored.width, '120');
  assert.equal(restored.classes.includes('align-center'), true);
  assert.equal(restored.classes.includes('head-right'), true);
  assert.equal(restored.classes.includes('is-right'), false);
});

test('dragged widths persist and a subsequent panel width replaces them', async () => {
  const listeners = new Map();
  globalThis.document = {
    body: { style: {} },
    addEventListener: (name, listener) => listeners.set(name, listener),
    removeEventListener: (name) => listeners.delete(name),
  };
  const table = mount({ storageKey: 'drag' });
  table.resize.onViewportMouseDown({
    clientX: 119,
    preventDefault() {},
    stopPropagation() {},
    target: {
      closest: () => ({
        dataset: { key: 'name' },
        getBoundingClientRect: () => ({ left: 0, width: 120 }),
      }),
    },
  });
  listeners.get('mousemove')({ clientX: 199 });
  listeners.get('mouseup')();
  await nextTick();
  assert.equal(JSON.parse(storage.get(key('drag'))).widths.name, 200);
  table.resize.setWidth('name', 180);
  table.unmount();
  assert.equal(renderedColumns(mount({ storageKey: 'drag' }))[0].width, '180');
  assert.equal(listeners.size, 0);
});

test('invalid caches are filtered and damaged or unknown versions fall back to defaults', () => {
  for (const value of ['{', 'null', '[]', '{"version":99}']) {
    storage.set(key('bad'), value);
    const table = mount({ storageKey: 'bad' });
    assert.equal(table.height.value, '100%');
    assert.equal(table.rendered.value.length, 2);
    table.unmount();
  }
  storage.set(
    key('bad'),
    JSON.stringify({
      version: 1,
      height: 'abc',
      rowHeight: -1,
      orderedKeys: ['age', 'age', 'missing', 123],
      hiddenKeys: ['missing'],
      widths: { name: -100, age: '200' },
      headerAlign: { name: 'invalid' },
      contentAlign: { name: 'right' },
      fixed: { name: true, age: 'right' },
    }),
  );
  const table = mount({ storageKey: 'bad' });
  const cells = renderedColumns(table);
  assert.deepEqual(
    cells.map((col) => col.key),
    ['age', 'name'],
  );
  assert.deepEqual(cells[0].classes, ['table-col', 'is-right']);
  assert.equal(cells[0].width, '80');
  assert.deepEqual(cells[1].classes, [
    'table-col',
    'is-static',
    'align-right',
    'head-right',
  ]);
  assert.equal(table.height.value, '100%');
  assert.equal(table.rowHeight.value, 40);
});

test('SSR and blocked or full storage leave the table functional', async () => {
  delete globalThis.window;
  assert.equal(renderedColumns(mount({ storageKey: 'ssr' })).length, 2);
  globalThis.window = {};
  Object.defineProperty(globalThis.window, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('Storage blocked');
    },
  });
  const blocked = mount({ storageKey: 'blocked' });
  blocked.settings.toggleColumn('name');
  await nextTick();
  assert.equal(renderedColumns(blocked).length, 1);
  Object.defineProperty(globalThis.window, 'localStorage', {
    value: {
      getItem: () => null,
      setItem: () => {
        throw new Error('Quota exceeded');
      },
    },
  });
  const full = mount({ storageKey: 'full' });
  full.resize.setWidth('name', 220);
  await nextTick();
  assert.equal(renderedColumns(full)[0].width, '220');
});

test('global injection enables all tables and isolates pages and table schemas', async () => {
  setupDisguise({ storageKey: 'admin' });
  globalThis.window.location = { pathname: '/users', hash: '' };
  const users = mount();
  users.settings.toggleColumn('age');
  users.resize.setWidth('name', 210);
  await nextTick();
  users.unmount();
  const restored = mount();
  assert.deepEqual(restored.settings.getState().hiddenKeys, ['age']);
  assert.equal(renderedColumns(restored)[0].width, '210');
  // Source column order does not change the automatic identity.
  assert.deepEqual(
    mount({}, columns().reverse()).settings.getState().hiddenKeys,
    ['age'],
  );
  assert.deepEqual(
    mount({}, [{ key: 'department' }]).settings.getState().hiddenKeys,
    [],
  );
  globalThis.window.location.pathname = '/departments';
  assert.deepEqual(mount().settings.getState().hiddenKeys, []);
  assert.ok(
    [...storage.keys()].every((name) => name.startsWith(key('admin:'))),
  );
});

test('global keys support reactive account changes, getters, reinjection and disabling', async () => {
  const account = ref('alice');
  setupDisguise({ storageKey: account });
  const table = mount();
  table.settings.toggleColumn('name');
  await nextTick();
  account.value = 'bob';
  await nextTick();
  assert.deepEqual(table.settings.getState().hiddenKeys, []);
  table.resize.setWidth('age', 150);
  await nextTick();
  account.value = 'alice';
  await nextTick();
  assert.deepEqual(table.settings.getState().hiddenKeys, ['name']);
  assert.deepEqual(table.resize.widthOverrides, {});
  setupDisguise({});
  assert.deepEqual(mount().settings.getState().hiddenKeys, ['name']);
  setupDisguise({ storageKey: () => `app:${account.value}` });
  await nextTick();
  table.settings.toggleColumn('age');
  await nextTick();
  assert.deepEqual(mount().settings.getState().hiddenKeys, ['age']);
  setupDisguise({ storageKey: '' });
  await nextTick();
  const saved = new Map(storage);
  table.settings.toggleColumn('name');
  await nextTick();
  assert.deepEqual(storage, saved);
  assert.deepEqual(mount().settings.getState().hiddenKeys, []);
});

test('explicit table keys override global keys and an empty key opts out', async () => {
  setupDisguise({ storageKey: 'admin' });
  const explicit = mount({ storageKey: 'custom' });
  explicit.resize.setWidth('name', 190);
  await nextTick();
  assert.equal(JSON.parse(storage.get(key('custom'))).widths.name, 190);
  setupDisguise({ storageKey: 'another-account' });
  await nextTick();
  assert.equal(renderedColumns(explicit)[0].width, '190');
  const saved = new Map(storage);
  const disabled = mount({ storageKey: '' });
  disabled.settings.toggleColumn('age');
  disabled.resize.setWidth('name', 250);
  await nextTick();
  assert.deepEqual(storage, saved);
  assert.deepEqual(
    mount({ storageKey: '' }).settings.getState().hiddenKeys,
    [],
  );
});

test('mounted tables retain their own page scope when a global account prefix changes', async () => {
  setupDisguise({ storageKey: 'alice' });
  globalThis.window.location = { pathname: '/users', hash: '' };
  const users = mount();
  users.settings.toggleColumn('name');
  await nextTick();
  globalThis.window.location.pathname = '/departments';
  const departments = mount();
  departments.settings.toggleColumn('age');
  await nextTick();
  setupDisguise({ storageKey: 'bob' });
  await nextTick();
  assert.deepEqual(users.settings.getState().hiddenKeys, []);
  assert.deepEqual(departments.settings.getState().hiddenKeys, []);
  setupDisguise({ storageKey: 'alice' });
  await nextTick();
  assert.deepEqual(users.settings.getState().hiddenKeys, ['name']);
  assert.deepEqual(departments.settings.getState().hiddenKeys, ['age']);
});

test('globally persisted async columns restore and hash routes have separate configurations', async () => {
  setupDisguise({ storageKey: 'app' });
  globalThis.window.location = { pathname: '/', hash: '#/users?tab=list' };
  const first = mount();
  first.settings.toggleColumn('age');
  first.unmount();
  const table = mount({}, []);
  await nextTick();
  table.source.value = columns();
  await nextTick();
  assert.deepEqual(table.settings.getState().hiddenKeys, ['age']);
  // Later schema changes keep the mounted table's identity and preferences.
  table.source.value.push({ key: 'email' });
  await nextTick();
  assert.deepEqual(table.settings.getState().hiddenKeys, ['age']);
  globalThis.window.location.hash = '#/users?tab=other';
  assert.deepEqual(mount().settings.getState().hiddenKeys, ['age']);
  globalThis.window.location.hash = '#/departments';
  assert.deepEqual(mount().settings.getState().hiddenKeys, []);
});
