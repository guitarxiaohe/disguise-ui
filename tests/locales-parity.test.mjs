import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { after, test } from 'node:test';
import path from 'node:path';
import { createTestServer } from './helpers/vite-server.mjs';

const LOCALE_ROOT = 'src/locales';
/** 文案文件在 i18n 命名空间里的挂载路径，与 runtime/i18n.ts 的 createLocaleMessages 保持一致。 */
const NAMESPACES = {
  common: 'common',
  components: 'components',
  schemaForm: 'schemaForm',
  translation: 'product-management.attribute.translation',
  validation: 'validation',
};
const LANGUAGES = ['zh-CN', 'en-US'];

function flatten(source, prefix) {
  const entries = {};
  for (const [key, value] of Object.entries(source)) {
    const fullKey = `${prefix}${key}`;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      Object.assign(entries, flatten(value, `${fullKey}.`));
    } else {
      entries[fullKey] = value;
    }
  }
  return entries;
}

function messages(language) {
  const flat = {};
  for (const [file, namespace] of Object.entries(NAMESPACES)) {
    const filePath = path.join(LOCALE_ROOT, language, `${file}.json`);
    Object.assign(
      flat,
      flatten(JSON.parse(readFileSync(filePath, 'utf8')), `${namespace}.`),
    );
  }
  return flat;
}

function sourceFiles(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...sourceFiles(full));
    else if (/\.(ts|vue)$/.test(entry.name)) found.push(full);
  }
  return found;
}

/** `t('a.b')` / `$t('a.b')`，排除 `emit('change')` 这类同名结尾的调用。 */
const KEY_PATTERN = /(?<![\w.$])\$?t\(\s*['"]([^'"]+)['"]/g;

test('zh-CN and en-US declare exactly the same copy keys', () => {
  const [zh, en] = LANGUAGES.map(messages);
  assert.deepEqual(
    Object.keys(zh).filter((key) => !(key in en)),
    [],
    '英文缺少这些 key',
  );
  assert.deepEqual(
    Object.keys(en).filter((key) => !(key in zh)),
    [],
    '中文缺少这些 key',
  );
  for (const [key, value] of Object.entries(zh)) {
    assert.equal(typeof value, 'string', `${key} 的中文文案不是字符串`);
    assert.ok(String(value).trim(), `${key} 中文文案为空`);
    assert.ok(String(en[key]).trim(), `${key} 英文文案为空`);
  }
});

test('every key referenced from source exists in both languages', () => {
  const referenced = new Set();
  for (const file of sourceFiles('src')) {
    for (const match of readFileSync(file, 'utf8').matchAll(KEY_PATTERN)) {
      referenced.add(match[1]);
    }
  }
  assert.ok(referenced.size > 30, '扫描到的 key 过少，正则可能失效');
  const [zh, en] = LANGUAGES.map(messages);
  const missing = [...referenced]
    .filter((key) => !(key in zh) || !(key in en))
    .sort();
  assert.deepEqual(missing, [], '这些文案 key 没有成对定义');
});

const server = await createTestServer('locales-parity');
after(() => server.close());
const { setupDisguise } = await server.ssrLoadModule('/src/setup.ts');
const { t } = await server.ssrLoadModule('/src/runtime/i18n.ts');

test('short locale codes and unknown languages resolve to built-in copy', () => {
  setupDisguise({ locale: 'en-US' });
  assert.equal(t('common.cancel'), 'Cancel');
  setupDisguise({ locale: 'en' });
  assert.equal(t('common.cancel'), 'Cancel', '宿主传短码时应命中内置英文');
  setupDisguise({ locale: 'zh' });
  assert.equal(t('common.cancel'), '取消');
  setupDisguise({ locale: 'fr' });
  assert.equal(
    t('common.cancel'),
    '取消',
    '未知语言回落到中文而不是直接吐 key',
  );
  assert.equal(t('nope.missing'), 'nope.missing');
});

test('host messages override built-in copy per language', () => {
  setupDisguise({
    locale: 'en-US',
    messages: { 'en-US': { common: { cancel: 'Discard' } } },
  });
  assert.equal(t('common.cancel'), 'Discard');
  setupDisguise({ locale: 'zh-CN', messages: {} });
  assert.equal(t('common.cancel'), '取消');
});

test('params fill placeholders and drop unknown ones', () => {
  setupDisguise({ locale: 'zh-CN', messages: {} });
  assert.equal(
    t('components.importDialog.resultCountSummary', { success: 2, failure: 1 }),
    '成功 2 条，失败 1 条',
  );
  assert.equal(
    t('components.importDialog.resultCountSummary', { success: 0 }),
    '成功 0 条，失败  条',
    '缺参数时占位符留空，而不是原样输出 {failure}',
  );
});
