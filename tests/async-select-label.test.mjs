import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true } });
after(() => server.close());
const { resolveSelectedLabel } = await server.ssrLoadModule(
  '/src/components/async-select/async-select.utils.ts',
);

test('selected label keeps the structured option text', () => {
  assert.equal(resolveSelectedLabel({ label: '攀爬车' }), '攀爬车');
});

test('selected label falls back to the raw value outside the options', () => {
  assert.equal(resolveSelectedLabel('适配车型'), '适配车型');
  assert.equal(resolveSelectedLabel(12), '12');
});

test('selected label renders empty for missing values', () => {
  for (const label of [undefined, null, { subtitle: 'x' }]) {
    assert.equal(resolveSelectedLabel(label), '');
  }
});
