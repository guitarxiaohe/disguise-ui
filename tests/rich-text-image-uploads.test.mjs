import assert from 'node:assert/strict';
import { after, afterEach, test } from 'node:test';
import { effectScope } from 'vue';
import { createServer } from 'vite';

const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': new URL('../src', import.meta.url).pathname } },
  server: { middlewareMode: true, hmr: false },
});
after(() => server.close());
const { setupDisguise } = await server.ssrLoadModule('/src/setup.ts');
const { useImageUploads } = await server.ssrLoadModule(
  '/src/components/rich-text-editor/use-image-uploads.ts',
);
const scopes = [];
afterEach(() => {
  scopes.splice(0).forEach((scope) => scope.stop());
  setupDisguise({ uploadFile: null });
});

const image = (name) => new File(['image'], name, { type: 'image/png' });
const flush = () => new Promise(setImmediate);
function setup() {
  const requests = [];
  setupDisguise({
    uploadFile: (file, options) =>
      new Promise((resolve, reject) => {
        requests.push({ file, options, resolve, reject });
      }),
  });
  const scope = effectScope();
  scopes.push(scope);
  return { scope, queue: scope.run(useImageUploads), requests };
}

test('tracks each image, waits for the response before completing, and preserves insertion order', async () => {
  const { queue, requests } = setup();
  const inserted = [];
  const errors = [];
  const done = queue.upload(
    [image('first.png'), image('second.png')],
    (url) => inserted.push(url),
    (error) => errors.push(error),
  );
  assert.equal(queue.visible.value, true);
  assert.equal(queue.uploading.value, 2);
  assert.deepEqual(
    queue.items.value.map((item) => item.status),
    ['uploading', 'queued'],
  );
  assert.equal(queue.items.value[0].progress, null);
  assert.equal(requests[0].options.baseFolder, 'rich-text');
  requests[0].options.onProgress(42.3);
  assert.equal(queue.items.value[0].progress, 42);
  requests[0].options.onProgress(NaN);
  requests[0].options.onProgress(Infinity);
  assert.equal(queue.items.value[0].progress, 42);
  requests[0].options.onProgress(-10);
  assert.equal(queue.items.value[0].progress, 0);
  requests[0].options.onProgress(150);
  assert.equal(queue.items.value[0].progress, 99);
  assert.equal(queue.items.value[0].status, 'uploading');
  assert.deepEqual(inserted, []);

  queue.visible.value = false;
  requests[0].resolve({ url: '/first.png' });
  await flush();
  assert.equal(
    queue.visible.value,
    false,
    'closing the popover does not stop or reopen it',
  );
  assert.equal(queue.uploading.value, 1);
  assert.equal(queue.items.value[0].progress, 100);
  assert.equal(queue.items.value[1].status, 'uploading');
  assert.deepEqual(inserted, ['/first.png']);
  requests[0].options.onProgress(10);
  assert.equal(
    queue.items.value[0].progress,
    100,
    'late events cannot undo completion',
  );
  requests[1].resolve({ url: '/second.png' });
  await done;
  assert.equal(queue.uploading.value, 0);
  assert.deepEqual(
    queue.items.value.map((item) => item.status),
    ['success', 'success'],
  );
  assert.deepEqual(inserted, ['/first.png', '/second.png']);
  assert.deepEqual(errors, []);
});

test('keeps failures and completed images available when adding another batch', async () => {
  const { queue, requests } = setup();
  const inserted = [];
  const errors = [];
  const done = queue.upload(
    [image('failed.png'), image('ok.png')],
    (url) => inserted.push(url),
    (error) => errors.push(error),
  );
  const error = new Error('Network unavailable');
  requests[0].reject(error);
  await flush();
  assert.equal(queue.items.value[0].status, 'error');
  assert.equal(queue.items.value[0].error, error.message);
  assert.deepEqual(errors, [error]);
  assert.equal(queue.uploading.value, 1);
  requests[1].resolve({ url: '/ok.png' });
  await done;
  assert.deepEqual(inserted, ['/ok.png']);
  const previousIds = queue.items.value.map((item) => item.id);
  queue.visible.value = false;
  const next = queue.upload(
    [image('next.png')],
    () => {},
    () => {},
  );
  assert.equal(queue.items.value.length, 3);
  assert.equal(queue.visible.value, true);
  assert.deepEqual(
    queue.items.value.slice(0, 2).map((item) => item.id),
    previousIds,
  );
  assert.ok(!previousIds.includes(queue.items.value[2].id));
  assert.equal(
    queue.items.value[2].progress,
    null,
    'no progress is fabricated without a callback',
  );
  requests[2].resolve({ url: '/next.png' });
  await next;
  assert.equal(queue.items.value[2].progress, 100);
});

test('merges overlapping paste/drop batches without losing active upload entries', async () => {
  const { queue, requests } = setup();
  const first = queue.upload(
    [image('paste.png')],
    () => {},
    () => {},
  );
  const second = queue.upload(
    [image('drop.png')],
    () => {},
    () => {},
  );
  assert.equal(queue.uploading.value, 2);
  assert.equal(queue.items.value.length, 2);
  requests[1].options.onProgress(75);
  requests[1].resolve({ url: '/drop.png' });
  await second;
  assert.equal(queue.uploading.value, 1);
  assert.equal(queue.items.value[0].status, 'uploading');
  assert.equal(queue.items.value[1].status, 'success');
  requests[0].resolve({ url: '/paste.png' });
  await first;
  assert.equal(queue.uploading.value, 0);
});

test('disposing the editor prevents late insertions, errors and queued requests', async () => {
  const { queue, requests, scope } = setup();
  const inserted = [];
  const errors = [];
  const done = queue.upload(
    [image('first.png'), image('queued.png')],
    (url) => inserted.push(url),
    (error) => errors.push(error),
  );
  scope.stop();
  requests[0].options.onProgress(90);
  assert.equal(queue.items.value[0].progress, null);
  requests[0].resolve({ url: '/first.png' });
  await done;
  assert.deepEqual(inserted, []);
  assert.deepEqual(errors, []);
  assert.equal(requests.length, 1);
});

test('retries the original file once, resets errors and ignores progress from an earlier attempt', async () => {
  const { queue, requests } = setup();
  const file = image('retry.png');
  const inserted = [];
  const errors = [];
  const done = queue.upload(
    [file],
    (url, item, retry) => inserted.push({ url, id: item.id, retry }),
    (error) => errors.push(error),
  );
  requests[0].options.onProgress(60);
  requests[0].reject(new Error('First failure'));
  await done;
  const id = queue.items.value[0].id;
  const retry = queue.retry(id);
  await queue.retry(id);
  assert.equal(
    requests.length,
    2,
    'double clicking cannot start a duplicate request',
  );
  assert.equal(requests[1].file, file);
  assert.equal(queue.uploading.value, 1);
  assert.equal(queue.items.value[0].error, '');
  assert.equal(queue.items.value[0].progress, null);
  requests[0].options.onProgress(90);
  assert.equal(queue.items.value[0].progress, null);
  requests[1].options.onProgress(40);
  assert.equal(queue.items.value[0].progress, 40);
  requests[1].resolve({ url: '/retry.png' });
  await retry;
  assert.deepEqual(inserted, [{ url: '/retry.png', id, retry: true }]);
  assert.equal(queue.items.value[0].status, 'success');
  assert.equal(queue.items.value[0].progress, 100);
  assert.equal(queue.uploading.value, 0);
  await queue.retry(id);
  assert.equal(requests.length, 2, 'completed images cannot be uploaded twice');
  assert.equal(errors.length, 1);
});

test('can delete failed or successful records while other images continue uploading', async () => {
  const { queue, requests } = setup();
  const removed = [];
  const inserted = [];
  const done = queue.upload(
    [image('failed.png'), image('ok.png'), image('pending.png')],
    (url, item) => inserted.push(item.id),
    () => {},
  );
  const [failedId, okId, pendingId] = queue.items.value.map((item) => item.id);
  queue.remove(failedId, (item) => removed.push(item.id));
  queue.remove(okId, (item) => removed.push(item.id));
  assert.equal(
    queue.items.value.length,
    3,
    'active and queued uploads cannot be removed',
  );
  requests[0].reject(new Error('Failed'));
  await flush();
  queue.remove(failedId, (item) => removed.push(item.id));
  await queue.retry(failedId);
  assert.equal(requests.length, 2, 'a removed failure cannot be retried');
  assert.equal(queue.items.value.length, 2);
  requests[1].resolve({ url: '/same.png' });
  await flush();
  queue.remove(okId, (item) => removed.push(item.id));
  assert.deepEqual(removed, [failedId, okId]);
  assert.equal(queue.uploading.value, 1);
  requests[2].resolve({ url: '/same.png' });
  await done;
  assert.deepEqual(inserted, [okId, pendingId]);
  assert.equal(queue.items.value[0].id, pendingId);
  queue.remove(pendingId);
  assert.equal(queue.items.value.length, 0);
  assert.equal(queue.visible.value, false);
});

test('a second failed attempt can be deleted or retried again', async () => {
  const { queue, requests } = setup();
  const done = queue.upload(
    [image('again.png')],
    () => {},
    () => {},
  );
  requests[0].reject(new Error('First'));
  await done;
  const id = queue.items.value[0].id;
  const retry = queue.retry(id);
  requests[1].reject(new Error('Second'));
  await retry;
  assert.equal(queue.items.value[0].error, 'Second');
  assert.equal(queue.items.value[0].status, 'error');
  const third = queue.retry(id);
  requests[2].resolve({ url: '/ok.png' });
  await third;
  assert.equal(queue.items.value[0].status, 'success');
});
