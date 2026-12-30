import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('entity-registry');
after(() => server.close());
const {
  paginateLocally,
  registerEntity,
  getEntity,
  unregisterEntity,
  clearEntities,
} = await server.ssrLoadModule('/src/entities/registry.ts');

const rows = [
  { id: 1, name: 'Alpha', region: 'north', tags: ['hot', 'new'] },
  { id: 2, name: 'beta', region: 'South', tags: 'hot,cold' },
  { id: 3, name: 'Gamma', region: null, tags: [] },
  { id: 4, name: 'Delta', region: 'north', tags: undefined },
];

const page = (params, keyword) =>
  paginateLocally(rows, { page: 1, per_page: 10, keyword, params }, [
    'name',
  ]).items.map((row) => row.id);

afterEach(() => clearEntities());

test('keyword search and pagination stay untouched when params is absent', () => {
  assert.deepEqual(paginateLocally(rows, { page: 1, per_page: 2 }, ['name']), {
    items: rows.slice(0, 2),
    total: 4,
  });
  assert.deepEqual(paginateLocally(rows, { page: 2, per_page: 2 }, ['name']), {
    items: rows.slice(2, 4),
    total: 4,
  });
  assert.deepEqual(
    paginateLocally(rows, { page: 1, per_page: 10, keyword: ' AL ' }, ['name']),
    { items: [rows[0]], total: 1 },
  );
  // 空 params 与不传 params 结果一致
  assert.deepEqual(page({}), page(undefined));
  assert.deepEqual(page({ region: undefined, name: '' }), page({}));
});

test('params narrows by case-insensitive equality on scalar fields', () => {
  assert.deepEqual(page({ region: 'north' }), [1, 4]);
  assert.deepEqual(page({ region: ' NORTH ' }), [1, 4]);
  assert.deepEqual(page({ region: 'south' }), [2]);
  assert.deepEqual(page({ id: '2' }), [2]);
  assert.deepEqual(page({ id: 2 }), [2]);
  // 空目标值不收窄，null / undefined 行值也保留
  assert.deepEqual(page({ region: '' }), [1, 2, 3, 4]);
  assert.deepEqual(page({ region: ' nowhere ' }), []);
});

test('array and comma-separated values match by containment', () => {
  assert.deepEqual(page({ tags: 'hot' }), [1, 2]);
  assert.deepEqual(page({ tags: 'NEW' }), [1]);
  assert.deepEqual(page({ tags: ['hot', 'cold'] }), [1, 2]);
  // 多选目标值命中其一即可，行值是集合时按包含比较
  assert.deepEqual(page({ region: ['north', 'south'] }), [1, 2, 4]);
  assert.deepEqual(page({ region: 'north,south' }), [1, 2, 4]);
  assert.deepEqual(page({ tags: [] }), [1, 2, 3, 4]);
});

test('multiple params keys combine with AND and keep total consistent', () => {
  const result = paginateLocally(
    rows,
    { page: 1, per_page: 2, keyword: 'a', params: { region: 'north' } },
    ['name'],
  );
  assert.deepEqual(
    result.items.map((row) => row.id),
    [1, 4],
  );
  assert.equal(result.total, 2);
  const empty = paginateLocally(
    rows,
    { page: 2, per_page: 2, params: { region: 'north' } },
    ['name'],
  );
  assert.deepEqual(empty.items, []);
  assert.equal(empty.total, 2);
});

test('unregister and clear remove entities from the module-level map', () => {
  registerEntity({
    key: 'demo',
    labelKey: 'name',
    valueKey: 'id',
    fetch: async () => ({ items: [], total: 0 }),
  });
  assert.equal(getEntity('demo')?.labelKey, 'name');
  assert.equal(unregisterEntity('demo'), true);
  assert.equal(getEntity('demo'), undefined);
  assert.equal(unregisterEntity('demo'), false);

  registerEntity({
    key: 'demo',
    labelKey: 'name',
    valueKey: 'id',
    fetch: async () => ({ items: [], total: 0 }),
  });
  clearEntities();
  assert.equal(getEntity('demo'), undefined);
});
