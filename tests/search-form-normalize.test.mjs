import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('search-form-normalize');
after(() => server.close());
const { normalizeSearchQuery } = await server.ssrLoadModule(
  '/src/components/search-form/normalize.ts',
);

test('a date range splits into Start and End in the order the picker gives them', () => {
  assert.deepEqual(
    normalizeSearchQuery({ createTime: ['2026-01-01', '2026-01-31'] }),
    { createTimeStart: '2026-01-01', createTimeEnd: '2026-01-31' },
    '早的一端必须落在 Start，否则后端拿到的区间是倒的',
  );
});

test('Date objects and datetime strings keep their order', () => {
  const normalized = normalizeSearchQuery({
    onlineAt: [
      new Date('2026-03-05T08:00:00'),
      new Date('2026-03-06T08:00:00'),
    ],
  });
  const keys = Object.keys(normalized);
  assert.deepEqual(keys, ['onlineAtStart', 'onlineAtEnd']);
  assert.ok(
    normalized.onlineAtStart.getTime() < normalized.onlineAtEnd.getTime(),
    'Start 必须早于 End',
  );
});

test('a half filled range only emits the edge that has a value', () => {
  assert.deepEqual(normalizeSearchQuery({ at: ['2026-01-01', ''] }), {
    atStart: '2026-01-01',
  });
  assert.deepEqual(normalizeSearchQuery({ at: [null, '2026-01-31'] }), {
    atEnd: '2026-01-31',
  });
});

test('multi selected ids stay an array instead of being split', () => {
  assert.deepEqual(normalizeSearchQuery({ deptIds: [12, 34] }), {
    deptIds: [12, 34],
  });
  assert.deepEqual(normalizeSearchQuery({ tags: [' a ', '', 'b'] }), {
    tags: ['a', 'b'],
  });
});

test('blank values drop out and strings lose their surrounding space', () => {
  assert.deepEqual(
    normalizeSearchQuery({
      keyword: '  router  ',
      status: '',
      deptId: null,
      page: undefined,
      count: 0,
    }),
    { keyword: 'router', count: 0 },
    '空条件不该进 payload，但 0 是有效值',
  );
});

test('a fully empty range contributes nothing', () => {
  assert.deepEqual(normalizeSearchQuery({ at: ['', null] }), {});
  assert.deepEqual(normalizeSearchQuery(null), {});
});
