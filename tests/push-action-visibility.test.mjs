import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('push-action-visibility');
after(() => server.close());
const { filterPushActions } = await server.ssrLoadModule(
  '/src/components/table-entity/utils/push-actions.ts',
);
const keep = { name: 'keep', label: '保留' };
/** 只有自建条目可以改资料，关联公共图鉴的行由调用方按 visibility 判断。 */
const edit = {
  name: 'edit',
  label: '编辑',
  show: (row) => row.visibility === 'private',
};

test('push actions without a row switch stay in every row', () => {
  assert.deepEqual(
    filterPushActions([keep], { visibility: 'public' }).map(
      (item) => item.name,
    ),
    ['keep'],
  );
});

test('unconfigured push actions produce no entries at all', () => {
  assert.deepEqual(filterPushActions(undefined, {}), []);
});

test('hidden push actions are dropped instead of rendering an empty menu item', () => {
  const publicRow = filterPushActions([keep, edit], { visibility: 'public' });
  const privateRow = filterPushActions([keep, edit], { visibility: 'private' });
  assert.deepEqual(
    publicRow.map((item) => item.name),
    ['keep'],
  );
  assert.deepEqual(
    privateRow.map((item) => item.name),
    ['keep', 'edit'],
  );
});
