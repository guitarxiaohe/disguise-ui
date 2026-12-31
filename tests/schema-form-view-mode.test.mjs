import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

import { after, afterEach, test } from 'node:test';
import { h, nextTick } from 'vue';
import { compileScript, parse } from 'vue/compiler-sfc';
import { ModuleKind, ScriptTarget, transpileModule } from 'typescript';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';

import {
  byClass,
  collectText,
  createAppWithInstance,
  createTestRenderer,
  findAllComponents,
  findComponent,
} from './helpers/record-renderer.mjs';
import { createTestServer } from './helpers/vite-server.mjs';

// 和 file-upload 用同一套「自己编译 SFC」的方式：走 vite:vue 的 ssr 分支会给
// setup 套一层 useSSRContext 的样式登记，客户端渲染器下拿不到上下文直接抛错。
// element-plus 换成替身，真组件的 setup 与指令都要摸真实 DOM。
const server = await createTestServer('schema-form-view-mode', {
  configFile: false,
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('../src', import.meta.url)),
      'element-plus': fileURLToPath(
        new URL('./helpers/element-plus-stub.mjs', import.meta.url),
      ),
      'vue-draggable-plus': fileURLToPath(
        new URL('./helpers/vue-draggable-stub.mjs', import.meta.url),
      ),
    },
  },
  plugins: [
    {
      name: 'test-vue-render',
      transform(source, id) {
        if (id.endsWith('/src/runtime/modal.ts')) {
          return 'export const useVbenModal = () => [() => null, {}];';
        }
        // 富文本编辑器整条 tiptap 链路与详情呈现无关，替身压掉模块成本。
        if (id.endsWith('/src/components/rich-text-editor/index.vue')) {
          return [
            "import { h } from 'vue';",
            "export default { name: 'rich-text-editor', inheritAttrs: false, setup(_props, { attrs, slots }) {",
            "  return () => h('div', { class: 'stub-rich-text-editor', ...attrs }, Object.values(slots).flatMap((slot) => (slot ? slot() : [])));",
            '} };',
          ].join('\n');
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
const { clearEntities, registerEntity } = await server.ssrLoadModule(
  '/src/entities/index.ts',
);
const { default: SchemaForm } = await server.ssrLoadModule(
  '/src/components/schema-form/schema-form.vue',
);
const { resolveUiLanguage } = await server.ssrLoadModule(
  '/src/components/schema-form/translate-validation.ts',
);
setupDisguise({ locale: 'zh-CN', fetchAllDictData: null });

const { renderer } = createTestRenderer();
const apps = [];
const clients = [];
afterEach(() => {
  for (const app of apps.splice(0)) app.unmount();
  for (const client of clients.splice(0)) client.clear();
  clearEntities();
  setupDisguise({ locale: 'zh-CN', fetchAllDictData: null });
});

function mountForm(props) {
  const mounted = createAppWithInstance(renderer, () =>
    h(SchemaForm, { modelValue: {}, ...props }),
  );
  // 表单上的 v-loading 由使用方注册 EP 插件提供，这里给空实现压掉解析告警。
  mounted.app.directive('loading', {});
  // 每个表单项都会挂 useDictData，没有 QueryClient 起不来。
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  clients.push(client);
  mounted.app.use(VueQueryPlugin, { queryClient: client });
  mounted.app.mount(mounted.root);
  apps.push(mounted.app);
  return mounted;
}

/** 回显是 watch 里的异步补拉，等几个 tick 让它落回 readonlyValue */
async function settle() {
  for (let index = 0; index < 6; index += 1) await nextTick();
}

/**
 * 明细表是 defineAsyncComponent，动态 import 要真实宏任务才落位。
 * 并发跑测试文件时固定几个 tick 不够，给个谓词就等到出现为止。
 */
async function settleAsync(until) {
  const rounds = until ? 100 : 4;
  for (let index = 0; index < rounds; index += 1) {
    await new Promise((resolve) => setTimeout(resolve, until ? 20 : 5));
    await settle();
    if (until?.()) return;
  }
}

/** 替身组件不声明 props，值全落在 attrs 上；编译后的模板还保留连字符属性名。 */
function given(instance, key) {
  if (!instance) return undefined;
  const kebab = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
  const bag = { ...instance.attrs, ...instance.props };
  return bag[key] ?? bag[kebab];
}

const values = {
  brand: 'sp',
  code: 'SP17-0001',
  enabled: true,
  sort: 12.5,
};

const children = [
  { prop: 'code', label: '编号', type: 'text' },
  { prop: 'sort', label: '排序', type: 'number' },
  { prop: 'enabled', label: '启用', type: 'switch' },
  {
    prop: 'brand',
    label: '品牌',
    type: 'select',
    options: [{ label: 'SP 系列', value: 'sp' }],
  },
];

const schema = [{ type: 'group', label: '基本信息', anchor: true, children }];

const uploadSchema = [
  {
    type: 'group',
    label: '资料',
    anchor: true,
    children: [
      { prop: 'cover', label: '封面', type: 'picture', props: { maxCount: 3 } },
      { prop: 'manual', label: '说明书', type: 'file', props: { maxCount: 2 } },
    ],
  },
];

const translateSchema = [
  {
    type: 'group',
    label: '名称',
    anchor: true,
    children: [
      {
        prop: 'name',
        label: '商品名称',
        type: 'text',
        translateConfig: {
          language: [
            { code: 'en', label: 'English' },
            { code: 'de', label: 'Deutsch' },
            { code: 'zh_cn', label: '简体中文' },
          ],
        },
      },
    ],
  },
];

const readonlySchema = [
  {
    type: 'group',
    label: '基本信息',
    anchor: true,
    children: [
      ...children,
      {
        prop: 'applyNo',
        label: '申请单号',
        type: 'text',
        readonly: true,
        copyable: true,
      },
    ],
  },
];

test('view mode renders values as text instead of disabled controls', async () => {
  const { getRootInstance } = mountForm({
    schema,
    mode: 'view',
    modelValue: values,
  });
  await nextTick();
  const form = getRootInstance();

  assert.equal(
    findComponent(form, 'ElInput'),
    null,
    '详情抽屉里不该出现输入框，哪怕禁用',
  );
  assert.equal(findComponent(form, 'ElInputNumber'), null);
  assert.equal(findComponent(form, 'ElSwitch'), null);
  assert.equal(findComponent(form, 'AsyncSelect'), null);

  const texts = findAllComponents(form, 'readonly-text');
  assert.equal(texts.length, children.length);
  assert.deepEqual(
    texts.map((item) => item.props.value),
    ['SP17-0001', 12.5, '是', 'SP 系列'],
    '开关给文案、下拉给选项名，而不是原始值',
  );
  assert.ok(
    texts.every((item) => item.props.copyable === false),
    '整表查看态默认不铺复制按钮',
  );
});

test('view mode wraps every label and value in the ellipsis tooltip', async () => {
  const { getRootInstance } = mountForm({
    schema,
    mode: 'view',
    modelValue: values,
  });
  await nextTick();
  const form = getRootInstance();

  assert.ok(findComponent(form, 'ElTooltip'), '截断的文本要能 hover 看全文');
  const tips = findAllComponents(form, 'ellipsis-text');
  assert.deepEqual(
    tips.map((item) => item.props.text),
    [
      '基本信息',
      '编号',
      'SP17-0001',
      '排序',
      '12.5',
      '启用',
      '是',
      '品牌',
      'SP 系列',
    ],
    '分组标题、标签与取值都要走省略号',
  );
});

test('view mode shows pictures and attachments as detail media', async () => {
  const { getRootInstance, root } = mountForm({
    schema: uploadSchema,
    mode: 'view',
    modelValue: { cover: '/a.svg,/b.svg', manual: [{ url: '/spec.pdf' }] },
  });
  await nextTick();
  const form = getRootInstance();

  assert.equal(
    findComponent(form, 'PictureUpload'),
    null,
    '图片字段不该留一个禁用的上传控件',
  );
  assert.equal(findComponent(form, 'FileUpload'), null);

  const picture = findComponent(form, 'detail-picture');
  assert.ok(picture, '图片字段用等宽缩略图行呈现');
  assert.deepEqual(picture.props.urls, ['/a.svg', '/b.svg']);

  const file = findComponent(form, 'detail-files');
  assert.ok(file, '附件字段用等宽文件行呈现');
  assert.deepEqual(
    file.props.attachments.map((item) => item.fileUrl || item.url),
    ['/spec.pdf'],
  );

  assert.equal(
    byClass(root, 'schema-form-item--stack').length,
    2,
    '图集与附件自带宽度，详情态要占整行而不是并排挤成一条缝',
  );
});

test('view mode keeps the interface language visible and folds the rest behind a chip', async () => {
  const model = {
    name: {
      de: 'SP17 Rundsteckverbinder',
      en: 'SP17',
      zh_cn: 'SP17 圆形连接器',
    },
  };
  const { getRootInstance, root } = mountForm({
    schema: translateSchema,
    mode: 'view',
    modelValue: model,
  });
  await nextTick();
  const form = getRootInstance();

  assert.equal(
    findComponent(form, 'ElInput'),
    null,
    '多语言字段在详情里也不该留输入框',
  );
  assert.equal(findComponent(form, 'ElTabs'), null, '分页翻译工具条属于编辑态');

  const collapsed = findAllComponents(form, 'readonly-text');
  assert.deepEqual(
    collapsed.map((item) => item.props.value),
    ['SP17 圆形连接器'],
    '默认只铺界面语言那一条，其余语言收进计数徽标',
  );

  const chip = byClass(root, 'translate-field__chip')[0];
  assert.ok(chip, '折叠掉的语言要能展开看');
  assert.ok(
    collectText(chip).includes('3/3'),
    '计数徽标要说清译了几种、共几种',
  );

  chip.props.onClick({ stopPropagation() {} });
  await nextTick();
  const rows = findAllComponents(getRootInstance(), 'readonly-text');
  assert.deepEqual(
    rows.map((item) => item.props.value),
    ['SP17 圆形连接器', 'SP17', 'SP17 Rundsteckverbinder', 'SP17 圆形连接器'],
    '展开后按语言列表逐条给文本，顺序跟着候选走',
  );
});

test('the folded language is the interface language, not the first candidate', () => {
  const languages = [{ code: 'en' }, { code: 'de' }, { code: 'zh_cn' }];
  assert.equal(resolveUiLanguage(languages, 'zh-CN'), 'zh_cn');
  assert.equal(resolveUiLanguage(languages, 'de-DE'), 'de');
  assert.equal(
    resolveUiLanguage(languages, 'ja-JP'),
    'en',
    '界面语言没有候选时回落第一项，别显示成空白',
  );
  assert.equal(resolveUiLanguage([], 'zh-CN'), '');
});

test('field level readonly renders text with a copy button while editing', async () => {
  const { getRootInstance } = mountForm({
    schema: readonlySchema,
    mode: 'edit',
    modelValue: { ...values, applyNo: 'SQ-2026-0142' },
  });
  await nextTick();
  const form = getRootInstance();
  const texts = findAllComponents(form, 'readonly-text');

  assert.equal(texts.length, 1, '只有配了 readonly 的字段退化成文本');
  assert.deepEqual(texts[0].props.value, 'SQ-2026-0142');
  assert.equal(texts[0].props.copyable, true, '字段级 readonly 默认带复制');
  assert.ok(findComponent(form, 'ElInput'), '其余字段仍是可编辑控件');
});

test('edit mode leaves untouched fields editable', async () => {
  const { getRootInstance } = mountForm({ schema, mode: 'edit' });
  await nextTick();
  const input = findComponent(getRootInstance(), 'ElInput');

  assert.equal(given(input, 'disabled'), false);
});

test('view mode leaves the form machinery out so required marks cannot appear', async () => {
  const view = mountForm({ schema, mode: 'view' });
  await nextTick();
  const form = view.getRootInstance();

  assert.equal(
    findComponent(form, 'ElForm'),
    null,
    '详情态不套 ElForm：星号、校验、label 宽度池都不该在场',
  );
  assert.equal(findAllComponents(form, 'ElFormItem').length, 0);
  assert.equal(
    byClass(view.root, 'schema-form-item__label').length,
    children.length,
    '标签由详情行自己渲染，一个字段都不会少',
  );

  const create = mountForm({ schema, mode: 'create' });
  await nextTick();
  const createForm = findComponent(create.getRootInstance(), 'ElForm');
  assert.ok(createForm, '编辑态仍是 ElForm');
  assert.notEqual(
    given(createForm, 'hideRequiredAsterisk'),
    true,
    '编辑态要留着必填星号',
  );
});

test('anchor group titles opt out of the auto label width pool', async () => {
  const { getRootInstance } = mountForm({ schema, mode: 'create' });
  await nextTick();
  const items = findAllComponents(getRootInstance(), 'ElFormItem');

  assert.equal(
    given(items[0], 'labelWidth'),
    '100%',
    '通栏分组标题必须写死宽度，否则 EP 把整表标签对齐到它，字段内容列被挤成 0 宽',
  );
  assert.ok(
    items.slice(1).every((item) => given(item, 'labelWidth') === undefined),
    '字段项仍留在 auto 标签宽度里对齐',
  );
});

const relatedSchema = [
  {
    type: 'group',
    label: '关联',
    anchor: true,
    children: [
      {
        prop: 'region',
        label: '销售区域',
        type: 'cascader',
        options: [
          {
            label: '北美',
            value: 'na',
            children: [{ label: '美国', value: 'us' }],
          },
        ],
      },
      {
        prop: 'supplierId',
        label: '主供应商',
        type: 'async-select',
        apiOptions: { entityKey: 'supplier', labelKey: 'name', valueKey: 'id' },
      },
    ],
  },
];

test('view mode spells cascader codes out as the whole option path', async () => {
  const { getRootInstance } = mountForm({
    schema: relatedSchema,
    mode: 'view',
    modelValue: { region: ['na', 'us'], supplierId: 7 },
  });
  await settle();
  const texts = findAllComponents(getRootInstance(), 'readonly-text');

  assert.equal(texts.length, 2);
  assert.equal(
    texts[0].props.value,
    '北美 / 美国',
    '级联只读要给路径，裸 code 在详情里没有意义',
  );
});

test('view mode resolves entity-backed values through the selectedValues protocol', async () => {
  const requests = [];
  registerEntity({
    fetch: async (params) => {
      requests.push(params);
      const items = (params.selectedValues ?? [])
        .map((value) => String(value))
        .filter((value) => value !== '999')
        .map((value) => ({ id: value, name: `供应商 ${value}` }));
      return { items, total: items.length };
    },
    key: 'supplier',
    labelKey: 'name',
    valueKey: 'id',
  });

  const known = mountForm({
    schema: relatedSchema,
    mode: 'view',
    modelValue: { region: 'us', supplierId: 7 },
  });
  await settle();
  const resolved = findAllComponents(known.getRootInstance(), 'readonly-text');

  assert.equal(
    resolved[1].props.value,
    '供应商 7',
    '实体字段在详情态也要按当前值补一次名称',
  );
  assert.deepEqual(
    requests[0].selectedValues,
    [7],
    '补拉要按值过滤，不能取首页赌命中',
  );
  assert.equal(resolved[0].props.value, '北美 / 美国', '单值形态也要拼祖先');

  const unknown = mountForm({
    schema: relatedSchema,
    mode: 'view',
    modelValue: { supplierId: 999 },
  });
  await settle();
  assert.equal(
    findAllComponents(unknown.getRootInstance(), 'readonly-text')[1].props
      .value,
    '999',
    '接口查不到的记录留着裸值，别把整行显示成空',
  );
});

test('edit mode leaves entity fields on the normal control', async () => {
  registerEntity({
    fetch: async () => ({ items: [], total: 0 }),
    key: 'supplier',
    labelKey: 'name',
    valueKey: 'id',
  });
  const { getRootInstance } = mountForm({
    schema: relatedSchema,
    mode: 'edit',
    modelValue: { region: 'us', supplierId: 7 },
  });
  await settle();

  assert.equal(findAllComponents(getRootInstance(), 'readonly-text').length, 0);
});

const arraySchema = [
  {
    type: 'group',
    label: '明细',
    anchor: true,
    children: [
      {
        prop: 'items',
        label: '明细行',
        type: 'array',
        required: true,
        columns: [
          { prop: 'sku', label: 'SKU', required: true, type: 'text' },
          { aggregate: 'sum', prop: 'qty', label: '数量', type: 'number' },
        ],
      },
    ],
  },
];

test('view mode renders detail table cells without form machinery', async () => {
  const { getRootInstance } = mountForm({
    schema: arraySchema,
    mode: 'view',
    modelValue: {
      items: [
        { qty: 3, sku: 'SP17-2101' },
        { qty: 5, sku: 'SP17-2102' },
      ],
    },
  });
  await settleAsync();
  const form = getRootInstance();

  assert.equal(
    findAllComponents(form, 'ElFormItem').length,
    0,
    '只读单元格里不该留 ElFormItem，星号与校验在详情里没有意义',
  );
  assert.equal(findComponent(form, 'ElInput'), null);
  assert.equal(
    byClass(form.__root ?? getRootInstance().subTree, 'is-required').length,
    0,
    '必填列在只读表头不铺星号',
  );

  await settleAsync(
    () => findAllComponents(form, 'ElTableColumn').length === 3,
  );
  const columns = findAllComponents(form, 'ElTableColumn');
  assert.deepEqual(
    columns.map((column) => given(column, 'align')),
    ['center', 'left', 'right'],
    '序号居中、文本左对齐、数值右对齐才能比大小',
  );
  assert.deepEqual(
    findAllComponents(form, 'readonly-text').map((item) => item.props.value),
    ['SP17-2101', 3],
    '单元格按首行渲染出文本值',
  );
});
