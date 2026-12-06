# Project Varna gatekeeper dataset and model specification

## Purpose

This folder specifies a new **offline image gatekeeper** that runs before the existing eight-class lesion-risk model. It is a dataset/model specification for an AI coding agent and the person collecting data.

The gatekeeper must decide whether an image is suitable to send to the lesion model. It does **not** diagnose cancer and does **not** classify lesion type.

## Required decision flow

```text
camera capture
  → gatekeeper TFLite model (4 action classes)
    → valid_lesion_photo       → existing eight-class lesion model
    → skin_no_visible_lesion   → stop; ask user to centre a visible lesion
    → non_skin                 → stop; ask for a skin-lesion photo
    → poor_quality             → stop; ask for a clearer, better-framed photo
```

The existing model has no healthy-skin/unknown class. It must never receive the final three outcomes.

## Documents

- [00 requirements and outputs](00_REQUIREMENTS_AND_OUTPUTS.md) — model scope, stable class order, input/output contract, decision policy.
- [01 collection protocol](01_DATA_COLLECTION_PROTOCOL.md) — exactly what to capture, conditions, quotas, privacy, directory layout.
- [02 labels and annotation](02_LABELING_GUIDELINES.md) — primary labels, tie-breaking, quality attributes, examples and review rules.
- [03 CSV schemas](03_CSV_SCHEMAS.md) — canonical machine-readable files and every field.
- [04 data preparation and splits](04_DATA_PREPARATION_AND_SPLITS.md) — preprocessing parity, deduplication, grouped splits, augmentation.
- [05 training integration](05_TRAINING_AND_MOBILE_INTEGRATION.md) — training requirements and React Native/TFLite integration boundaries.
- [06 evaluation and acceptance tests](06_EVALUATION_AND_ACCEPTANCE_TESTS.md) — metrics, slice reporting, holdout protocol, release gates.
- [07 agent implementation brief](07_AI_AGENT_IMPLEMENTATION_BRIEF.md) — concrete deliverables and non-negotiable constraints.
- [Friend data-collection guide](DATA_COLLECTION_GUIDE.txt) — plain-language instructions, spreadsheet example, and photo targets for helpers.

## Source context

The current heuristic gatekeeper in `src/ml/gatekeeper.ts` only uses colour coverage, image variance and Canny edge density before it calls the lesion model. The new model replaces that semantic decision, but simple blur/exposure checks may remain as a cheap supplementary layer.

This specification intentionally does not require cancer diagnoses, pathology labels, or inclusion in `ml-training/run3/projectvarn-new.ipynb`. Keep this dataset and its training pipeline separate from the HAM10000/ISIC/PAD lesion-classification pool.
