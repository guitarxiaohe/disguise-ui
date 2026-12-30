import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('crud-page-export');
after(() => server.close());
const { buildExportPayload, resolveSelectedIds } = await server.ssrLoadModule(
  '/src/components/crud-page/export.utils.ts',
);

test('selected rows collapse into a comma separated ids string', () => {
  const rows = [{ ledgerId: 3 }, { ledgerId: 1 }, { ledgerId: 2 }];
  assert.equal(resolveSelectedIds(rows, 'ledgerId'), '3,1,2');
});

test('the key follows the page row key instead of a fixed id field', () => {
  assert.equal(resolveSelectedIds([{ userId: 'u-1' }], 'userId'), 'u-1');
});

test('rows without a usable primary key are skipped', () => {
  const rows = [{ id: 1 }, { id: null }, {}, { id: '' }, { id: 0 }, { id: 2 }];
  assert.equal(resolveSelectedIds(rows, 'id'), '1,0,2');
});

test('no selectable key means no ids so the backend exports everything', () => {
  assert.equal(resolveSelectedIds([], 'id'), '');
  assert.equal(resolveSelectedIds([{ code: 'A' }, { id: null }], 'id'), '');
});

const query = { status: 'on', keyword: 'a b' };
const rows = [{ id: 7 }, { id: 8 }];

test('the payload stays the query until selected ids are opted in', () => {
  assert.deepEqual(buildExportPayload({ query, rows, rowKey: 'id' }), query);
  assert.deepEqual(
    buildExportPayload({
      config: { name: 'x', includeSelectedIds: true },
      query,
      rows,
      rowKey: 'id',
    }),
    { ...query, ids: '7,8' },
  );
});

test('the id column follows idKey before the page row key', () => {
  const config = {
    name: 'x',
    idKey: 'ledgerId',
    includeSelectedIds: true,
    onExport: () => ({ ledgerId: 'ignored' }),
  };
  assert.deepEqual(
    buildExportPayload({
      config,
      query,
      rows: [{ ledgerId: 'L-1' }, { ledgerId: 'L-2' }],
      rowKey: 'id',
    }),
    { ledgerId: 'ignored', ids: 'L-1,L-2' },
  );
});

test('a payload that already carries ids keeps the page in charge', () => {
  assert.deepEqual(
    buildExportPayload({
      config: {
        name: 'x',
        includeSelectedIds: true,
        onExport: () => ({ ids: 'page-owned' }),
      },
      query,
      rows,
      rowKey: 'id',
    }),
    { ids: 'page-owned' },
  );
});

test('both query spellings reach onExport with the same normalized values', () => {
  const seen = [];
  buildExportPayload({
    config: {
      name: 'x',
      onExport: (arg) => {
        seen.push(arg);
        return {};
      },
    },
    query,
    rows,
    rowKey: 'id',
  });
  assert.deepEqual(
    seen,
    [{ queryParmas: query, queryParams: query, rows }],
    '历史拼写仍要一并传入',
  );
});

test('an onExport result that is not a writable object still exports', () => {
  const withResult = (returned) =>
    buildExportPayload({
      config: { name: 'x', includeSelectedIds: true, onExport: () => returned },
      query,
      rows,
      rowKey: 'id',
    });
  // 页面只借 onExport 做副作用时会返回空值，退回当前查询条件而不是抛错
  assert.deepEqual(withResult(undefined), { ...query, ids: '7,8' });
  assert.deepEqual(withResult(null), { ...query, ids: '7,8' });
  // 数组载荷由页面完全自定义，塞不进 ids 也不该被改写
  assert.deepEqual(withResult([{ id: 1 }]), [{ id: 1 }]);
});

test('the page object returned by onExport is not mutated', () => {
  const returned = { status: 'on' };
  const payload = buildExportPayload({
    config: { name: 'x', includeSelectedIds: true, onExport: () => returned },
    query,
    rows,
    rowKey: 'id',
  });
  assert.deepEqual(returned, { status: 'on' }, '请求体是副本');
  assert.deepEqual(payload, { status: 'on', ids: '7,8' });
});
