# Lesson 1: Introduction to LLMs and how they work

## A message for grandma

It's your grandma's birthday tomorrow, and you're not great with words. So you open a chatbot and type:

> Write a short birthday message for my grandma

A second later, this appears:

> Happy birthday, Grandma! Thank you for all the love, the stories and the cookies. I'm so lucky to have you. Have a wonderful day!

It feels like the AI understood you. It seems to know what grandmas are like, what a birthday message should sound like, and how long "short" is. But there's no little person inside the computer thinking about your grandma. What's really going on is a lot of maths, done very quickly, to answer one simple question over and over: *what word comes next?*

In this lesson, we'll open the box and see how that works.

## What is an LLM?

**LLM** stands for **large language model**. Let's take the name one word at a time.

- **Language:** it works with text. It reads text in and writes text out.
- **Model:** it's a program that has learned patterns, rather than one that follows hand-written rules. Nobody typed in "birthday messages should mention cake."
- **Large:** it has learned from an enormous amount of text (books, websites, articles, code) and is made of billions of adjustable numbers that store what it learned.

ChatGPT, Claude, Gemini and Llama are all built on LLMs.

Here's the surprising part. Under the hood, an LLM has one main skill: **given some text, guess what comes next.** You've seen a tiny version of this on your phone. Type "See you" and your keyboard suggests "soon" or "tomorrow". An LLM does the same thing, but it has learned from so much text that its guesses can add up to a whole email, a poem or an explanation of photosynthesis.

## Following one message through the model

Let's go back to our birthday request and watch what happens, step by step.

**1. Cut the text into tokens.** The model can't read letters the way you do. First, your message is cut into small pieces called **tokens**. A token is often a whole word, sometimes part of a word, and sometimes a single character like "!".

Our message becomes 8 tokens:

`Write` · ` a` · ` short` · ` birthday` · ` message` · ` for` · ` my` · ` grandma`

Notice that most tokens include the space in front of the word. And words aren't always kept whole: on its own, without a space in front, "grandma" is split into `grand` + `ma`, and "unbelievably" becomes `un` + `bel` + `ievably`. (These are real splits from the tokenizer used by GPT-4o. Other models cut text slightly differently.)

**2. Turn tokens into numbers.** Each token has an ID number, like a page number in a giant dictionary. " birthday" is number 17715 in that tokenizer. Then each ID is swapped for a long list of numbers called an **embedding**, which captures something about the token's meaning. Tokens that mean similar things, like "grandma" and "grandmother", get similar lists. We'll explore this properly in Lesson 2.

**3. Let the tokens look at each other.** Now the numbers flow through the model's layers, dozens of them, stacked on top of each other. In each layer, every token looks at the other tokens to work out what matters. "Short" pays attention to "message", which tells the model to keep it brief. "Grandma" changes the whole tone: warm, grateful, a little sentimental. This looking-around step is called **attention**, and it's the heart of the design that modern LLMs use, called the **transformer**.

**4. Score every possible next token.** At the end, the model gives a score to every token in its vocabulary (tens of thousands of options, or even hundreds of thousands) and turns those scores into probabilities. For the very first word of the reply, it might look something like this:

| Next token | Probability |
|---|---|
| Happy | 48% |
| Dear | 27% |
| To | 9% |
| Wishing | 6% |
| everything else | 10% |

*(These numbers are made up to show the idea. Real values depend on the model.)*

**5. Pick one, add it, and repeat.** The model picks a token, here "Happy", and adds it to the end of the text. Then it runs the whole process again, now with "Happy" included, to choose the next token: " birthday". Then ",". Then " Grandma". Token by token, the reply grows, until the model picks a special "stop" token that means "I'm done."

That's why chatbot replies appear on screen a few words at a time. The model really is writing them one piece after another.

<!-- ANIMATION: <agenticed-llm-how-it-works></agenticed-llm-how-it-works> -->

## The whole loop in one picture

| Step | What happens | In our example |
|---|---|---|
| Tokenize | Text is cut into tokens | 8 tokens, from "Write" to " grandma" |
| Embed | Each token becomes a list of numbers | " birthday" → ID 17715 → a long list of numbers |
| Attend | Tokens look at each other, layer after layer | "short" and "grandma" shape the reply |
| Predict | Every possible next token gets a probability | "Happy" is the most likely start |
| Pick and repeat | One token is chosen and added, then the loop runs again | "Happy" → " birthday" → "," → … |

Notice what's *not* in this table: there's no step where the model looks anything up on the internet or checks a fact. Everything comes from patterns it learned during training. Keep that in mind for the next section.

## What LLMs are good at, and where they slip

Because an LLM has learned patterns from so much text, it's very good at:

- **Writing and rewriting:** messages, summaries, emails, stories
- **Explaining:** turning a hard idea into simple words, or into a different language
- **Following a format:** "make it short", "use bullet points", "sound friendly"

But "guess what comes next" has some built-in weak spots:

- **It can make things up.** If the model doesn't know something, it still produces the most likely-sounding text. Ask about a book that doesn't exist and you may get a confident summary of it. This is often called **hallucination**.
- **Its knowledge stops at a date.** A model only knows what was in its training text. Anything that happened afterwards is invisible to it, unless an app gives it extra information.
- **It doesn't really count or calculate.** It writes what a correct answer usually *looks like*. Long sums or counting letters in a word can trip it up.
- **It has no memory of its own between chats.** Within one conversation, it can see the earlier messages. Start a new chat, and the model itself doesn't remember you. (Some apps add a memory feature, but that's stored outside the model.)

None of this makes LLMs useless. It just means you should check important facts, especially names, numbers and dates.

## Quick check

**1. What is the one main skill an LLM has?**
Guessing what comes next, given some text.

**2. Why do chatbot replies appear a few words at a time?**
The model writes its reply one token at a time, adding each token to the text before choosing the next.

**3. An LLM gives you a confident answer with a specific date and name. Should you trust it?**
Not without checking. LLMs produce what sounds likely, and they can make up details that look real.

## Key words

- **LLM (large language model):** a program trained on huge amounts of text to predict what comes next
- **Token:** a small piece of text, such as a word, part of a word or a punctuation mark
- **Embedding:** a list of numbers that represents a token's meaning
- **Attention:** the step where tokens look at each other to work out what matters
- **Transformer:** the model design used by modern LLMs, built from layers of attention
- **Hallucination:** when a model produces something that sounds right but isn't true

## What's next

In Lesson 2, we'll zoom in on the first two steps: tokens and embeddings. Why does "grandma" sometimes become two tokens? Why do emoji and some languages need so many more tokens than English? And how can a list of numbers capture what a word means?
