// Prepare tracked static files for the existing repository-root publisher.
// No network calls or deletion: old hashed assets remain valid for cached pages.
import { readdir, readFile, mkdir, writeFile, lstat } from 'node:fs/promises';
import { resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../../', import.meta.url)));
const source = resolve(root, 'apps/studio/dist');
const destination = resolve(root, 'studio');
const files = [];
async function collect(directory, prefix = '') {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (entry.isSymbolicLink() || entry.name.startsWith('.')) throw new Error(`Unexpected build entry: ${name}`);
    if (entry.isDirectory()) await collect(resolve(directory, entry.name), name + '/');
    else if (entry.isFile() && /\.(html|css|js|json|png|svg|ico|woff2?)$/.test(name)) files.push(name);
    else throw new Error(`Unexpected build file: ${name}`);
  }
}
await collect(source);
for (const route of ['', 'conceptlab/', 'inferencelab/', 'paper2lab/', 'researchlab/', 'conceptlab/softmax/', 'conceptlab/attention/', 'conceptlab/tokenizers/', 'conceptlab/sampling/', 'conceptlab/embeddings/', 'inferencelab/gpu-memory/', 'inferencelab/kv-cache/', 'inferencelab/quantization/', 'inferencelab/prefill-decode/', 'inferencelab/batching/']) {
  if (!files.includes(route + 'index.html')) throw new Error(`Missing entry: ${route}`);
}
async function rejectSymlink(path) {
  try { if ((await lstat(path)).isSymbolicLink()) throw new Error(`Refusing symlink: ${path}`); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
// Validate every destination before writing any files.
for (const name of files) {
  const target = resolve(destination, name);
  if (!target.startsWith(destination + sep)) throw new Error('Destination escapes studio');
  for (let path = target; path !== root; path = dirname(path)) await rejectSymlink(path);
}
for (const name of files) {
  const target = resolve(destination, name);
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, await readFile(resolve(source, name)));
}
console.log(`Prepared ${files.length} public files in studio/. Commit this folder with source changes; nothing was deployed.`);
