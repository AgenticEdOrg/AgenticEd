// Plain-English definitions for terms used on InferenceLab pages. Shown by the shared Term toggletip.
// Definitions only: no numbers or claims that would need a citation.
export const glossary = {
  token: 'A small piece of text, such as a word or part of a word. Models read and write tokens, not letters.',
  weights: 'The numbers a model learned in training. Every request uses the same single copy.',
  'kv-cache': 'Saved keys and values for every token already processed, so they are not recomputed for each new token. Each request has its own.',
  gib: 'GiB (gibibyte) is 2^30 = 1,073,741,824 bytes. GB (gigabyte) is 10^9 = 1,000,000,000 bytes. So 1 GiB is about 1.074 GB.',
  gqa: 'Grouped-query attention: several query heads share one key/value head, so the KV cache is smaller. MHA gives every query head its own key/value head; MQA shares one for all.',
  block: 'A fixed-size chunk of KV cache memory that holds a set number of tokens. A request is given whole blocks.',
  fragmentation: 'Memory that is handed out but not used, such as empty token slots in a request’s last block.',
  quantization: 'Storing numbers with fewer bits by rounding them to a smaller set of values. It saves memory and adds rounding error.',
  scale: 'The number that links stored integers to real values: real value ≈ stored integer × scale.',
  'float-16': 'FP16 and BF16 are 16-bit floating-point formats. FP16 keeps more precision but a smaller range; BF16 keeps the range of FP32 with less precision.',
  prefill: 'Reading the whole prompt in one pass and filling the KV cache, before the first new token is produced.',
  decode: 'Producing output tokens one at a time. Each step reads the model weights again.',
  ttft: 'Time to first token: how long it takes until the first output token appears.',
  'arithmetic-intensity': 'How much math is done per byte moved from memory, in FLOP per byte. Low intensity means memory speed is the limit.',
  roofline: 'A chart of the fastest possible speed for some work: the lower of the compute limit and the memory-bandwidth limit.',
  batch: 'A group of requests processed together in one step, so one read of the weights serves all of them.',
  p95: '95th-percentile latency: 95% of requests finished at least this fast. It shows the slow tail that an average hides.',
  throughput: 'Work finished per second, such as requests per second or tokens per second.'
} as const;
export type GlossaryKey = keyof typeof glossary;
