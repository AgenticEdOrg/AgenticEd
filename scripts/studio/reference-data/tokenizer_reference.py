# Independent reference token IDs from OpenAI's Python tiktoken, for the CL-02 unit tests.
import json, sys, tiktoken
texts = ["", "Hello, world!", "The cat sat on the mat.", "  leading spaces and\ttabs\nnewline",
         "Tokenization isn't whitespace splitting.", "naïve café", "naïve", "\U0001F600\U0001F44D\U0001F3FD",
         "こんにちは世界", "Привет, мир",
         "مرحبا بالعالم", "12345 + 67890 = 80235",
         "def add(a, b):\n    return a + b", "<|endoftext|> is typed text here", "antidisestablishmentarianism"]
out = {"generator": "OpenAI tiktoken (Python) " + tiktoken.__version__, "python": sys.version.split()[0],
       "specialTokens": "typed text is encoded as ordinary text (disallowed_special=())", "encodings": {}}
for name in ["gpt2", "o200k_base"]:
    enc = tiktoken.get_encoding(name)
    out["encodings"][name] = [{"text": t, "ids": enc.encode(t, disallowed_special=())} for t in texts]
json.dump(out, open(sys.argv[1], "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("wrote", sys.argv[1])
