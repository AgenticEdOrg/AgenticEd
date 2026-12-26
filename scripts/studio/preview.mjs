// Local-only, allowlisted static preview with no production API requests.
import { createServer } from 'node:http';
import { readFile, realpath, readdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const inventory = JSON.parse(await readFile(new URL('../../tests/studio/fixtures/legacy-inventory.json', import.meta.url)));
const allowed = new Set(inventory.publicFiles);
const studioRoot = resolve(root, process.env.STUDIO_PREVIEW_SOURCE === 'published' ? 'studio' : 'apps/studio/dist');
// Only built, public Studio assets are composed at /studio/. No source fallback.
let studioFiles = new Set();
try {
  studioFiles = new Set((await readdir(studioRoot, { recursive: true }))
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => !file.split('/').some(part => part.startsWith('.')) && /\.(html|css|js|json|png|svg|ico|woff2?)$/.test(file)));
} catch { /* Legacy preview remains available before the first Studio build. */ }
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.pdf': 'application/pdf', '.ico': 'image/x-icon' };
export function createPreviewServer() {
  return createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    // Inline legacy scripts work; network calls and fonts cannot leave localhost.
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; frame-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'");
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, { 'Content-Type': type + (type.startsWith('text/') ? '; charset=utf-8' : '') });
      res.end(req.method === 'HEAD' ? undefined : body);
    };
    try {
      const path = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      // Explicit research preview only. The default preview stays offline.
      if (process.env.STUDIO_CROSSREF === '1' && /^\/studio\/researchlab\/(index\.html)?$/.test(path)) {
        const policy = String(res.getHeader('Content-Security-Policy'));
        res.setHeader('Content-Security-Policy', policy.replace("connect-src 'self';", "connect-src 'self' https://api.crossref.org;"));
      }
      if (path === '/__baseline/health') return send(200, '{"baseline":true}');
      if (path === '/metrics-config.js' || path === '/certifications/config.js') {
        return send(200, 'window.AGENTICED_SUPABASE={url:location.origin+"/__mock/supabase",key:"local-test-only"};', 'text/javascript');
      }
      if (path === '/api/health') return send(200, '{"ok":true}');
      if (path === '/api/chat') return send(200, JSON.stringify({ answer: 'Local test response: retrieval finds relevant passages [1].', sources: [{ title: 'Week 3', url: 'week3.html', section: 'Retrieval' }], found: true, mode: 'mock' }));
      if (path.startsWith('/__mock/supabase/')) {
        if (path.endsWith('/get_visit_stats')) return send(200, '[{"total_visits":2859,"learner_sessions":1401,"top_pages":[]}]');
        if (path.endsWith('/get_certification_stats')) return send(200, '[{"certificates_issued":7,"exams_taken":10,"exams_passed":7,"by_level":{}}]');
        if (path.endsWith('/get_learning_reach_stats')) return send(200, '[{"countries":3}]');
        if (path.endsWith('/site_visits') || path.endsWith('/feedback_submissions')) return send(201, '{}');
        if (path.endsWith('/verify_certificate')) return send(200, '[]');
        return send(404, '{"error":"No fixture for this API"}');
      }
      if (!['GET', 'HEAD'].includes(req.method)) return send(405, '{}');
      if (path === '/studio') {
        res.writeHead(308, { Location: '/studio/' });
        return res.end();
      }
      if (path.startsWith('/studio/')) {
        let relative = path.slice('/studio/'.length);
        if (!relative || relative.endsWith('/')) relative += 'index.html';
        if (!studioFiles.has(relative)) return send(404, '{"error":"Studio route not found; build Studio first"}');
        const target = await realpath(resolve(studioRoot, relative));
        if (!target.startsWith(studioRoot + sep)) return send(403, '{}');
        return send(200, await readFile(target), mime[extname(target)] || 'application/octet-stream');
      }
      let relative = path.replace(/^\//, '');
      if (!relative || relative.endsWith('/')) relative += 'index.html';
      if (!allowed.has(relative)) return send(404, '{"error":"Not in public baseline inventory"}');
      const target = await realpath(resolve(root, relative));
      if (!target.startsWith(resolve(root) + sep)) return send(403, '{}');
      return send(200, await readFile(target), mime[extname(target)] || 'application/octet-stream');
    } catch { send(404, '{}'); }
  });
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.STUDIO_PREVIEW_PORT || 4173);
  const server = createPreviewServer();
  server.listen(port, '127.0.0.1', () => console.log(`Mock-only Academy preview: http://127.0.0.1:${port}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
}
