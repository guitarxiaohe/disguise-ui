import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('table-entity-action-width');
after(() => server.close());

const { resolveActionColumnWidthForV2 } = await server.ssrLoadModule(
  '/src/components/table-entity/utils/action-width.ts',
);

const zh = [
  { label: '编辑', name: 'edit' },
  { label: '删除', name: 'delete' },
];
const en = [
  { label: 'Edit', name: 'edit' },
  { label: 'Delete', name: 'delete' },
];

/** 多个操作折叠成 `...`，列宽只要容得下表头；中文表头本来就落在 50 的下限里 */
test('chinese actions keep the historical 50px column', () => {
  const width = resolveActionColumnWidthForV2({
    headerTitle: '操作',
    rows: [zh],
  });
  assert.equal(width, 50);
});

/** 表头 14px 粗体，实测 Actions 渲染 51px，加左右 8px 内边距就超出 50 */
test('an english header title widens the column instead of being clipped', () => {
  const width = resolveActionColumnWidthForV2({
    headerTitle: 'Actions',
    rows: [en],
  });
  assert.equal(width, 77);
});

/**
 * 权限过滤到只剩一个操作时按钮文案直接摊开，实测 Delete 需要 58px（37.4 文案
 * + 4 按钮内边距 + 16 单元格内边距），写死 50px 会裁掉右半边。
 */
test('a single visible action sizes the column to its own label', () => {
  const width = resolveActionColumnWidthForV2({
    headerTitle: '操作',
    rows: [[{ label: 'Delete', name: 'delete' }]],
  });
  assert.equal(width, 65);
});

test('the widest row wins so every row renders without clipping', () => {
  const width = resolveActionColumnWidthForV2({
    headerTitle: '操作',
    rows: [en, [{ label: '打印凭证', name: 'print' }]],
  });
  assert.equal(width, 73);
});

test('a custom component action falls back to the minimum width', () => {
  const width = resolveActionColumnWidthForV2({
    headerTitle: '操作',
    rows: [[{ component: {} }]],
  });
  assert.equal(width, 50);
});

test('an explicit actionColumnWidth still wins over the estimate', () => {
  const width = resolveActionColumnWidthForV2({
    headerTitle: 'Actions',
    override: 96,
    rows: [en],
  });
  assert.equal(width, 96);
});

test('a slotted action column keeps the historical width', () => {
  const width = resolveActionColumnWidthForV2({
    headerTitle: 'Actions',
    rows: [en],
    slotControlled: true,
  });
  assert.equal(width, 50);
});
