# AI coding agent implementation brief

## Objective

Implement an offline, manifest-driven four-class gatekeeper training and inference pipeline without changing the existing eight-class lesion model’s class taxonomy or training dataset.

## Required deliverables

1. CSV-schema validator for the files in [03 CSV schemas](03_CSV_SCHEMAS.md).
2. Deterministic preparation command that hashes, duplicate-checks, crops/resizes, group-splits, and writes manifests.
3. Four-class PyTorch training entry point with config, reproducible seeds, train-only augmentation, checkpointing, and test reporting.
4. TFLite export and a manifest containing real class order, preprocessing, thresholds, model hash, and measured metric references.
5. Python reference inference that verifies PyTorch/TFLite prediction agreement.
6. React Native integration that performs gatekeeper TFLite inference before lesion inference and never sends a rejected photo to the lesion model.
7. Unit/integration tests including the immutable fixture suite described in [06 evaluation](06_EVALUATION_AND_ACCEPTANCE_TESTS.md).
8. Readable reports: class counts, split/group counts, duplicate audit, annotations/disagreement rate, metrics, slice metrics, confusion matrices, and error examples.

## Non-negotiable implementation constraints

- Never derive output index from filesystem order; read `classes.csv`/manifest.
- Never split images independently when `group_id`, `subject_id`, or `session_id` indicates dependence.
- Never augment or inspect test data during tuning.
- Never merge this dataset into HAM10000/ISIC/PAD training CSVs.
- Never classify rejected images with the lesion model, even merely to compute entropy.
- Fail closed on missing model, invalid manifest/hash, unexpected tensor shape, unexpected output length, or preprocessing-version mismatch.
- Treat image paths as relative to declared dataset root; avoid hard-coded Kaggle/local absolute paths.
- Do not include raw personal/health images or credentials in source control.
- Keep exact package versions and experiment configuration with each run.

## Existing-code integration points

- Current heuristic pre-gate: `src/ml/gatekeeper.ts`.
- Existing crop contract: `src/ml/scanImage.ts`.
- Existing lesion preprocessing: `src/ml/preprocessing.ts` and `src/ml/preprocessingPolicy.ts`.
- Pipeline routing point: `src/ml/index.ts`.
- Existing offline TFLite loader pattern: `src/ml/inference.ts`.
- Existing training/export examples: `ml-training/run3/projectvarn-new.ipynb`, `ml-training/run3/export/onnx_export.py`, and `ml-training/run3/export/quantize_tflite.py`.

## Decisions the agent must not make alone

The human owner/supervisor must approve:

- consent/privacy process and permitted image sources;
- final wording shown to users;
- inclusion/exclusion of ambiguous images;
- acceptance threshold tradeoff after validation metrics;
- any claim about health, clinical performance, or fairness;
- whether CLAHE, hair removal, or segmentation has passed a controlled experiment.

## Definition of done

The system is complete only when an independently collected, locked test set demonstrates the intended routing behaviour; all artifacts reproduce from manifests; mobile inference works offline; and the UI gives a retake message rather than a lesion-risk result for normal skin, poor images, and random objects.
