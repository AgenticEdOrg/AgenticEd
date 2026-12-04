// Computes real all-MiniLM-L6-v2 sentence embeddings once, for the CL-04 curated dataset.
import { pipeline, env } from '@huggingface/transformers';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
env.cacheDir = './cache';
const sentences = JSON.parse(readFileSync('sentences.json', 'utf8'));
const model = 'Xenova/all-MiniLM-L6-v2';
const info = await (await fetch(`https://huggingface.co/api/models/${model}`)).json();
const extractor = await pipeline('feature-extraction', model, { revision: info.sha, dtype: 'fp32' });
const output = await extractor(sentences.map(item => item.text), { pooling: 'mean', normalize: false });
const vectors = output.tolist();
const files = [];
const walk = dir => { for (const name of readdirSync(dir)) { const path = join(dir, name); if (statSync(path).isDirectory()) walk(path); else if (/\.(onnx|json)$/.test(name)) files.push({ file: path.replaceAll('\\', '/').replace(/^.*?Xenova\/all-MiniLM-L6-v2\//, ''), sha256: createHash('sha256').update(readFileSync(path)).digest('hex'), bytes: statSync(path).size }); } };
walk('./cache');
const pkg = JSON.parse(readFileSync('node_modules/@huggingface/transformers/package.json', 'utf8'));
writeFileSync(process.argv[2], JSON.stringify({ model, modelRevision: info.sha, modelLicense: info.cardData?.license ?? null,
  baseModel: 'sentence-transformers/all-MiniLM-L6-v2', library: `@huggingface/transformers ${pkg.version}`, dtype: 'fp32',
  pooling: 'mean', normalized: false, dimensions: vectors[0].length, generatedAt: new Date().toISOString(), modelFiles: files,
  sentences: sentences.map((item, i) => ({ ...item, vector: vectors[i].map(value => Number(value.toPrecision(8))) })) }, null, 1));
console.log('wrote', process.argv[2], vectors.length, 'x', vectors[0].length);
