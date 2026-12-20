// Rebuilds rag-lesson4-3d-model.js from the readable source in src/.
// Needs Node.js 18 or newer. From this folder run:
//   npm install --no-save three@0.160.0 esbuild@0.28.2
//   node build.mjs
// (node_modules is already ignored by the repository's .gitignore.)
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

await build({
  entryPoints: ['src/element.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'es2019',
  legalComments: 'none',
  banner: { js: readFileSync('src/banner.txt', 'utf8').trimEnd() },
  outfile: 'rag-lesson4-3d-model.js',
  logLevel: 'warning',
});
console.log('Built rag-lesson4-3d-model.js');
