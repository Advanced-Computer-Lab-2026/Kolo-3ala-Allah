---
name: resolve-conflicts
description: Resolve a Chronos merge conflict while preserving intended behavior and project history.
---

# Resolve merge conflicts

Inspect `git status`, the merge state, and both versions of each conflicted
file. Reconcile the actual behavior and preserve meaningful changes from each
side. Do not choose one side wholesale without checking its effects.

Regenerate API artifacts if contracts changed, run `pnpm check`, and inspect
the final diff before completing the merge. Do not rebase or force push.
