import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('action-row-click');
after(() => server.close());

const { forwardActionRowClick, pickActionRowControl } =
  await server.ssrLoadModule(
    '/src/components/table-entity/utils/action-row-click.ts',
  );

/**
 * 这里只验证「整行命中」的判定策略：选中哪个控件、什么时候不接管。
 * 选择器能不能真的捞到控件由文档站的浏览器验证覆盖。
 */
const control = (name, parent = null) => ({
  name,
  parent,
  clicked: 0,
  click() {
    this.clicked += 1;
  },
  contains(node) {
    return node === this || node?.parent === this;
  },
});

const row = (controls, first = controls[0] ?? null) => ({
  firstElementChild: first,
  querySelectorAll: () => controls,
});

test('a lone control takes the whole row', () => {
  const btn = control('button');
  assert.equal(pickActionRowControl([btn], null), btn);
});

test('several controls leave the row alone instead of guessing', () => {
  assert.equal(pickActionRowControl([control('a'), control('b')], null), null);
});

test('a control the selector cannot see still gets the row fallback', () => {
  const wrapper = control('wrapper');
  assert.equal(pickActionRowControl([], wrapper), wrapper);
});

test('clicking the empty part of the row triggers the control once', () => {
  const btn = control('button');
  const host = row([btn]);
  forwardActionRowClick({ currentTarget: host, target: host });
  assert.equal(btn.clicked, 1);
});

test('a click already handled by the control is not replayed', () => {
  const btn = control('button');
  const label = control('label', btn);
  forwardActionRowClick({ currentTarget: row([btn]), target: label });
  assert.equal(btn.clicked, 0);
});

test('an ambiguous row never forwards', () => {
  const buttons = [control('approve'), control('reject')];
  const host = row(buttons, control('span', null));
  forwardActionRowClick({ currentTarget: host, target: host });
  assert.deepEqual(
    buttons.map((button) => button.clicked),
    [0, 0],
  );
});

test('a detached event does not throw', () => {
  forwardActionRowClick({ currentTarget: null, target: null });
});
