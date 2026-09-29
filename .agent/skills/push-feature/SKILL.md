---
name: push-feature
description: Prepare, commit, and push completed Chronos feature work when asked to publish it.
---

# Push a feature

Inspect `git status` and the diff before staging. If currently on `main`, create
a short `codex/<feature>` branch without discarding working changes. Keep
unrelated changes out of the commit. Run the relevant checks, make a meaningful
commit, and push the feature branch when the user asks to publish it.

Never force push, rebase a shared branch, or merge unreviewed work into `main`.
If the branch or remote state is unexpected, inspect it before proceeding.
