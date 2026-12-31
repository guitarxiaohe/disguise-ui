import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { resolve } from 'node:path';
import ts from 'typescript';
import { computed, reactive, ref } from 'vue';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('crud-page-fields');
after(() => server.close());
const { resolveFormField, resolveSearchField, resolveViewField } =
  await server.ssrLoadModule('/src/components/crud-page/field-schema.ts');
const field = { prop: 'category_id', label: '分类', type: 'cascader' };

test('search.props reaches the control for object and function configurations', () => {
  const options = [{ id: 1, name: '分类' }];
  const props = {
    options,
    clearable: true,
    props: { label: 'name', value: 'id' },
  };
  assert.deepEqual(
    resolveSearchField({ ...field, search: { props } }).props,
    props,
  );
  const resolver = () => props;
  assert.equal(
    resolveSearchField({ ...field, search: { props: resolver } }).props,
    resolver,
  );
});

test('both form and search defer callbacks and preserve context, updates and reactivity', () => {
  for (const resolveField of [resolveFormField, resolveSearchField]) {
    const options = ref([]);
    const values = reactive({ category_id: null, clearable: true });
    const ctx = {
      mode: 'edit',
      values,
      updateValue: (value) => {
        values.category_id = value;
      },
    };
    const seen = [];
    const baseProps = (context) => {
      assert.equal(context, ctx);
      seen.push('base');
      return { options: options.value, clearable: false };
    };
    const localProps = (context) => {
      assert.equal(context, ctx);
      seen.push('local');
      return {
        clearable: context.values.clearable,
        onChange: () => context.updateValue(context.mode),
      };
    };
    const schema = resolveField({
      ...field,
      props: baseProps,
      form: { props: localProps },
      search: { props: localProps },
    });
    assert.deepEqual(seen, []);
    const resolved = computed(() => schema.props(ctx));
    assert.equal(resolved.value.clearable, true);
    assert.deepEqual(seen, ['base', 'local']);
    options.value = [{ id: 1, name: '分类' }];
    values.clearable = false;
    assert.equal(resolved.value.options, options.value);
    assert.equal(resolved.value.clearable, false);
    resolved.value.onChange();
    assert.equal(values.category_id, 'edit');
  }
});

test('local props override common props without leaking between form and search', () => {
  const configured = {
    ...field,
    props: { clearable: false, filterable: true },
    form: { label: '表单分类', props: { clearable: true } },
    search: {
      label: '搜索分类',
      clearable: true,
      fitInputWidth: true,
      props: { clearable: false },
    },
  };
  const form = resolveFormField(configured);
  const search = resolveSearchField(configured);
  assert.equal(form.label, '表单分类');
  assert.deepEqual(form.props, { clearable: true, filterable: true });
  assert.equal(search.label, '搜索分类');
  assert.deepEqual(search.props, {
    clearable: false,
    filterable: true,
    fitInputWidth: true,
  });
  assert.deepEqual(configured.props, { clearable: false, filterable: true });
});

test('boolean switches, default values and search validation defaults stay compatible', () => {
  assert.equal(resolveFormField({ ...field, form: false }), null);
  assert.equal(resolveSearchField({ ...field, search: false }), null);
  assert.equal(resolveSearchField(field), null);
  const configured = {
    ...field,
    hidden: true,
    readonly: true,
    required: true,
    rules: [{ required: true }],
    props: { clearable: true },
    form: { defaultValue: [1] },
    search: { defaultValue: '' },
  };
  assert.deepEqual(resolveFormField(configured).defaultValue, [1]);
  const search = resolveSearchField(configured);
  assert.equal(search.defaultValue, '');
  assert.equal(search.hidden, false);
  assert.equal(search.readonly, false);
  assert.equal(search.required, false);
  assert.deepEqual(search.rules, []);
  assert.deepEqual(
    resolveSearchField({ ...field, search: true }).props,
    undefined,
  );
});

test('detail view keeps editable fields and adds read-only columns', () => {
  const editable = { prop: 'name', label: '名称', type: 'text', table: true };
  assert.deepEqual(resolveViewField(editable), {
    prop: 'name',
    label: '名称',
    type: 'text',
  });
  // 表单里隐藏的只读列（单号、创建人、时间）在详情里要看得见
  const audit = {
    prop: 'createTime',
    label: '创建时间',
    type: 'datetime',
    form: false,
    table: { valueType: 'datetime' },
  };
  assert.deepEqual(resolveViewField(audit), {
    prop: 'createTime',
    label: '创建时间',
    type: 'datetime',
  });
  // 列表和表单都不出现的字段属于内部数据
  assert.equal(
    resolveViewField({
      prop: 'attachmentKeys',
      type: 'file',
      form: false,
      table: false,
    }),
    null,
  );
  assert.equal(resolveViewField({ ...editable, view: false }), null);
  assert.equal('view' in resolveFormField({ ...editable, view: true }), false);
});

test('a slot column only enters the drawer with a readable view type', () => {
  const slot = { prop: 'actions', label: '操作', type: 'slot', table: true };
  assert.equal(resolveViewField(slot), null);
  const patched = resolveViewField({
    ...slot,
    view: { label: '备注', prop: 'remark', type: 'textarea' },
  });
  assert.equal(patched.type, 'textarea');
  assert.equal(patched.label, '备注');
  // 覆盖对象不改 prop 时仍然拒绝渲染插槽
  assert.equal(resolveViewField({ ...slot, view: { label: '操作' } }), null);
});

test('view overrides merge props the same way form overrides do', () => {
  const configured = {
    prop: 'items',
    label: '明细行',
    type: 'array',
    columns: [],
    props: { maxRows: 1, showSummary: true },
    view: { props: { maxRows: 3, showSummary: false } },
  };
  const resolved = resolveViewField(configured);
  assert.deepEqual(resolved.props, { maxRows: 3, showSummary: false });
  assert.deepEqual(configured.props, { maxRows: 1, showSummary: true });
  const lazy = resolveViewField({
    ...configured,
    props: (ctx) => ({ rows: ctx.values.items }),
    view: { props: () => ({ maxRows: 3 }) },
  });
  assert.equal(typeof lazy.props, 'function');
  assert.deepEqual(lazy.props({ values: { items: [] } }), {
    maxRows: 3,
    rows: [],
  });
});

test('group overrides keep children and field metadata in the correct place', () => {
  const children = [{ prop: 'name', label: '名称', type: 'text' }];
  const group = {
    type: 'group',
    label: '分组',
    children: [],
    hidden: true,
    form: { label: '表单分组', children },
    search: { label: '搜索分组', children, description: '说明', anchor: true },
  };
  assert.equal(resolveFormField(group).children, children);
  const search = resolveSearchField(group);
  assert.deepEqual(
    search.children,
    children.map((child) => ({ ...child })),
    '查询分组保留子项内容',
  );
  const nested = resolveSearchField({
    ...group,
    search: {
      children: [
        {
          ...children[0],
          hideOnCreate: true,
          translateConfig: { enabled: true },
        },
      ],
    },
  });
  assert.deepEqual(
    nested.children,
    [{ prop: 'name', label: '名称', type: 'text' }],
    '子项同样剥掉表单语义',
  );
  assert.equal(search.hidden, false);
  assert.equal(search.description, '说明');
  assert.equal(search.anchor, true);
  assert.equal('form' in search, false);
});

test('CrudPageField contextually types all props callbacks, including cascader props', () => {
  const filename = resolve('tests/crud-page-fields.typecheck.ts');
  const source = `
    import type { CrudPageField } from '../src/components/crud-page/index.type';
    import type { FieldPropsContext } from '../src/components/schema-form/schema-form.type';
    type IsAny<T> = 0 extends (1 & T) ? true : false;
    const fields: CrudPageField[] = [{
      prop: 'category_id', label: '分类', type: 'cascader',
      props: (ctx) => {
        const typed: IsAny<typeof ctx> = false;
        const context: FieldPropsContext = ctx;
        return { options: [] };
      },
      form: { props: ({ mode, values, updateValue }) => {
        const typed: IsAny<typeof updateValue> = false;
        const currentMode: 'create' | 'edit' | 'view' = mode;
        return { options: [], onChange: () => updateValue(values.category_id) };
      } },
      search: { props: ({ mode, values, updateValue }) => {
        const typed: IsAny<typeof values> = false;
        const currentMode: 'create' | 'edit' | 'view' = mode;
        return { options: [], onChange: () => updateValue(values.category_id) };
      } },
    }];
    // @ts-expect-error Cascader options must be an array, including inside form.props.
    const invalid: CrudPageField = {
      prop: 'category_id', label: '分类', type: 'cascader',
      form: { props: { options: () => [] } },
    };
  `;
  const config = ts.readConfigFile('tsconfig.json', ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(
    config.config,
    ts.sys,
    process.cwd(),
  );
  const host = ts.createCompilerHost(options);
  const getSourceFile = host.getSourceFile.bind(host);
  host.getSourceFile = (path, ...args) =>
    path === filename
      ? ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true)
      : getSourceFile(path, ...args);
  const program = ts.createProgram(
    [filename, resolve('src/env.d.ts')],
    options,
    host,
  );
  const diagnostics = ts.getPreEmitDiagnostics(program);
  assert.equal(
    diagnostics.length,
    0,
    ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCurrentDirectory: () => process.cwd(),
      getCanonicalFileName: (path) => path,
      getNewLine: () => '\n',
    }),
  );
});

test('search fields drop translateConfig so the query stays a single keyword', () => {
  const translated = {
    prop: 'name',
    label: '名称',
    type: 'text',
    translateConfig: { layout: 'tabs' },
    search: true,
    form: true,
  };
  assert.equal(resolveSearchField(translated).translateConfig, undefined);
  assert.deepEqual(
    resolveFormField(translated).translateConfig,
    translated.translateConfig,
  );
  assert.equal(
    resolveSearchField({ ...translated, search: { type: 'text' } })
      .translateConfig,
    undefined,
  );
});
