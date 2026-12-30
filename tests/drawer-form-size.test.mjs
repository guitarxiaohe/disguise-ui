import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('drawer-form-size');
after(() => server.close());

const { resolveDrawerSize } = await server.ssrLoadModule(
  '/src/components/drawer-form-page/size.util.ts',
);

test('a form with a detail table gets a wide drawer', () => {
  const fields = [
    { label: '采购单号', prop: 'code', type: 'text' },
    { label: '明细行', prop: 'items', type: 'array' },
  ];
  assert.equal(resolveDrawerSize({ fields }), '80%');
  // 查看态用的是同一份 schema，宽度也一样
  assert.equal(resolveDrawerSize({ fields, fullscreen: false }), '80%');
});

test('a table nested in a group still widens the drawer', () => {
  assert.equal(
    resolveDrawerSize({
      fields: [
        {
          children: [{ prop: 'items', type: 'array' }],
          label: '明细',
          type: 'group',
        },
      ],
    }),
    '80%',
  );
});

test('plain forms keep the narrow default and explicit size wins', () => {
  assert.equal(resolveDrawerSize({ fields: [{ type: 'text' }] }), '560px');
  assert.equal(resolveDrawerSize({}), '560px');
  assert.equal(
    resolveDrawerSize({ fields: [{ type: 'array' }], size: '1000px' }),
    '1000px',
  );
  // 全屏按钮优先于任何宽度
  assert.equal(
    resolveDrawerSize({ fields: [{ type: 'array' }], fullscreen: true }),
    '100%',
  );
});
