// GPT-2 Small: exact dimensions, token IDs and parameter counts, as in Lesson 3 (Tables 3.2 and 3.3).
export const TOKENS = [
  { text: 'Write', id: 16594, c: '#8B5CF6' }, { text: 'a', id: 257, c: '#0EA5E9' }, { text: 'short', id: 1790, c: '#F59E0B' },
  { text: 'birthday', id: 10955, c: '#10B981' }, { text: 'message', id: 3275, c: '#F43F5E' }, { text: 'for', id: 329, c: '#6366F1' },
  { text: 'my', id: 616, c: '#FB923C' }, { text: 'grandma', id: 49890, c: '#84CC16' },
];
export const C = { emb: '#0D9488', pos: '#0284C7', att: '#7C3AED', ffn: '#E58A0B', norm: '#55637A', out: '#E11D48', res: '#0D9488' };
export const N_BLOCKS = 12;
export const PARTS = {
  tokens: { name: 'Token IDs', color: '#1E2336', view: 'model', what: 'The prompt after tokenization. Each token is represented by its integer ID.', inn: 'The text of the prompt', out: '8 token IDs', par: 'None' },
  emb: { name: 'Token embedding', color: C.emb, view: 'model', what: 'Each token ID selects one row of the embedding table. The row is the token’s embedding.', inn: '8 token IDs', out: '8 × 768', par: '38,597,376 (50,257 × 768)' },
  pos: { name: 'Position embedding', color: C.pos, view: 'model', what: 'Adds a learned vector for each position, 0 to 7, so that the model can take word order into account.', inn: '8 × 768', out: '8 × 768', par: '786,432 (1,024 × 768)' },
  fnorm: { name: 'Final layer norm', color: C.norm, view: 'model', what: 'Normalises each vector once more after the last block.', inn: '8 × 768', out: '8 × 768', par: '1,536' },
  out: { name: 'Output projection', color: C.out, view: 'model', what: 'Converts each vector into one score for every token in the vocabulary. It reuses the token embedding table (weight tying).', inn: '8 × 768', out: '8 × 50,257', par: 'None added' },
  scores: { name: 'Vocabulary scores', color: C.out, view: 'model', what: 'One score per vocabulary token at each position. Only the last row, for “grandma”, is used to predict the next token. The bar heights are illustrative.', inn: '8 × 50,257', out: 'The next token', par: 'None' },
  ln1: { name: 'Layer norm (1)', color: C.norm, view: 'block', what: 'Rescales each vector to a mean of 0 and a variance of 1, then applies a learned scale and shift. It prepares the input of self-attention.', inn: '8 × 768', out: '8 × 768', par: '1,536' },
  att: { name: 'Self-attention', color: C.att, view: 'block', what: 'Exchanges information between tokens. The arcs show the tokens that one token can use: itself and those before it. Select another token to redraw them.', inn: '8 × 768', out: '8 × 768', par: '2,362,368' },
  add1: { name: 'Add (1)', color: C.res, view: 'block', what: 'Adds the result of self-attention to the vectors that arrived over the residual connection.', inn: 'Two sets of 8 × 768', out: '8 × 768', par: 'None' },
  ln2: { name: 'Layer norm (2)', color: C.norm, view: 'block', what: 'Normalises the vectors again, before the feed-forward network.', inn: '8 × 768', out: '8 × 768', par: '1,536' },
  ffn: { name: 'Feed-forward network', color: C.ffn, view: 'block', what: 'Processes each token separately with the same weights. Each vector is expanded from 768 to 3,072 numbers, passed through GELU and projected back to 768.', inn: '8 × 768', out: '8 × 768', par: '4,722,432' },
  add2: { name: 'Add (2)', color: C.res, view: 'block', what: 'Adds the result of the feed-forward network to the vectors that arrived over the residual connection. The sum leaves the block.', inn: 'Two sets of 8 × 768', out: '8 × 768', par: 'None' },
  res: { name: 'Residual connection', color: C.res, view: 'block', what: 'Carries each vector past a component unchanged, so that the component adds to the vector instead of replacing it.', inn: '8 × 768', out: '8 × 768', par: 'None' },
};
export const BLOCK = { color: C.att, what: 'All 12 blocks have the same structure, but each has its own learned weights. A block changes the contents of the vectors and preserves their shape.', inn: '8 × 768', out: '8 × 768', par: '7,087,872' };
