# Instructions for a coding agent receiving this handoff

## Objective

Help a teammate add the extracted ML source and aggregate reports to the existing Project Varna GitHub repository. The owner has authorized preparing the transfer package. This file does not itself authorize a future agent to push, publish releases, merge or change app behavior; follow the receiving user's instructions.

## Read first

1. The target repository's `AGENTS.md` and applicable contribution instructions.
2. This package's `README.md` and `HOW_TO_PUSH_TO_GITHUB.md`.
3. `run3/RUN3_SETUP.md`, `run3/RESTORATION.json` and `run3-artifacts/README.md` for source/checkpoint limits.

## Facts to preserve

- `run3/` contains the maintained original training package.
- `experiments/run3-retrain-v1/` contains downloaded evidence of a distinct retraining experiment.
- The two `best.pth` files are separate versions. Keep their paths and identities distinct.
- The executed retraining notebook differs from the maintained notebook in split/deduplication logic, class weighting, training-loop details and export/evaluation procedures. Do not silently substitute one notebook for the other.
- The exact Kaggle source attachment is not in the downloaded results. Do not claim imported Kaggle modules exactly match local source without evidence.
- Kaggle paths need configuration on another machine/session. An installed-package snapshot is not a guaranteed portable environment lockfile.
- `README-original.md`, restoration records and original source documentation retain historical statements. New combined-package context is in the top-level README; do not mistake older statements about removed results for the contents of this handoff.
- `future-work/` and `gatekeeper-docs/` contain plans. Do not describe them as implemented features.
- The research threshold is 0.535; the current app threshold is 0.575. No app replacement is included in this task.

## Repository procedure

Use an existing clone or clone the existing remote. Inspect `git status`, remotes and branch before changes. Preserve unrelated work. Use a branch, merge the extracted `ml-training/` folder carefully, include its `.gitignore`, and review the staged diff before committing. Do not initialize a nested Git repository, force-push, overwrite an existing release/tag or use `git add -f` to bypass exclusions by default.

Normal source commits include code, setup docs, requirements, tests, notebooks after output review, aggregate JSON reports and manifests. Large binaries go to explicitly authorized Release assets or a separately chosen Git LFS workflow. Dataset metadata, patient/lesion identifiers and image-containing plots stay local by default. Inspect the notebook outputs as well as file names before public publication. Clear only the publication copy's outputs when needed; preserve the original executed notebook in the transfer archive.

No GPU run is necessary just to publish these files. Do not retrain, install a large ML environment, change model behavior, tune a threshold or replace mobile assets as part of the source handoff. Focused source/file checks are sufficient for a packaging-only task; report their actual scope.

## Integrity

`HANDOFF_MANIFEST.json` records paths, byte sizes and SHA-256 hashes for all ZIP entries except itself. Verify it before changing the extracted files if needed. A separate `.zip.sha256` file verifies the outer archive. Hashes establish matching bytes, not model correctness, dataset permission, historical authenticity or clinical validity.

The packaging process copies existing files and adds these guides plus `.gitignore`. Original source/notebook/model files are not modified. Do not claim that this package is a tested end-to-end environment.

## Suggested final report after an authorized publication task

Report the repository, branch/commit or PR URL, which source files were added, which binaries were kept out of Git, any release/download URLs actually created, and the checks performed. State any publication that remains undone. Never invent a successful push, release, inference run or source-parity result.
