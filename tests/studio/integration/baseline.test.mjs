import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createPreviewServer } from '../../../scripts/studio/preview.mjs';

const inventory = JSON.parse(await readFile(new URL('../fixtures/legacy-inventory.json', import.meta.url)));
let server, base;
before(async () => {
  server = createPreviewServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });

test('every protected legacy route remains directly accessible', async () => {
  for (const path of inventory.routes) {
    const r = await fetch(base + encodeURI(path));
    assert.equal(r.status, 200, path);
    assert.match(await r.text(), /<html\b/i, path);
  }
});
test('all inventoried public assets are available', async () => {
  for (const path of inventory.publicFiles) assert.equal((await fetch(base + '/' + encodeURI(path), { method: 'HEAD' })).status, 200, path);
});
test('preview excludes server source, secrets, repository and unknown routes', async () => {
  for (const path of ['/.git/config', '/chatbot/.env', '/chatbot/server.py', '/supabase/site_visits.sql', '/package.json', '/unknown.html', '/%2e%2e/AGENTS.md']) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});
test('preview substitutes metrics configuration and never returns production config', async () => {
  const r = await fetch(base + '/metrics-config.js');
  assert.match(await r.text(), /local-test-only/);
  assert.match(r.headers.get('content-security-policy'), /connect-src 'self'/);
  const stats = await (await fetch(base + '/__mock/supabase/rest/v1/rpc/get_visit_stats', { method: 'POST' })).json();
  assert.equal(stats[0].learner_sessions, 1401);
});
test('homepage retains both metrics and chatbot scripts', async () => {
  const html = await (await fetch(base)).text();
  for (const src of ['impact-metrics.js', 'chatbot/widget/chatbot.js']) assert.equal(html.split(`src="${src}"`).length - 1, 1, src);
});
