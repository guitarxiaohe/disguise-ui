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

test('declared detail columns set the drawer width instead of a fixed 80%', () => {
  const field = {
    columns: [
      { prop: 'a', type: 'text', width: 200 },
      { prop: 'b', type: 'text', width: 160 },
    ],
    prop: 'items',
    type: 'array',
  };
  // 序号 56 + 列宽 360 + 操作列（只有删除该行）73 + 抽屉自身 88
  assert.equal(resolveDrawerSize({ fields: [field] }), 'min(100%, 577px)');
  // 复制按钮多出来一个，宽度跟着文案走
  assert.equal(
    resolveDrawerSize({ fields: [{ ...field, props: { copyable: true } }] }),
    'min(100%, 646px)',
  );
  // 关掉序号与操作列就收到列宽本身
  assert.equal(
    resolveDrawerSize({
      fields: [{ ...field, props: { removable: false, showIndex: false } }],
    }),
    'min(100%, 560px)',
  );
});

test('a wide detail table opens a wide drawer without overflowing the screen', () => {
  const columns = Array.from({ length: 16 }, (_unused, index) => ({
    prop: `c${index}`,
    type: 'text',
    width: 130,
  }));
  const size = resolveDrawerSize({
    fields: [{ columns, props: { copyable: true }, type: 'array' }],
  });
  // 16×130 + 序号 56 + 操作列 142 + 抽屉自身 88，超出屏幕由 min() 封顶
  assert.equal(size, 'min(100%, 2366px)');
});

test('the detail table nested in a group is measured too', () => {
  const field = {
    columns: [{ prop: 'a', type: 'text', width: 400 }],
    prop: 'items',
    type: 'array',
  };
  assert.equal(
    resolveDrawerSize({
      fields: [{ children: [field], label: '明细', type: 'group' }],
    }),
    resolveDrawerSize({ fields: [field] }),
  );
});

test('the drawer never gets narrower than the plain form default', () => {
  const size = resolveDrawerSize({
    fields: [
      { columns: [{ prop: 'a', type: 'switch', width: 60 }], type: 'array' },
    ],
  });
  assert.equal(size, 'min(100%, 560px)');
});

test('percentage columns and resolver props fall back to the wide drawer', () => {
  // 百分比换算不出像素，宽度交给宿主
  assert.equal(
    resolveDrawerSize({
      fields: [
        { columns: [{ prop: 'a', type: 'text', width: '40%' }], type: 'array' },
      ],
    }),
    '80%',
  );
  // props 写成读上下文的函数时取不到开关，按默认（有序号、只有删除）算
  const field = {
    columns: [
      { prop: 'a', type: 'text', width: 200 },
      { prop: 'b', type: 'text', width: 160 },
    ],
    prop: 'items',
    type: 'array',
  };
  assert.equal(
    resolveDrawerSize({ fields: [{ ...field, props: () => ({}) }] }),
    'min(100%, 577px)',
  );
});
