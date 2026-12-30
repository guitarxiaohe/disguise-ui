import assert from 'node:assert/strict';
import { after, test } from 'node:test';

import { createTestServer } from './helpers/vite-server.mjs';

const server = await createTestServer('upload-accept');
after(() => server.close());
const {
  normalizeAccept,
  buildAcceptAttribute,
  isFileAccepted,
  isFileAcceptedByRules,
} = await server.ssrLoadModule(
  '/src/components/file-upload/composables/accept.ts',
);

const file = (name, type = '') => ({ name, type });

test('bare extensions gain the dot so the picker and the check agree', () => {
  assert.deepEqual(normalizeAccept(['pdf', ' .XLSX ']), [
    { attribute: '.pdf', kind: 'suffix', value: '.pdf' },
    { attribute: '.xlsx', kind: 'suffix', value: '.xlsx' },
  ]);
  // 归一化结果写回 input[accept]，裸后缀直接写进去浏览器不会过滤
  assert.equal(
    buildAcceptAttribute(normalizeAccept(['pdf', 'image/png'])),
    '.pdf,image/png',
  );
});

test('entries containing a slash stay MIME rules and wildcards become prefixes', () => {
  assert.deepEqual(normalizeAccept(['IMAGE/*', 'application/pdf']), [
    { attribute: 'image/*', kind: 'mime', value: 'image/' },
    { attribute: 'application/pdf', kind: 'mime', value: 'application/pdf' },
  ]);
});

test('wildcards mean unrestricted and blank entries are dropped', () => {
  assert.deepEqual(normalizeAccept(['*', '*/*']), [
    { attribute: '*', kind: 'all', value: '' },
    { attribute: '*/*', kind: 'all', value: '' },
  ]);
  assert.deepEqual(normalizeAccept(['', '   ', undefined]), []);
  assert.deepEqual(normalizeAccept(undefined), []);
  assert.equal(buildAcceptAttribute([]), '');
  // 未配置 accept 时不能误拒任何文件
  assert.equal(isFileAccepted(undefined, file('notes.txt')), true);
  assert.equal(isFileAccepted([], file('notes.txt')), true);
});

test('suffix rules match the file name case-insensitively', () => {
  assert.equal(isFileAccepted(['.pdf'], file('Report.PDF')), true);
  assert.equal(isFileAccepted(['pdf'], file('invoice.pdf')), true);
  assert.equal(isFileAccepted(['pdf'], file('invoicerpdf')), false);
  assert.equal(isFileAccepted(['pdf'], file('invoice.doc')), false);
});

test('mime rules match the declared type and image/* covers every image', () => {
  assert.equal(isFileAccepted(['image/*'], file('a.png', 'image/png')), true);
  assert.equal(
    isFileAccepted(['image/*'], file('a.svg', 'image/svg+xml')),
    true,
  );
  assert.equal(
    isFileAccepted(['image/*'], file('a.pdf', 'application/pdf')),
    false,
  );
  assert.equal(
    isFileAccepted(['application/pdf'], file('a.pdf', 'application/pdf')),
    true,
  );
  assert.equal(
    isFileAccepted(['application/pdf'], file('a.ps', 'application/postscript')),
    false,
  );
  // 识别不出 MIME 时前缀规则会拒绝，配一条同名后缀规则才能兜住
  assert.equal(isFileAccepted(['image/*'], file('a.png', '')), false);
  assert.equal(
    isFileAcceptedByRules(
      normalizeAccept(['image/*', '.png']),
      file('a.png', ''),
    ),
    true,
  );
});

test('any matching rule accepts the file and a wildcard short-circuits the rest', () => {
  assert.equal(
    isFileAccepted(['.docx', 'video/*'], file('clip.mp4', 'video/mp4')),
    true,
  );
  assert.equal(
    isFileAccepted(['*', '.docx'], file('anything.bin', 'x-application/z')),
    true,
  );
  assert.equal(isFileAccepted(['.docx'], file('anything.bin')), false);
});
