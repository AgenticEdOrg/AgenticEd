import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

// Tokenizer vocabularies are large, so they ship as separate JSON files that the
// tokenizer page downloads on demand. Each file name and SHA-256 digest is pinned at build time;
// the browser worker refuses a file whose digest does not match.
function tokenizerAssets(): Plugin {
  const sources = new Map<string, string>();
  return {
    name: 'agenticed-tokenizer-assets',
    async config() {
      const loaders = { gpt2: () => import('js-tiktoken/ranks/gpt2'), o200k_base: () => import('js-tiktoken/ranks/o200k_base') };
      const assets: Record<string, { url: string; sha256: string; bytes: number }> = {};
      for (const [id, load] of Object.entries(loaders)) {
        const json = JSON.stringify((await load()).default);
        const sha256 = createHash('sha256').update(json).digest('hex');
        const fileName = `tokenizers/${id}-${sha256.slice(0, 12)}.json`;
        sources.set(fileName, json);
        assets[id] = { url: `/studio/${fileName}`, sha256, bytes: Buffer.byteLength(json) };
      }
      return { define: { __TOKENIZER_ASSETS__: JSON.stringify(assets) } };
    },
    generateBundle() {
      for (const [fileName, source] of sources) this.emitFile({ type: 'asset', fileName, source });
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const source = sources.get((request.url ?? '').replace(/^\/studio\//, ''));
        if (!source) return next();
        response.setHeader('Content-Type', 'application/json');
        response.end(source);
      });
    }
  };
}

export default defineConfig({
  base: '/studio/',
  publicDir: false,
  appType: 'mpa',
  plugins: [tokenizerAssets()],
  worker: { format: 'es' },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    rolldownOptions: {
      input: Object.fromEntries([
        'index.html', 'conceptlab/index.html', 'inferencelab/index.html',
        'paper2lab/index.html', 'conceptlab/softmax/index.html',
        'conceptlab/attention/index.html', 'conceptlab/tokenizers/index.html',
        'conceptlab/sampling/index.html'
      ].map(path => [path, fileURLToPath(new URL(path, import.meta.url))]))
    }
  }
});
