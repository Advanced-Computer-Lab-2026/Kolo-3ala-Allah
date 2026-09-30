---
name: test-project
description: Run Chronos checks when validating a feature or investigating a test failure.
---

# Test Chronos

Run `pnpm check` from the repository root for a complete validation. Use
`pnpm test:all` when the request is only to run tests. Run focused app tests
first when diagnosing a failure.

Report the command, result, and any checks that did not run. A suite with no
tests is not evidence of feature correctness. When a feature changes a domain
rule or concurrent write, validate the relevant behavior rather than relying
only on type checking or a build.
