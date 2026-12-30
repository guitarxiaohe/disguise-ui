import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('schema-form-local-options');
after(() => server.close());
const { queryLocalOptions } = await server.ssrLoadModule(
  '/src/components/schema-form/schema-form.util.ts',
);

/** 模拟一份超过首页容量的候选项，首页只有前 3 条。 */
const rows = [1, 2, 3, 4, 5].map((value) => ({
  label: `选项${value}`,
  value,
}));

test('selected values resolve outside the first page', () => {
  const result = queryLocalOptions(rows, {
    page: 1,
    per_page: 3,
    selectedValues: [5],
  });
  assert.deepEqual(result.items, [{ label: '选项5', value: 5 }]);
  assert.equal(result.total, 1);
});

test('selected values compare by text so numeric ids match string values', () => {
  const result = queryLocalOptions(rows, {
    page: 1,
    per_page: 1,
    selectedValues: ['2', '4'],
  });
  assert.deepEqual(
    result.items.map((item) => item.value),
    [2, 4],
  );
});

test('a keyword search still filters and pages the local options', () => {
  const result = queryLocalOptions(rows, {
    keyword: '选项',
    page: 2,
    per_page: 2,
  });
  assert.deepEqual(
    result.items.map((item) => item.value),
    [3, 4],
  );
  assert.equal(result.total, 5);
});

test('an empty selected list falls back to paging instead of returning nothing', () => {
  const result = queryLocalOptions(rows, {
    page: 1,
    per_page: 2,
    selectedValues: [],
  });
  assert.deepEqual(
    result.items.map((item) => item.value),
    [1, 2],
  );
  assert.equal(result.total, 5);
});

test('numeric keyword matching keeps values searchable', () => {
  const result = queryLocalOptions(rows, {
    keyword: '4',
    page: 1,
    per_page: 20,
  });
  assert.deepEqual(
    result.items.map((item) => item.value),
    [4],
  );
});
