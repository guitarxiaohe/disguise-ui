import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('editable-sub-table');
after(() => server.close());

const util = await server.ssrLoadModule(
  '/src/components/editable-sub-table/column.util.ts',
);
const schemaUtil = await server.ssrLoadModule(
  '/src/components/schema-form/schema-form.util.ts',
);
const i18n = await server.ssrLoadModule('/src/runtime/i18n.ts');

const { t } = i18n;
const context = { mode: 'create', values: {} };

/** 一条物料明细的最小列定义，覆盖必填、字典、实体与合计 */
const columns = [
  {
    entityKey: 'material',
    label: '物料',
    prop: 'materialId',
    required: true,
    type: 'async-select',
  },
  { dictCode: 'erp_unit', label: '单位', prop: 'unit', type: 'select' },
  {
    defaultValue: 1,
    label: '数量',
    prop: 'qty',
    required: true,
    type: 'number',
  },
  { label: '单价', prop: 'price', type: 'number' },
  {
    aggregate: 'sum',
    compute: (row) => Number(row.qty || 0) * Number(row.price || 0),
    label: '金额',
    precision: 2,
    prop: 'amount',
    type: 'computed',
  },
];

test('cell fields carry the row path so the outer ElForm can validate them', () => {
  const field = util.toCellField(columns[0], {
    index: 2,
    parentProp: 'items',
    row: {},
    rows: [],
  });
  assert.equal(field.prop, 'items[2].materialId');
  assert.equal(field.type, 'async-select');
  assert.equal(field.optionSource, 'api');
  assert.equal(field.apiOptions.entityKey, 'material');
  assert.equal(field.required, true);
});

test('dict columns read the injected dictionary instead of a hardcoded list', () => {
  const field = util.toCellField(columns[1], {
    index: 0,
    parentProp: 'items',
    row: {},
    rows: [],
  });
  assert.equal(field.optionSource, 'dict');
  assert.equal(field.dictCode, 'erp_unit');
  assert.equal(field.apiOptions, undefined);
});

test('a row without an outer prop renders but is never marked required', () => {
  const field = util.toCellField(columns[2], {
    index: 0,
    parentProp: '',
    row: {},
    rows: [],
  });
  assert.equal(field.prop, '');
  assert.equal(field.required, false);
  assert.equal(field.rules, undefined);
});

test('row-level conditions decide required per row', () => {
  const column = {
    label: '工序',
    prop: 'processId',
    required: (row) => row.needOutsource === '1',
  };
  const off = util.toCellField(column, {
    index: 0,
    parentProp: 'items',
    row: { needOutsource: '0' },
    rows: [],
  });
  const on = util.toCellField(column, {
    index: 0,
    parentProp: 'items',
    row: { needOutsource: '1' },
    rows: [],
  });
  assert.equal(off.required, false);
  assert.equal(on.required, true);
});

test('new rows start from defaultRow then column defaults', () => {
  const row = util.createSubTableRow(columns, 0, { docId: 8, qty: 9 });
  assert.equal(row.docId, 8);
  // 列自身的 defaultValue 覆盖 defaultRow 的同名字段
  assert.equal(row.qty, 1);
  assert.equal(row.unit, undefined);
});

test('an array field seeds blank rows so the form opens with room to type', () => {
  const field = {
    columns,
    defaultRow: { docId: 8 },
    minRows: 2,
    prop: 'items',
    type: 'array',
  };
  assert.ok(schemaUtil.needsSeedValue(field));
  const rows = schemaUtil.seedFieldValue(field);
  assert.equal(rows.length, 2);
  // 初值与表格里"新增一行"同源，列默认值不会被入口差异抹掉
  assert.deepEqual(rows[0], { docId: 8, qty: 1 });
  assert.ok(!schemaUtil.needsSeedValue({ prop: 'name', type: 'text' }));
  // 没有行数下限的明细行仍然从空表开始
  assert.ok(
    !schemaUtil.needsSeedValue({ columns, prop: 'items', type: 'array' }),
  );
});

test('aggregate sums numeric cells and skips blanks', () => {
  const rows = [
    { qty: 2, price: 3 },
    { qty: 4, price: 1.5 },
    { qty: '', price: 9 },
  ];
  assert.equal(util.aggregateCell(columns[4], rows), '');
  assert.equal(
    util.aggregateCell(
      { ...columns[4], aggregate: 'sum', compute: undefined },
      rows,
    ),
    '',
  );
  const qty = { aggregate: 'sum', label: '数量', precision: 0, prop: 'qty' };
  assert.equal(util.aggregateCell(qty, rows), '6');
  const avg = { ...qty, aggregate: 'avg', precision: 2 };
  assert.equal(util.aggregateCell(avg, rows), '3.00');
  const count = { aggregate: 'count', label: '行数', prop: 'qty' };
  assert.equal(util.aggregateCell(count, rows), '3');
});

test('header asterisk follows any row that needs the cell', () => {
  const column = {
    label: '工序',
    prop: 'processId',
    required: (row) => row.needOutsource === '1',
  };
  assert.equal(util.isColumnRequired(column, [{ needOutsource: '0' }]), false);
  assert.equal(
    util.isColumnRequired(column, [
      { needOutsource: '0' },
      { needOutsource: '1' },
    ]),
    true,
  );
  assert.equal(util.isColumnRequired(columns[0], []), true);
});

test('declared widths flex so the table fills its container', () => {
  assert.deepEqual(util.resolveColumnMinWidth({ label: 'a', type: 'index' }), {
    width: 56,
  });
  assert.equal(
    util.resolveColumnMinWidth({ label: 'a', type: 'number' }).minWidth,
    120,
  );
  // 数据列把 width 当下限，剩余空间交给 ElTable 均分，否则右侧空出一条填充列
  assert.deepEqual(
    util.resolveColumnMinWidth({ label: 'a', prop: 'x', width: 200 }),
    { minWidth: 200 },
  );
  // 冻结列必须定宽，横向滚动时贴边才不会漂
  assert.deepEqual(
    util.resolveColumnMinWidth({
      fixed: 'right',
      label: 'a',
      prop: 'x',
      width: 128,
    }),
    { width: 128 },
  );
});

test('the action column is as wide as its buttons need in every language', () => {
  assert.equal(util.resolveActionColumnWidth([]), 0);
  // 只有删除该行：4 个汉字 53 + is-link 内边距 4 + small 单元格内边距 16
  assert.equal(util.resolveActionColumnWidth(['删除该行']), 73);
  assert.equal(util.resolveActionColumnWidth(['复制该行', '删除该行']), 142);
  // default 尺寸的单元格内边距更宽
  assert.equal(util.resolveActionColumnWidth(['删除该行'], 'default'), 81);
  // 英文文案长得多，写死 128px 必然裁字
  assert.ok(
    util.resolveActionColumnWidth(['Copy this row', 'Delete this row']) > 200,
  );
  // 再短也留够一个按钮的位置
  assert.equal(util.resolveActionColumnWidth(['删']), 72);
});

test('an entity column can fill the rest of the row from the picked record', () => {
  const column = {
    entityKey: 'material',
    fill: { brand: 'brand', spec: 'spec', unit: 'unit' },
    label: '物料',
    prop: 'materialId',
    type: 'async-select',
  };
  // 记录里取不到的 unit 不写，避免把已填的单位抹掉
  assert.deepEqual(util.buildFillPatch(column, [{ brand: 'AB', spec: 'M8' }]), {
    brand: 'AB',
    spec: 'M8',
  });
  // 未配置 fill 的列与空选择都不产出补丁
  assert.equal(util.buildFillPatch(columns[0], [{ spec: 'M8' }]), undefined);
  assert.equal(util.buildFillPatch(column, undefined), undefined);
});

test('an empty detail array fails an array field marked required', () => {
  const rules = schemaUtil.resolveRules(
    { columns, label: '明细行', prop: 'items', required: true, type: 'array' },
    context,
  );
  assert.equal(rules[0].required, true);
  assert.equal(rules[0].type, 'array');
  assert.equal(
    rules[0].message,
    t('schemaForm.requiredRows', { field: '明细行' }),
  );
});

test('minRows is checked apart from required so an optional list can stay empty', () => {
  const field = {
    columns,
    label: '明细行',
    minRows: 2,
    prop: 'items',
    type: 'array',
  };
  const rules = schemaUtil.resolveRules(field, context);
  assert.equal(rules.length, 1);
  const failure = [];
  rules[0].validator({}, [{ qty: 1 }], (error) => failure.push(error));
  assert.equal(
    failure[0]?.message,
    t('components.editableSubTable.minRows', { count: 2 }),
  );
  const passed = [];
  rules[0].validator({}, [{ qty: 1 }, { qty: 2 }], (error) =>
    passed.push(error),
  );
  assert.equal(passed[0], undefined);
});

test('other field types keep the plain required rule', () => {
  const rules = schemaUtil.resolveRules(
    { label: '数量', prop: 'qty', required: true, type: 'number' },
    context,
  );
  assert.equal(rules[0].required, true);
  assert.equal(rules[0].type, undefined);
  assert.equal(rules[0].message, t('validation.enterField', { field: '数量' }));
});
