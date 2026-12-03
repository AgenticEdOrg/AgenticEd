# Experiment core

src/index.ts owns deterministic softmax and runtime Zod contracts. Inputs are
exactly three finite numbers between -20 and 20. Scores, normalized probabilities
and intermediate values are dimensionless; temperature is fixed at one.

softmax accepts unknown input, validates it, subtracts the maximum, calculates
exponentials and normalizes. Results validate probability bounds and sums. No
DOM, network, randomness or credentials. Tests use analytic cases and independent
constants. Evidence classification is distinct from execution location.

Metadata schemas are shared; new experiment parameter/result schemas are added
as their tasks are implemented. Do not force future experiments into the current
softmax shape. See docs/studio/EXPERIMENT_REGISTRY.md.
