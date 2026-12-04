import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  base: '/studio/',
  publicDir: false,
  appType: 'mpa',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    sourcemap: false,
    rolldownOptions: {
      input: Object.fromEntries([
        'index.html', 'conceptlab/index.html', 'inferencelab/index.html',
        'paper2lab/index.html', 'conceptlab/softmax/index.html',
        'inferencelab/gpu-memory/index.html', 'inferencelab/kv-cache/index.html',
        'inferencelab/quantization/index.html', 'inferencelab/prefill-decode/index.html',
        'inferencelab/batching/index.html'
      ].map(path => [path, fileURLToPath(new URL(path, import.meta.url))]))
    }
  }
});
