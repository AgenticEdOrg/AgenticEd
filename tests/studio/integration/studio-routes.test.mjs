import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createPreviewServer } from '../../../scripts/studio/preview.mjs';

let server, base;
before(async () => { server = createPreviewServer(); await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); base = `http://127.0.0.1:${server.address().port}`; });
after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });

test('all fifteen built Studio routes and their bundled assets resolve without SPA rewrites', async () => {
  for (const route of ['', 'conceptlab/', 'inferencelab/', 'paper2lab/', 'researchlab/', 'conceptlab/softmax/', 'conceptlab/attention/', 'conceptlab/tokenizers/', 'conceptlab/sampling/', 'conceptlab/embeddings/', 'inferencelab/gpu-memory/', 'inferencelab/kv-cache/', 'inferencelab/quantization/', 'inferencelab/prefill-decode/', 'inferencelab/batching/']) {
    const response = await fetch(base + '/studio/' + route);
    assert.equal(response.status, 200, route);
    const html = await response.text();
    assert.match(html, /id="studio-app"/);
    assert.doesNotMatch(html, /src="\/src\/main/);
    for (const [, asset] of html.matchAll(/(?:src|href)="(\/studio\/assets\/[^"?]+)"/g)) {
      assert.equal((await fetch(base + asset)).status, 200, asset);
    }
  }
});
test('unknown Studio paths and source files stay inaccessible; legacy home is unchanged', async () => {
  for (const route of ['unknown/', 'src/main.tsx', 'package.json', 'assets/missing.js']) {
    assert.equal((await fetch(base + '/studio/' + route)).status, 404, route);
  }
  assert.match(await (await fetch(base + '/')).text(), /impact-metrics\.js/);
  assert.equal((await fetch(base + '/studio', { redirect: 'manual' })).status, 308);
});
test('all shipped JavaScript together remains below the 250 KB gzip foundation budget', async () => {
  const folder = new URL('../../../apps/studio/dist/assets/', import.meta.url);
  const scripts = (await readdir(folder)).filter(name => name.endsWith('.js'));
  assert.ok(scripts.length > 0);
  const total = (await Promise.all(scripts.map(async name => gzipSync(await readFile(new URL(name, folder))).length))).reduce((a, b) => a + b, 0);
  assert.ok(total <= 250 * 1024, `${total} gzip bytes exceeds budget`);
});

test('published preview serves the current build byte for byte', async (context) => {
  if (process.env.STUDIO_PREVIEW_SOURCE !== 'published') return context.skip('Run after prepare:studio with STUDIO_PREVIEW_SOURCE=published');
  const folder = new URL('../../../apps/studio/dist/', import.meta.url);
  for (const name of await readdir(folder, { recursive: true })) {
    if (!/\.(html|css|js|json|png|svg|ico|woff2?)$/.test(name)) continue;
    const path = name.replaceAll('\\', '/');
    const response = await fetch(base + '/studio/' + path);
    assert.equal(response.status, 200, path);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), await readFile(new URL(path, folder)), path);
  }
});
