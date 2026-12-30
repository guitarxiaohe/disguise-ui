import assert from 'node:assert/strict';

import { after, afterEach, test } from 'node:test';
import { h, nextTick, ref } from 'vue';
import { compileScript, parse } from 'vue/compiler-sfc';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';

import {
  collectText,
  createAppWithInstance,
  createNode,
  createTestRenderer,
  findAll,
} from './helpers/record-renderer.mjs';
import { createTestServer } from './helpers/vite-server.mjs';

// 同 schema-form-view-mode：自己编译 SFC 避开 vite:vue 的 ssr 分支，
// element-plus 用替身，真组件的 setup 与指令都要摸真实 DOM。
const server = await createTestServer('upload-value-shape', {
  configFile: false,
  resolve: {
    alias: {
      '@': new URL('../src', import.meta.url).pathname,
      'element-plus': new URL(
        './helpers/element-plus-stub.mjs',
        import.meta.url,
      ).pathname,
      'vue-draggable-plus': new URL(
        './helpers/vue-draggable-stub.mjs',
        import.meta.url,
      ).pathname,
    },
  },
  plugins: [
    {
      name: 'test-vue-render',
      transform(source, id) {
        if (id.endsWith('/src/runtime/modal.ts')) {
          return 'export const useVbenModal = () => [() => null, {}];';
        }
        // 裁剪弹窗在卸载时摘 window 上的指针监听，记录渲染器没有 window。
        if (
          id.endsWith('/src/components/picture-upload/image-crop-dialog.vue')
        ) {
          return "export default { name: 'image-crop-dialog', render: () => null };";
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
const { default: PictureUpload } = await server.ssrLoadModule(
  '/src/components/picture-upload/picture-upload.vue',
);
const { toAttachmentList, toCommaString } = await server.ssrLoadModule(
  '/src/components/file-upload/composables/attachment-value.ts',
);

setupDisguise({ locale: 'zh-CN', uploadFile: null });

const teleportTarget = createNode('teleport');
const { renderer } = createTestRenderer({
  querySelector: () => teleportTarget,
});
const apps = [];
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount();
});

function mount(render) {
  const mounted = createAppWithInstance(renderer, render);
  mounted.app.directive('loading', {});
  mounted.app.mount(mounted.root);
  apps.push(mounted.app);
  return mounted;
}

const tiles = (root) =>
  findAll(root, (el) => el.props.class?.includes('picture-upload__image-wrap'));
const fileRows = (root) =>
  findAll(root, (el) => el.props.class === 'file-item');

test('a bare url string still renders exactly one single picture', () => {
  const { root } = mount(() =>
    h(PictureUpload, { modelValue: '/a.svg', showRemove: false }),
  );
  assert.equal(tiles(root).length, 1);
  assert.equal(
    findAll(root, (el) =>
      el.props.class?.includes('picture-upload__uploader--multiple'),
    ).length,
    0,
    '标量入参不能被误判成多图模式',
  );
});

test('the picture grid lists one tile per url for every value shape', () => {
  const shapes = [
    ['/a.svg,/b.svg,/c.svg', 3],
    [['/a.svg', '/b.svg'], 2],
    [{ url: '/a.svg' }, { fileUrl: '/b.svg' }],
  ];
  for (const [modelValue, expected] of shapes.slice(0, 2)) {
    const { root } = mount(() =>
      h(PictureUpload, { modelValue, maxCount: 5, disabled: true }),
    );
    assert.equal(
      tiles(root).length,
      expected,
      `${modelValue} 该有 ${expected} 张`,
    );
  }

  const { root } = mount(() =>
    h(PictureUpload, {
      modelValue: [{ fileUrl: '/a.svg' }, { url: '/b.svg' }],
      maxCount: 5,
    }),
  );
  assert.equal(tiles(root).length, 2);
  const sources = findAll(
    root,
    (el) => el.props.class === 'picture-upload__image',
  ).map((el) => el.props.src);
  assert.deepEqual(sources, ['/a.svg', '/b.svg']);
});

test('a disabled file list keeps one readable row per comma-separated url', () => {
  const { root } = mount(() =>
    h(FileUpload, {
      modelValue: '/attach/spec.pdf,/attach/list.xlsx',
      maxCount: 4,
      disabled: true,
    }),
  );
  assert.equal(fileRows(root).length, 2);
  const text = collectText(root);
  assert.ok(text.includes('spec.pdf'), '裸串要能从地址推出显示名');
  assert.ok(text.includes('list.xlsx'));
});

test('removing from a comma string writes back a comma string', async () => {
  const modelValue = ref('/a.svg,/b.svg,/c.svg');
  const emitted = [];
  const { root } = mount(() =>
    h(PictureUpload, {
      modelValue: modelValue.value,
      maxCount: 4,
      'onUpdate:modelValue': (value) => {
        emitted.push(value);
        modelValue.value = value;
      },
    }),
  );
  const remove = findAll(root, (el) =>
    el.props.class?.includes('picture-upload__remove'),
  )[0];
  remove.props.onClick({ stopPropagation() {}, preventDefault() {} });
  await nextTick();
  assert.deepEqual(emitted, ['/b.svg,/c.svg']);
});

test('attachment values round-trip through the shared normalizer', () => {
  assert.deepEqual(toAttachmentList(''), []);
  assert.deepEqual(
    toAttachmentList('/a.pdf').map((item) => item.name),
    ['a.pdf'],
  );
  assert.equal(toAttachmentList('/a.pdf,/b.pdf').length, 2);
  assert.deepEqual(
    toAttachmentList([
      { fileUrl: '/a.pdf' },
      { url: '/b.pdf', name: 'b.pdf' },
    ]).map((item) => item.fileUrl || item.url),
    ['/a.pdf', '/b.pdf'],
  );
  assert.equal(
    toCommaString([{ fileUrl: '/a.pdf' }, { url: '/b.pdf' }]),
    '/a.pdf,/b.pdf',
  );
});
