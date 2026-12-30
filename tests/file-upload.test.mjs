import assert from 'node:assert/strict';
import { after, afterEach, mock, test } from 'node:test';
import { h, nextTick, ref } from 'vue';
import { compileScript, parse } from 'vue/compiler-sfc';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';
import { ElIcon, ElMessage, ID_INJECTION_KEY } from 'element-plus';

import {
  collectText,
  createAppWithInstance,
  createNode,
  createTestRenderer,
  findAll,
  findComponent,
} from './helpers/record-renderer.mjs';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('file-upload', {
  configFile: false,
  resolve: {
    alias: {
      '@': new URL('../src', import.meta.url).pathname,
      'vue-draggable-plus': new URL(
        './helpers/vue-draggable-stub.mjs',
        import.meta.url,
      ).pathname,
    },
  },
  // Compile client render functions so the test can exercise real click handlers.
  plugins: [
    {
      name: 'test-vue-render',
      transform(source, id) {
        // Video dialogs require a browser DOM and are unrelated to file actions.
        if (id.endsWith('/src/runtime/modal.ts')) {
          return 'export const useVbenModal = () => [() => null, {}];';
        }
        if (!id.endsWith('.vue')) return;
        const { descriptor } = parse(source, { filename: id });
        const script = compileScript(descriptor, { id, inlineTemplate: true });
        return {
          code: transpileModule(script.content, {
            compilerOptions: {
              module: ModuleKind.ESNext,
              target: ScriptTarget.ES2022,
            },
          }).outputText,
        };
      },
    },
  ],
});
after(() => server.close());
const { setupDisguise } = await server.ssrLoadModule('/src/setup.ts');
const { default: FileUpload } = await server.ssrLoadModule(
  '/src/components/file-upload/file-upload.vue',
);
const { default: FileStatus } = await server.ssrLoadModule(
  '/src/components/file-upload/components/file-status.vue',
);
// 走同一个 vite 模块图，替身里的拖拽入口才和组件用的是同一份状态。
const { dragFromTo, findDraggable } = await server.ssrLoadModule(
  '/tests/helpers/vue-draggable-stub.mjs',
);

const teleportTarget = createNode('teleport');
const { renderer } = createTestRenderer({
  querySelector: () => teleportTarget,
});
const apps = [];
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount();
  mock.restoreAll();
  setupDisguise({ uploadFile: null });
});

function mount(render) {
  const mounted = createAppWithInstance(renderer, render);
  mounted.app.provide(ID_INJECTION_KEY, { prefix: 0, current: 0 });
  mounted.app.component('ElIcon', ElIcon);
  mounted.app.mount(mounted.root);
  apps.push(mounted.app);
  return mounted;
}

const actionIcons = (root) =>
  findAll(root, (el) => el.props.class?.includes('file-action-icon'));

test('failed files show only remove, and action callbacks receive the file', async () => {
  const file = { name: '附件.xlsx', url: '/attachment.xlsx' };
  const status = ref('error');
  const disabled = ref(false);
  const showRemove = ref(true);
  const actions = [];
  const { root } = mount(() =>
    h(FileStatus, {
      status: status.value,
      file,
      disabled: disabled.value,
      showRemove: showRemove.value,
      onPreview: (value) => actions.push(['preview', value]),
      onDownload: (value) => actions.push(['download', value]),
      onRemove: (value) => actions.push(['remove', value]),
    }),
  );
  assert.equal(actionIcons(root).length, 1);
  let stopped = false;
  actionIcons(root)[0].props.onClick({
    stopPropagation: () => (stopped = true),
  });
  assert.equal(stopped, true);
  assert.deepEqual(actions, [['remove', file]]);

  showRemove.value = false;
  await nextTick();
  assert.equal(actionIcons(root).length, 0);
  showRemove.value = true;
  disabled.value = true;
  await nextTick();
  assert.equal(actionIcons(root).length, 0);

  disabled.value = false;
  status.value = 'success';
  await nextTick();
  assert.equal(actionIcons(root).length, 3);
  for (const icon of actionIcons(root)) {
    icon.props.onClick({ stopPropagation() {} });
  }
  assert.deepEqual(actions.slice(1), [
    ['preview', file],
    ['download', file],
    ['remove', file],
  ]);
});

test('a disabled row keeps preview and download because reading is not editing', async () => {
  const file = { name: '附件.xlsx', url: '/attachment.xlsx' };
  const actions = [];
  const { root } = mount(() =>
    h(FileStatus, {
      status: 'success',
      file,
      disabled: true,
      showRemove: true,
      onPreview: (value) => actions.push(['preview', value]),
      onDownload: (value) => actions.push(['download', value]),
      onRemove: (value) => actions.push(['remove', value]),
    }),
  );
  assert.equal(
    findAll(root, (el) => el.props.class?.includes('file-action-icon')).length,
    2,
    '禁用只该收掉删除，预览与下载要留着',
  );
  for (const icon of actionIcons(root)) {
    icon.props.onClick({ stopPropagation() {} });
  }
  assert.deepEqual(actions, [
    ['preview', file],
    ['download', file],
  ]);
});

test('clicking remove deletes only the failed upload and allows another upload', async () => {
  mock.method(ElMessage, 'error', () => {});
  setupDisguise({
    uploadFile: async () => {
      throw new Error('Request failed with status code 422');
    },
  });
  const existing = { name: '附件.xlsx', url: '/existing.xlsx' };
  const modelValue = ref([existing]);
  const removals = [];
  const updates = [];
  const { root, getRootInstance } = mount(() =>
    h(FileUpload, {
      modelValue: modelValue.value,
      maxCount: 2,
      'onUpdate:modelValue': (value) => {
        updates.push(value);
        modelValue.value = value;
      },
      onRemove: (file) => removals.push(file),
    }),
  );
  const uploader = () => findComponent(getRootInstance(), 'ElUpload');
  const file = new File(['content'], '附件.xlsx', {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  assert.ok(uploader(), 'ElUpload must stay mounted while slots are free');
  await uploader().props.httpRequest({ file });
  await nextTick();
  assert.equal(actionIcons(root).length, 4);
  // A failed entry must not consume the remaining upload slot.
  assert.equal(uploader().props.beforeUpload(file), true);
  actionIcons(root)[0].props.onClick({ stopPropagation() {} });
  await nextTick();
  assert.equal(actionIcons(root).length, 3);
  assert.equal(findAll(root, (el) => el.props.class === 'file-item').length, 1);
  assert.deepEqual(modelValue.value, [existing]);
  assert.deepEqual(updates, []);
  assert.deepEqual(removals, [
    { name: file.name, type: file.type, size: file.size },
  ]);
});

test('reordering uploaded files emits the new model value order', async () => {
  const first = { name: 'first.pdf', url: '/first.pdf' };
  const second = { name: 'second.pdf', url: '/second.pdf' };
  const modelValue = ref([first, second]);
  const { root } = mount(() =>
    h(FileUpload, {
      modelValue: modelValue.value,
      maxCount: 3,
      'onUpdate:modelValue': (value) => {
        modelValue.value = value;
      },
    }),
  );

  const draggable = findDraggable(root, 'file-list__uploaded');
  assert.ok(draggable, 'the uploaded list must be wrapped by the draggable');
  const emitted = [];
  const before = modelValue.value;
  // 渲染顺序按文件名在列表文本里出现的先后判断，模板微调不影响该断言
  const domOrder = () => {
    const text = collectText(draggable);
    return text.indexOf('first.pdf') < text.indexOf('second.pdf')
      ? ['first.pdf', 'second.pdf']
      : ['second.pdf', 'first.pdf'];
  };
  assert.deepEqual(domOrder(), ['first.pdf', 'second.pdf']);

  // 替身按真实库的语义原地改数组并 emit 同一个引用
  assert.equal(dragFromTo(draggable, 0, 1), true);
  await nextTick();

  assert.deepEqual(
    modelValue.value.map((item) => item.name),
    ['second.pdf', 'first.pdf'],
  );
  assert.deepEqual(domOrder(), ['second.pdf', 'first.pdf']);
  assert.equal(before.map((item) => item.name).join(), 'first.pdf,second.pdf');
});

test('dragging is ignored while the upload area is disabled', async () => {
  const first = { name: 'a.pdf', url: '/a.pdf' };
  const second = { name: 'b.pdf', url: '/b.pdf' };
  const modelValue = ref([first, second]);
  const emitted = [];
  const { root } = mount(() =>
    h(FileUpload, {
      modelValue: modelValue.value,
      maxCount: 3,
      disabled: true,
      'onUpdate:modelValue': (value) => {
        emitted.push(value);
        modelValue.value = value;
      },
    }),
  );
  const draggable = findDraggable(root, 'file-list__uploaded');
  assert.equal(dragFromTo(draggable, 0, 1), false);
  await nextTick();
  assert.deepEqual(emitted, []);
  assert.deepEqual(
    modelValue.value.map((item) => item.name),
    ['a.pdf', 'b.pdf'],
  );
});
