# Reference data generators (offline, maintainer-only)

These one-off scripts produced checked-in data. They are **not** part of the
build or test run, need network access, and are kept for reproducibility.

## tokenizer_reference.py → tests/studio/fixtures/tokenizer-reference.json

Independent token IDs from OpenAI's Python `tiktoken` (0.14.0 was used):

```powershell
python -m venv .venv-tok; .venv-tok\Scripts\pip install tiktoken
.venv-tok\Scripts\python scripts/studio/reference-data/tokenizer_reference.py tests/studio/fixtures/tokenizer-reference.json
```

## generate-embeddings.mjs → packages/experiment-core/data/embeddings-all-minilm-l6-v2.json

Real all-MiniLM-L6-v2 vectors for the curated sentences, computed with
`@huggingface/transformers` 4.3.2 (fp32 ONNX, mean pooling, not normalized), at the
model revision resolved from the Hugging Face API and recorded in the output. Run it
in an empty folder outside the repository (it downloads about 90 MB of model files
into `./cache`), with `embedding-sentences.json` copied there as `sentences.json`:

```powershell
npm init -y; npm install @huggingface/transformers@4.3.2 --save-exact
node generate-embeddings.mjs embeddings-all-minilm-l6-v2.json
```

The checked-in dataset is that output with `modelFiles` paths made relative to the
revision, the licence written as `Apache-2.0`, and a `generator` note added. If you
regenerate it, update the unit-test reference values (computed with NumPy) and the
EXPERIMENT_REGISTRY.md entry.
