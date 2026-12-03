# Studio unit tests

softmax.test.mts uses Node's built-in test runner and native TypeScript stripping.
Run `npm.cmd run test:studio`. It covers analytic/reference values, shift and
permutation invariance, numerical bounds, invalid inputs/results and registry
contracts. Use independent expected values for later scientific engines too.
