## Lesson 2: Training and Inference

Lesson 1 introduced training and inference as two phases in the life of a language model. Both phases run the same network on the same kind of input. They differ in what happens after the network produces its output, and in what the computer must hold in memory while it works.

This lesson runs GPT-2 once in each mode and compares the results. It reports the loss, the shape of the logits and whether gradients were allocated. The companion notebook repeats each measurement so that you can check it yourself.

**Reading time:** about 15 minutes

**Companion notebook:** [`labs/llm_inference_02_training_vs_inference.ipynb`](../../labs/llm_inference_02_training_vs_inference.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Explain why the weights change during training and stay frozen during inference.
- List the four stages of a training step: forward pass, loss, backward pass and weight update.
- Identify which memory buffers training requires and which of them inference omits.
- Distinguish `model.eval()`, which changes how dropout layers behave, from `torch.no_grad()`, which disables gradient tracking.
- Predict what happens to the trainable parameter count and to the backward pass when `requires_grad` is set to `False`.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model | `openai-community/gpt2` |
| Total parameters | 124,439,808 |
| Trainable parameters (default) | 124,439,808 |
| Prompt | `"Write a birthday wish for my friend"` |
| Input shape | `input_ids` has shape `(1, 7)`: one sequence of seven tokens |

A parameter is **trainable** when PyTorch is allowed to compute a gradient for it. A model loaded from Hugging Face is trainable by default, so the two counts in the table are equal. Loading a model for inference does not change this. The program must switch gradient tracking off explicitly.

### 1. Weight updates and frozen weights

Training is a loop of **training steps**. Each step measures how well the current weights predict a batch of text, then changes the weights to reduce the error. After many steps, the weights encode the patterns of the training data. The output of training is the set of weights itself.

Inference starts where training ends. It loads the finished weights and reads them to compute an output. No stage of inference writes to the weights, so they are frozen: the model gives the same logits for the same input before and after serving any number of requests.

| | Training step | Inference request |
| --- | --- | --- |
| Input | Text whose next tokens are known | A prompt whose continuation is unknown |
| Computation | Forward pass, loss, backward pass, weight update | Forward pass only |
| Weights | Read, then written | Read only |
| Result | Slightly different weights | Logits, from which the next token is chosen |

### 2. The forward pass and the loss

Both modes begin with a forward pass, which turns token IDs into logits. For the seven-token prompt, the logits have shape `(1, 7, 50257)`: one score for each vocabulary token at each of the seven positions. Inference uses the logits at the last position to choose the next token.

Training uses the logits differently. The training text already contains the correct next token at every position except the last. The **loss** is a single number that measures how far the predictions are from those correct tokens. Language models use the **cross-entropy loss**: the average of −log(*p*), where *p* is the probability the model assigned to the correct next token.

A lower loss means that the model assigned higher probability to the text that actually followed. A seven-token sequence supplies six predictions to score, because the seventh token has no successor in the text. During inference there is no correct answer to compare with, so there is no loss.

### 3. The backward pass and the weight update

The loss states how large the error is, but not how to reduce it. The **backward pass** supplies that information. It works from the loss back to the first layer and computes a **gradient** for every trainable parameter. A gradient states how the loss would change if that parameter increased slightly.

PyTorch runs the backward pass when the program calls `loss.backward()`. To make this possible, it records each operation of the forward pass in a structure called the **autograd graph**. The backward pass follows this record in reverse order.

The backward pass does not change the weights. That is the task of the **optimizer**, which reads the gradients and adjusts each parameter by a small amount in the direction that reduces the loss. In PyTorch, this happens when the program calls `optimizer.step()`. The gradients are then cleared, and the next training step begins.

### 4. Memory in training and in inference

The additional stages of training require additional memory. The table lists the main buffers.

| Buffer | Training | Inference |
| --- | --- | --- |
| Weights | Held; written at each update | Held; read only |
| **Activations** (the outputs of each layer) | Many are saved until the backward pass has used them | Released as soon as later layers no longer need them |
| Gradients | One value per trainable parameter | Not allocated |
| **Optimizer state** | Depends on the optimizer; Adam keeps two values per trainable parameter | Not allocated |

Two of these buffers grow with the size of the model. When all of GPT-2 is trainable, the gradients add 124,439,808 values, as many as the weights themselves. The Adam optimizer adds twice that number again. The saved activations grow instead with the batch size and the sequence length.

Inference holds the weights and a small working set of activations. This is the main reason that a model can be served on hardware that could not train it. Inference does introduce one buffer of its own, the KV cache, which Module 3 explains. Module 5 calculates how much GPU memory each component requires.

### 5. Two separate switches: `model.eval()` and `torch.no_grad()`

PyTorch does not have a single inference switch. It has two independent settings, and a program that serves a model needs both.

- **`model.eval()`** changes how certain layers behave. **Dropout** layers set a random fraction of activations to zero during training, which reduces overfitting. In evaluation mode they pass every activation through unchanged, so repeated runs give the same logits. `model.train()` restores the training behaviour.
- **`torch.no_grad()`** changes what PyTorch records. Inside a `with torch.no_grad():` block, no autograd graph is built and no activations are saved for a backward pass. As a result, no gradients can be computed or allocated.

Neither setting replaces the other. The table shows what each combination does to a forward pass.

| Model mode | Gradient tracking | Dropout | Autograd graph | Typical use |
| --- | --- | --- | --- | --- |
| `model.train()` | On (default) | Active | Recorded | Training |
| `model.eval()` | On (default) | Inactive | Recorded | Correct logits, but memory is spent on a graph that is never used |
| `model.train()` | Off, `torch.no_grad()` | Active | Not recorded | Usually a mistake: the logits vary at random |
| `model.eval()` | Off, `torch.no_grad()` | Inactive | Not recorded | Inference |

The second row describes a common error. The program calls `model.eval()`, observes correct output, and assumes that gradient tracking is off. The output is correct, but each forward pass still saves activations for a backward pass that never happens.

### Worked example: GPT-2 in both modes

The following steps run `openai-community/gpt2` on the prompt *"Write a birthday wish for my friend"*, first in training mode and then in inference mode. All reported values come from a run in Google Colab. The interactive switchboard applies the same PyTorch settings to a simulated server that has run out of memory.

*\[Interactive diagram goes here: `<agenticed-inf-training-vs-inference>`\]*

#### Step 1: Count the parameters

Summing the size of every parameter tensor gives 124,439,808 values. Counting only the tensors with `requires_grad=True` gives the same number, 124,439,808. Every parameter of the freshly loaded model is trainable.

#### Step 2: Run the forward pass and compute the loss in training mode

The program calls `model.train()` and passes the token IDs as both the input and the labels. The model shifts the labels by one position internally, so each position is scored against the token that follows it. The loss is **4.7544**.

Dropout is active in training mode, and it removes activations at random. The loss therefore differs from run to run unless the random seed is fixed. A repeated run is not expected to match 4.7544 exactly.

#### Step 3: Run the backward pass

The program calls `loss.backward()`. Before the call, the `grad` attribute of each parameter is `None`. After it, gradients are allocated: **True**. Every trainable parameter now has a gradient tensor of its own shape.

The weights have not changed at this point. They would change only when an optimizer applied the gradients.

#### Step 4: Run the forward pass in inference mode

The program clears the gradients, calls `model.eval()`, and runs the forward pass inside `with torch.no_grad():`. The logits have shape `(1, 7, 50257)`. Gradients allocated: **False**.

Clearing the gradients first is necessary for a fair check. Gradient tensors from an earlier backward pass remain in memory until the program removes them. Neither `model.eval()` nor `torch.no_grad()` deletes them.

#### Step 5: Compare the two runs

| | Training mode | Inference mode |
| --- | --- | --- |
| Calls | `model.train()`, `loss.backward()` | `model.eval()`, `with torch.no_grad():` |
| Stages run | Forward pass, loss, backward pass | Forward pass |
| Output | Loss: 4.7544 | Logits: shape `(1, 7, 50257)` |
| Gradients allocated | True | False |
| Dropout | Active | Inactive |

The forward pass is common to both columns. Everything else in the training column exists to change the weights, and inference omits it.

### Changing one input: `requires_grad=False`

The previous steps switched gradient tracking off for a block of code. It can also be switched off for individual parameters. This experiment keeps the model and prompt and changes one property: it sets `requires_grad = False` on every parameter.

The total number of parameters remains 124,439,808, because no weight has been removed. The number of trainable parameters falls to 0. The forward pass and the loss still work, because neither depends on gradients. Calling `loss.backward()` now raises a `RuntimeError`, because the loss is not connected to any parameter that requires a gradient.

The two methods suit different tasks. `torch.no_grad()` applies to every operation inside a block and suits inference. `requires_grad=False` applies to chosen parameters and suits **fine-tuning**, in which some layers are frozen while others continue to train. The notebook exercise uses the second method to train only the last block of GPT-2.

### Consequences for deployment

A deployed model runs the forward pass and nothing else. Three practical consequences follow:

- **Memory:** the server needs room for the weights and for working memory, but not for gradients or optimizer state.
- **Consistency:** with dropout inactive, randomness in the output comes only from the decoding strategy, such as temperature sampling.
- **Learning:** requests do not improve the model. New behaviour requires a new training run, or additional text in the prompt.

The next question is what the forward pass itself costs. During inference it runs once for the whole prompt and then once for every generated token. Module 3 examines these two phases.

### Recap

- A **training step** has four stages: forward pass, **loss**, **backward pass** and weight update. An inference request runs only the forward pass.
- `loss.backward()` computes **gradients**; `optimizer.step()` changes the weights.
- Training holds saved **activations**, gradients and **optimizer state** in addition to the weights. Inference omits all three.
- **`model.eval()`** switches dropout layers to inference behaviour. **`torch.no_grad()`** disables autograd tracking and gradient allocation. Inference needs both.
- For GPT-2, the training run gave a loss of 4.7544 with gradients allocated; the inference run gave logits of shape `(1, 7, 50257)` with none.

### Key terms

| Term | Definition |
| --- | --- |
| Training step | One cycle of forward pass, loss, backward pass and weight update |
| Trainable parameter | A parameter for which PyTorch computes a gradient; `requires_grad` is `True` |
| Loss | A single number that measures the error of the model's predictions |
| Cross-entropy loss | The average of −log(p), where p is the probability assigned to the correct next token |
| Backward pass | The computation of gradients from the loss back to the first layer |
| Gradient | The rate at which the loss changes as one parameter increases |
| Autograd graph | PyTorch's record of the forward pass, used to compute gradients |
| Optimizer | The algorithm that uses gradients to update the weights |
| Optimizer state | Values that an optimizer keeps between steps; Adam keeps two per trainable parameter |
| Activations | The intermediate outputs of a model's layers |
| Dropout | A training technique that sets a random fraction of activations to zero |
| `model.train()` | Selects training behaviour for layers such as dropout |
| `model.eval()` | Selects inference behaviour for layers such as dropout; does not disable gradient tracking |
| `torch.no_grad()` | Disables autograd tracking and gradient allocation inside a block of code |
| `requires_grad` | The property that marks a parameter as trainable or frozen |
| Fine-tuning | Further training of an already trained model, often with some layers frozen |

## Sources

- [Autograd mechanics (PyTorch documentation)](https://docs.pytorch.org/docs/stable/notes/autograd.html): the autograd graph, no-grad mode, and why evaluation mode is a separate setting.
- [torch.no_grad (PyTorch documentation)](https://docs.pytorch.org/docs/stable/generated/torch.no_grad.html): disabling gradient calculation to reduce memory use.
- [GPT-2 (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/model_doc/gpt2): labels are shifted inside the model; default dropout settings.
- [GPU memory usage (Hugging Face Transformers documentation)](https://huggingface.co/docs/transformers/model_memory_anatomy): weights, activations, gradients and optimizer state during training.
- Srivastava et al., [*Dropout: A Simple Way to Prevent Neural Networks from Overfitting*](https://jmlr.org/papers/v15/srivastava14a.html) (JMLR, 2014): the dropout method.
- Worked-example values: `openai-community/gpt2`, run in Google Colab and reproduced in `labs/llm_inference_02_training_vs_inference.ipynb`.
