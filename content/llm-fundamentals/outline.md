# LLM Fundamentals Course Outline

Type "Write a short birthday message for my grandma" into a chatbot and, a second later, a warm little message appears. It feels like the AI understood you and thought about your grandma. What actually happened is stranger and more interesting: the model turned your words into numbers, ran them through millions of small calculations, and picked the next word, then the next, then the next, one at a time.

This course explains how that works, without the hype and without heavy maths. We'll follow that one birthday message through the whole journey, from the moment you press Enter to the moment the reply appears. Along the way you'll find animations, interactive diagrams, short quizzes and small coding exercises.

## Module 1: Introduction to LLMs
**What a large language model is, and what it isn't.**

A large language model (LLM) is a program that has read a huge amount of text and learned one main skill: guessing what comes next. That simple skill, done extremely well, is enough to write emails, explain homework and answer questions. It is also why an LLM can sound confident while being completely wrong.

You'll learn to:
- Explain what an LLM is in one sentence
- Describe the basic journey from your message to the model's reply
- Spot what LLMs are good at, and where they tend to make things up

## Module 2: Tokenization and embeddings
**How words become numbers a model can work with.**

A model can't read letters. First, your message is cut into small pieces called tokens. "Birthday" might be one token, while a rare word might be split into three. Then each token is turned into a long list of numbers, called an embedding, so that words with similar meanings end up close together, like "grandma" and "grandmother".

You'll learn to:
- Show how a sentence is split into tokens, and why emoji and other languages often need more of them
- Explain what an embedding is, using the idea of points on a map
- Explain why token counts matter for cost and length limits

## Module 3: Neural networks and transformers
**The machine inside the model.**

Underneath, an LLM is a neural network: many layers of simple calculations stacked on top of each other. Each layer takes in numbers, mixes them a little, and passes them on. Modern LLMs use a design called the transformer, introduced in 2017, which made it possible to train on far more text than before.

You'll learn to:
- Explain what a neural network layer does, without equations
- Name the main parts of a transformer and the order they come in
- Explain why the transformer design made today's LLMs possible

## Module 4: Self-attention and multi-head attention
**How the model works out which words matter to each other.**

In "The trophy didn't fit in the suitcase because it was too big", what does "it" mean? You know it's the trophy. Self-attention is how the model works that out: every word looks at every other word and decides how much to pay attention to it. Multi-head attention does this several times at once, so one "head" can track grammar while another tracks meaning.

You'll learn to:
- Explain self-attention with a simple example
- Follow the query, key and value idea step by step
- Explain why using several attention heads helps

## Module 5: LLM training fundamentals
**How a model learns from text.**

Training is a guessing game played billions of times. The model reads a piece of text, guesses the next token, checks the real answer, and adjusts its numbers slightly to guess better next time. After this first stage, called pre-training, models are usually trained further on examples of good conversations so they become helpful assistants.

You'll learn to:
- Describe pre-training as next-token guessing with feedback
- Explain loss and learning in plain words
- Tell the difference between pre-training and fine-tuning

## Module 6: Next-token prediction and text generation
**How a reply gets written, one piece at a time.**

When the model answers your birthday request, it doesn't plan the whole message first. It predicts one token, adds it to the text, then predicts the next one, over and over until it decides to stop. Every reply you've ever seen from a chatbot was written this way.

You'll learn to:
- Explain how a model turns scores into a chosen next token
- Follow the loop that builds a full reply
- Explain why replies appear word by word on screen

## Module 7: Sampling techniques and context windows
**Why the same question can get different answers, and why models forget.**

Ask for a birthday message twice and you'll probably get two different ones. That's because the model doesn't always pick the most likely next token. Settings like temperature, top-k and top-p decide how adventurous it is allowed to be. Every model also has a context window: a limit on how much text it can look at once. Go past it, and the oldest part of the conversation is left out.

You'll learn to:
- Explain what temperature, top-k and top-p change
- Choose sensible settings for creative writing versus factual answers
- Explain what a context window is and what happens when it fills up

## Module 8: Working with open-source LLMs
**Running and using a model yourself.**

Some companies publish their model's trained weights so anyone can download them. These open models, such as Llama, Mistral, Qwen and Gemma, can run on your own computer or server, keep your data private, and be changed for your needs. Each one comes with its own licence, so "open" doesn't always mean "use however you like".

You'll learn to:
- Find and compare open models on sites such as Hugging Face
- Run a small model on your own computer
- Read a model's size and licence and decide if it fits your project
