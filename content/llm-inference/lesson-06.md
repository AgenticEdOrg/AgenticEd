## Lesson 6: Quantization

Module 5 showed that weight memory is the number of parameters multiplied by the bytes per parameter. The parameter count is fixed once a model has been chosen, but the number of bytes is not. Quantization stores each weight with fewer bits, so the same model needs less memory and less data has to be read for every token.

The saving has a price. A format with fewer bits can represent fewer distinct values, so each weight is replaced by a nearby one. This lesson calculates the resulting error by hand, and the companion notebook measures its effect on the predictions of GPT-2.

**Reading time:** about 20 minutes

**Companion notebook:** [`labs/llm_inference_06_quantization.ipynb`](../../labs/llm_inference_06_quantization.ipynb)

### Learning objectives

After this lesson, you will be able to:

- Compare the number formats FP32, FP16, BF16, INT8 and INT4.
- Quantize a weight with a scale factor and a zero-point, and calculate the rounding error.
- Explain why one unusually large weight reduces the precision of all the others.
- Distinguish quantization per tensor, per channel and per group.
- Choose a precision for a deployment by weighing memory, latency and quality.

### The model used in this lesson

| Property | Value |
| --- | --- |
| Model | `openai-community/gpt2` |
| Parameters | 124,439,808 |
| Weights in FP32 | 497.8 MB |
| Weights in INT8 | 124.4 MB, plus scale factors |
| Weights in INT4 | 62.2 MB, plus scale factors |

### 1. How computers store a weight

A **floating-point** format divides its bits into three parts: a sign, an **exponent** that sets the magnitude, and a **mantissa** that sets the digits. Floating-point numbers are therefore dense near zero and sparse for large values. An integer format has no exponent, and its values are evenly spaced.

| Format | Bits | Structure | Distinct values |
| --- | --- | --- | --- |
| FP32 | 32 | 1 sign, 8 exponent, 23 mantissa | About 4.3 billion |
| FP16 | 16 | 1 sign, 5 exponent, 10 mantissa | 65,536 patterns |
| BF16 | 16 | 1 sign, 8 exponent, 7 mantissa | 65,536 patterns |
| INT8 | 8 | Integer | 256 |
| INT4 | 4 | Integer | 16 |

Models are commonly trained and published in FP32 or **BF16**, a 16-bit format with the same range as FP32 and fewer digits. Converting to FP16 or BF16 is usually called half precision. Converting to an integer format is called **quantization**, because it maps a continuous range to a small set of levels.

### 2. The scale factor and the zero-point

An integer from −127 to 127 cannot represent a weight of 0.30 directly. Quantization therefore stores a second number, the **scale factor** *s*, which is the distance between two neighbouring levels. The weight is divided by the scale factor and rounded to the nearest integer:

> *q* = round(*x* / *s*) + *z*

The integer *z* is the **zero-point**, the level that represents the value 0. To use the weight, the inference engine reverses the calculation, which is called **dequantization**:

> *x̂* = *s* × (*q* − *z*)

The result *x̂* is close to the original weight but rarely equal to it. The difference |*x̂* − *x*| is the **rounding error**. Because each weight moves to the nearest level, the error is at most half the distance between two levels, *s* / 2.

### 3. Symmetric and asymmetric quantization

The two common schemes differ in how they choose the range of levels.

- **Symmetric quantization** centres the levels on zero, so *z* = 0. The scale factor is the largest absolute weight divided by the largest level: *s* = max|*x*| / 127 for INT8 and max|*x*| / 7 for INT4.
- **Asymmetric quantization** fits the levels to the range from the smallest to the largest weight. The scale factor is *s* = (max − min) / 255 for INT8 and (max − min) / 15 for INT4, and the zero-point is no longer zero.

Asymmetric quantization uses all levels when the values are not centred on zero. Symmetric quantization is simpler to compute, because the zero-point disappears from every calculation. The weights of a language model are usually centred close to zero, so symmetric quantization is common for weights.

### 4. Outliers and granularity

The scale factor depends on the largest weight in the group. A single large value, called an **outlier**, stretches the range and moves all levels further apart. Every other weight in the group then has a larger rounding error, although its own value has not changed.

The remedy is to use more than one scale factor. The **granularity** of a scheme states how many weights share one:

| Granularity | Weights that share a scale factor | Effect |
| --- | --- | --- |
| Per tensor | The complete weight matrix | Smallest overhead, most affected by outliers |
| Per channel | One row or column of the matrix | An outlier affects only its own channel |
| Per group | A block of, for example, 32 or 128 weights | Highest accuracy, more scale factors to store |

The extra scale factors have a cost. Suppose that INT4 weights are stored in groups of 32, each with one FP16 scale factor. Each group needs 16 bytes for the weights and 2 bytes for the scale factor, which is 4.5 bits per weight. For GPT-2 this gives 70.0 MB instead of 62.2 MB.

### 5. Quantization methods

All methods use the arithmetic described above. They differ in how they reduce the effect of rounding on the output of the model.

| Method | Approach |
| --- | --- |
| Rounding to the nearest level | Quantizes each weight independently; needs no data |
| LLM.int8() | Stores most values in INT8 and handles outliers separately in FP16 |
| GPTQ | Quantizes one layer at a time and adjusts the remaining weights to compensate for each error |
| AWQ | Uses sample text to find the weights that matter most and rescales them before quantization |
| Quantization-aware training | Simulates rounding during training, so the model learns to tolerate it |

The first four are forms of **post-training quantization**, which converts a finished model without training it again. GPTQ and AWQ need a small amount of sample text, called **calibration data**. Quantization-aware training usually gives the best quality at low precision, but it requires a training run.

### 6. Effects on memory, latency and quality

**Memory** is the predictable effect. INT8 halves the size of FP16 weights, and INT4 halves it again. The KV cache is not affected, because it is stored separately and usually remains in FP16.

**Latency** often improves during decoding. Each decode pass reads all the weights from memory, so fewer bytes can mean less waiting. The improvement is not guaranteed. The hardware must support the format efficiently, and dequantization adds work.

**Quality** must be measured. A common general measure is **perplexity**, the exponential of the cross-entropy loss from Module 2. A lower value means that the model predicts the text better. Perplexity can hide a loss in a specific skill, such as arithmetic, so a deployment should also be tested on its own task.

### Worked example: four weights in INT8 and INT4

The following steps quantize four illustrative weights: 0.30, −0.72, 0.05 and 0.91. The microscope below shows the same calculation for a grid of twelve weights. Dragging the selected weight changes its own level, and it also changes the scale factor of the whole grid when it becomes the largest value.

*\[Interactive microscope goes here: `<agenticed-inf-precision-microscope>`\]*

#### Step 1: Find the scale factors

The largest absolute value is 0.91. With symmetric quantization:

- INT8: *s* = 0.91 / 127 = 0.007165
- INT4: *s* = 0.91 / 7 = 0.13

The levels of INT4 are about 18 times further apart than those of INT8.

#### Step 2: Quantize to INT8

| Weight *x* | Level *q* | Restored value *x̂* | Rounding error |
| --- | --- | --- | --- |
| 0.30 | 42 | 0.300945 | 0.000945 |
| −0.72 | −100 | −0.716535 | 0.003465 |
| 0.05 | 7 | 0.050157 | 0.000157 |
| 0.91 | 127 | 0.910000 | 0.000000 |

Every error is below the limit of *s* / 2 = 0.003583.

#### Step 3: Quantize to INT4

| Weight *x* | Level *q* | Restored value *x̂* | Rounding error |
| --- | --- | --- | --- |
| 0.30 | 2 | 0.260000 | 0.040000 |
| −0.72 | −6 | −0.780000 | 0.060000 |
| 0.05 | 0 | 0.000000 | 0.050000 |
| 0.91 | 7 | 0.910000 | 0.000000 |

The limit is now *s* / 2 = 0.065. The weight 0.05 is rounded to zero, so its contribution disappears completely. For comparison, FP16 stores 0.30 as 0.300049, an error of only 0.000049.

#### Step 4: Try asymmetric INT4

The range from −0.72 to 0.91 is divided into 15 steps of *s* = 1.63 / 15 = 0.108667, and the zero-point is *z* = 7. The weight 0.30 is stored as level 10 and restored as 0.326, an error of 0.026. The levels are closer together than in the symmetric scheme, because none of them is spent on values below −0.72.

### Changing one input: adding an outlier

Suppose that a fifth weight of 3.64 joins the group, and symmetric INT4 is used again. The scale factor becomes 3.64 / 7 = 0.52, four times its previous value.

| Weight | Without the outlier | With the outlier |
| --- | --- | --- |
| 0.30 | 0.26 | 0.52 |
| −0.72 | −0.78 | −0.52 |
| 0.05 | 0.00 | 0.00 |

The three weights have not changed, but two of them are now restored much less accurately. If the outlier had its own scale factor, the others would keep their earlier precision. This is the reason for per-channel and per-group quantization.

### Consequences for deployment

- **Start from the constraint.** If the model fits in FP16 and meets its latency target, quantization is optional.
- **Prefer the highest precision that fits.** INT8 usually changes the output less than INT4. INT4 is justified when the memory saving is needed.
- **Measure on the real task.** Compare the quantized model with the original on the same test set before release.
- **Count the complete budget.** Smaller weights leave room for a larger KV cache, which allows more or longer requests.

Quantization reduces the memory of the weights. The KV cache remains, and it grows with every request. Module 7 explains how inference engines store it without waste.

### Recap

- **Quantization** maps weights to a small set of evenly spaced levels. It stores an integer for each weight and a **scale factor** for each group.
- The **rounding error** is at most half the distance between two levels. In the worked example, INT4 errors reach 0.06, and INT8 errors stay below 0.004.
- An **outlier** increases the scale factor and the error of every weight that shares it. Finer **granularity** limits this effect.
- INT4 weights with one FP16 scale factor per 32 weights need 4.5 bits per weight, not 4.
- Memory savings can be calculated. Latency and quality must be measured.

### Key terms

| Term | Definition |
| --- | --- |
| Quantization | Storing values with fewer bits by mapping them to a small set of levels |
| BF16 | A 16-bit floating-point format with the range of FP32 and fewer digits |
| Mantissa | The part of a floating-point number that holds its digits |
| Scale factor | The distance between two neighbouring quantization levels |
| Zero-point | The integer level that represents the value 0 |
| Dequantization | Converting a stored level back to an approximate value |
| Rounding error | The absolute difference between the original and the restored value |
| Symmetric quantization | A scheme whose levels are centred on zero, so the zero-point is 0 |
| Asymmetric quantization | A scheme whose levels cover the range from the smallest to the largest value |
| Outlier | A value much larger than the others in its group |
| Granularity | The number of weights that share one scale factor |
| Post-training quantization | Quantization of a finished model without further training |
| Calibration data | Sample text used to choose quantization settings |
| Perplexity | The exponential of the cross-entropy loss; lower means better prediction |

## Sources

- Jacob et al., [*Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference*](https://arxiv.org/abs/1712.05877) (2017): the scale factor, the zero-point and quantization-aware training.
- Gholami et al., [*A Survey of Quantization Methods for Efficient Neural Network Inference*](https://arxiv.org/abs/2103.13630) (2021): symmetric and asymmetric schemes, and granularity.
- Dettmers et al., [*LLM.int8(): 8-bit Matrix Multiplication for Transformers at Scale*](https://arxiv.org/abs/2208.07339) (2022): outliers in language models.
- Frantar et al., [*GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers*](https://arxiv.org/abs/2210.17323) (2022): layer-by-layer quantization with error compensation.
- Lin et al., [*AWQ: Activation-aware Weight Quantization for LLM Compression and Acceleration*](https://arxiv.org/abs/2306.00978) (2023): protecting the most important weights.
- [Quantization (Hugging Face Optimum documentation)](https://huggingface.co/docs/optimum/concept_guides/quantization): a practical introduction to the arithmetic.
- Worked-example values: calculated by hand for four illustrative weights and reproduced in `labs/llm_inference_06_quantization.ipynb`.
