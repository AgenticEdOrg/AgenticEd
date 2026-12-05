# Lesson 2: Tokenization and embeddings

## Back to grandma's message

In Lesson 1, we followed a birthday message through an LLM in five steps. The first two happened before the model did any real "thinking":

1. The text was cut into **tokens**.
2. Each token was turned into a list of numbers called an **embedding**.

These two steps decide what the model actually "sees". They also explain some of the strangest things chatbots do, like miscounting the letters in "strawberry" or charging more for a message in Spanish than the same message in English. Let's look at both steps properly.

## Part 1: Tokens

### Why not letters, or whole words?

A model needs a fixed list of pieces it knows, a bit like a dictionary. So what should the pieces be?

- **Single letters** would make the list tiny, but every message would become very long. "Happy birthday" would be 14 pieces, and the model would have to work much harder to see whole words.
- **Whole words** would keep messages short, but the list would never be complete. New names, slang, typos and words from other languages would all be missing.

**Tokens** are the middle ground. Common words get their own token. Rarer words are built from smaller pieces. And because everything can fall back to raw bytes (the 1s and 0s computers store text as), *any* text can be tokenized, even an emoji the model has never seen.

### Real examples

Here's how two real tokenizers split some text. **GPT-2** is an older model's tokenizer with about 50,000 pieces. **o200k_base** is the tokenizer used by GPT-4o, with about 200,000 pieces.

| Text | GPT-2 | o200k_base |
|---|---|---|
| Happy birthday, Grandma! | 6 tokens | 5 tokens |
| unbelievably | 4 tokens: `un` `bel` `iev` `ably` | 3 tokens: `un` `bel` `ievably` |
| HAPPY BIRTHDAY | 7 tokens | 5 tokens |
| 🎂 | 3 tokens | 2 tokens |
| ¡Feliz cumpleaños, abuela! (Spanish: "Happy birthday, Grandma!") | 15 tokens | 8 tokens |

*(These are real counts from the two tokenizers. Other models, like Llama or Gemini, use their own tokenizers and would give different numbers.)*

A few things jump out.

**Spaces and capitals matter.** " grandma" with a space in front is a single token. "Grandma" at the start of a sentence becomes two: `Grand` + `ma`. And "HAPPY BIRTHDAY" in capitals takes 5 tokens instead of 2, because capital letters are much rarer in the text the tokenizer learned from.

**Emoji can be split in half.** The cake emoji 🎂 is stored as 4 bytes. Neither tokenizer has a single token for it, so it's split into pieces that don't mean anything on their own. The model only "sees" the cake once it puts the pieces back together.

**Some languages cost more.** The Spanish birthday wish takes 15 tokens in GPT-2, almost twice as many as in o200k_base, and more than twice the English version. GPT-2's pieces came mostly from English web text, so it breaks "cumpleaños" into six pieces: ` c` `ump` `le` `a` `ñ` `os`. o200k_base keeps it as a single token. Newer tokenizers include far more pieces from other languages, which is one reason o200k_base has such a big list. For languages written in other scripts the gap can be even bigger: the same wish in Hindi takes 36 tokens in GPT-2 and 9 in o200k_base.

### Why tokens matter to you

- **Cost.** AI companies charge per token, not per word. The same message can cost more in one language than another.
- **Length limits.** Every model can only look at a certain number of tokens at once (its context window, which we'll cover in Module 7). Long chats and big documents fill it up.
- **Strange mistakes.** Ask a chatbot how many r's are in "strawberry" and it might get it wrong. That's because it doesn't see letters. In a question like that, " strawberry" (with its space) is one single token. Even on its own, it's just `st` + `raw` + `berry`. Either way, the r's are hidden inside the pieces. Numbers get split oddly too: in o200k_base, "2026" becomes `202` + `6`, which is one reason LLMs can stumble on arithmetic.

### How does a tokenizer choose its pieces?

Nobody writes the token list by hand. It's learned from a huge pile of text using a method called **byte-pair encoding (BPE)**. The idea is simple:

1. Start with every single byte as its own piece.
2. Find the two pieces that appear next to each other most often, like `t` and `h`, and glue them into a new piece, `th`.
3. Repeat, thousands of times. `th` + `e` becomes `the`, and so on.

Pieces that appear a lot, like " birthday", end up as one token. Pieces that rarely appear stay split.

### Try it in code (optional)

If you have Python, you can see real tokens yourself with OpenAI's `tiktoken` library (`pip install tiktoken`):

```python
import tiktoken

enc = tiktoken.get_encoding("o200k_base")
ids = enc.encode("Happy birthday, Grandma!")

print(ids)                              # [37408, 17715, 11, 130976, 0]
print(len(ids))                         # 5
print([enc.decode([i]) for i in ids])   # ['Happy', ' birthday', ',', ' Grandma', '!']
```

## Part 2: Token IDs are just labels

Each token has an ID number. " birthday" is number 17715 in o200k_base, but number 10955 in GPT-2. These numbers are like seat numbers in a cinema: they tell you *which* token it is, not what it *means*. Token 17715 and token 17716 aren't any more similar than two strangers sitting next to each other.

So the model needs another way to capture meaning. That's where embeddings come in.

## Part 3: Embeddings

### A list of numbers that captures meaning

An **embedding** is a long list of numbers given to each token. You can picture it as a pin on a map. On a normal map you need two numbers to place a pin: left-right and up-down. An embedding uses hundreds or thousands of numbers, so the "map" has hundreds or thousands of directions. GPT-2's smallest version uses 768 numbers per token; larger models use several thousand.

What makes embeddings useful is *where* the pins end up. Things with similar meanings land close together. "Grandma" lands near "grandmother" and "granny". "Cake" lands near "dessert". "Stock market" is far away from all of them.

Nobody places these pins by hand. They start out random, and during training (Module 5) the model nudges them, little by little, until useful patterns appear.

### Measuring "closeness"

To compare two embeddings, we usually use **cosine similarity**. It checks whether two lists of numbers point in the same direction:

- close to **1**: very similar meaning
- close to **0**: unrelated

Here are real scores from a small embedding model called all-MiniLM-L6-v2, which gives each *sentence* a list of 384 numbers:

| Sentence A | Sentence B | Similarity |
|---|---|---|
| A kitten is sleeping on the warm windowsill. | The cat is napping in the sun. | 0.558 |
| Students must hand in homework by Friday. | Assignments are due at the end of the week. | 0.552 |
| Students must hand in homework by Friday. | The stock market fell sharply today. | 0.068 |
| A kitten is sleeping on the warm windowsill. | The stock market fell sharply today. | 0.001 |

Look at the first two rows. The sentences share almost no words ("kitten" vs "cat", "homework" vs "assignments"), yet they score high because they *mean* nearly the same thing. That's the whole point of embeddings: they capture meaning, not spelling.

One detail worth knowing: inside an LLM, every *token* gets its own embedding, as in Lesson 1. A separate **embedding model**, like the one above, gives a whole sentence one embedding. That second kind powers search and the RAG course, where we find documents by meaning.

<!-- ANIMATION: <agenticed-llm-tokens-embeddings></agenticed-llm-tokens-embeddings> -->

## The two steps together

| Step | What goes in | What comes out | In our example |
|---|---|---|---|
| Tokenize | Text | A list of token IDs | "Happy birthday, Grandma!" → 5 IDs |
| Embed | Token IDs | One list of numbers per token | Each ID → its own long list of numbers |

From here on, the model never sees your text again. It only works with these numbers.

## Try it yourself

AgenticEd AI Studio has two hands-on labs for this lesson:

- **[Text to tokens](https://agenticedacademy.com/studio/conceptlab/tokenizers/):** type anything and compare GPT-2 and o200k_base side by side. Try your own name, a message in your language, or a row of emoji.
- **[Meaning as vectors](https://agenticedacademy.com/studio/conceptlab/embeddings/):** pick two sentences and see their real similarity score, nearest neighbours and a map.

## Quick check

**1. Why do LLMs use tokens instead of whole words?**
A list of whole words could never be complete. Tokens keep common words whole and build rare words from smaller pieces, so any text can be handled.

**2. "¡Feliz cumpleaños, abuela!" took 15 tokens in GPT-2 but 8 in o200k_base. Why?**
GPT-2's tokenizer learned its pieces mostly from English text, so Spanish words get split into many small pieces. o200k_base has many more pieces for other languages.

**3. Two sentences use completely different words but score 0.55 similarity. What does that tell you?**
Embeddings capture meaning, not spelling. The sentences say nearly the same thing.

## Key words

- **Token:** a piece of text the model works with, such as a word, part of a word or a single byte
- **Tokenizer:** the tool that cuts text into tokens, with its own fixed list of pieces
- **Token ID:** the number that labels a token; it says which token it is, not what it means
- **Byte-pair encoding (BPE):** a method for learning token pieces by repeatedly gluing together the most common pairs
- **Embedding:** a list of numbers that places a token or sentence on a "meaning map"
- **Cosine similarity:** a score from -1 to 1 showing how closely two embeddings point in the same direction

## What's next

In Lesson 3, we'll follow the embeddings into the model itself. What is a neural network layer, and why did a design called the transformer change everything?
