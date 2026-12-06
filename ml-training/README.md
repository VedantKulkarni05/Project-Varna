# ProjectVarna ML handoff — start here

This package brings together the Run 3 source code and the downloaded Run 3 Retrain v1 experiment. Prepared December 6, 2026.

**Send the ZIP to your teammate. They extract it, read this file, and follow [HOW_TO_PUSH_TO_GITHUB.md](HOW_TO_PUSH_TO_GITHUB.md). Push the extracted source files to GitHub; use Release assets for the trained model binaries.**

## What the words mean

- **Source code** is the Python code and notebooks that define the model and training process.
- **Checkpoint** is a saved training file containing learned weights and other training information. Here it is named `best.pth`.
- **Export** is a converted model for inference, such as ONNX or TFLite.
- **Results** are the recorded measurements, predictions, plots and training history.
- **GitHub repository** stores readable source code and its change history.
- **GitHub Release** attaches downloadable model files to a named version of that repository.

## Why there are two versions

`run3/` is the maintained source package from the original Project Varna project. `experiments/run3-retrain-v1/` is the newer downloaded Kaggle experiment. They belong in the same handoff, in separate folders.

The original checkpoint and retrained checkpoint are different files. Both are called `best.pth`, but their folder names tell you which is which. Do not overwrite one with the other.

The retraining notebook contains changes absent from the maintained notebook: cross-dataset deduplication and corrected splits, training-only class weights, gradient accumulation/scheduler fixes, and revised evaluation/export cells. Retain both notebooks. The downloaded results do not include the exact Python source attachment used in Kaggle, so its imported modules have not been proven identical to the local `run3/` modules. This package preserves the evidence available; it is not a promise of exact training reproducibility.

## Folder map

| Path | What it contains | Default GitHub destination |
|---|---|---|
| `run3/model/` | Model architecture, class order, attention, pooling and losses | Git repository |
| `run3/preprocessing/` | Image augmentation and research preprocessing utilities | Git repository |
| `run3/training/` | Split logic, sampler/training helpers, callbacks and fairness metrics | Git repository |
| `run3/explainability/` | Grad-CAM and explanation helpers | Git repository |
| `run3/export/` | Python code for model conversion | Git repository |
| `run3/projectvarn-new.ipynb` | Maintained original Run 3 notebook, with no executed outputs | Git repository |
| `run3/RUN3_SETUP.md` | Kaggle setup and dependency instructions | Git repository |
| `run3/requirements-*.txt` | Notebook, downloader and export dependency requirements | Git repository |
| `run3/tests/` | Focused preparation/runtime-policy checks | Git repository |
| `run3/RESTORATION.json` | Original source provenance and maintenance record | Git repository; historical claims retain their original scope |
| `run3/figures/` | Historical figures, not independently matched to a verified checkpoint | Kept in ZIP; ignored by default pending publication review |
| `future-work/` | Plans for future improvements | Git repository; these are plans, not implemented features |
| `gatekeeper-docs/` | Gatekeeper/custom-dataset specifications | Git repository; these are planning documents |
| `run3-artifacts/best.pth` | Original historical Run 3 checkpoint | Separate original-model Release asset |
| `run3-artifacts/README.md` | Original checkpoint context and loading limits | Git repository |
| `run3-artifacts/checkpoint-verification.json` | Static original-checkpoint verification | Git repository |
| `experiments/run3-retrain-v1/` | Latest retraining notebook, outputs and environment records | See the next section |
| `README-original.md` | Unchanged older training-workspace README | Git repository as historical context; its status text predates this handoff |
| `AGENT_HANDOFF.md` | Instructions for a coding agent receiving this package | Git repository |
| `HOW_TO_PUSH_TO_GITHUB.md` | Human-friendly transfer and GitHub steps | Git repository |
| `.gitignore` | Keeps binaries, dataset records, figures and local secrets out of normal commits | Git repository |
| `HANDOFF_MANIFEST.json` | File sizes and SHA-256 checksums for this package | Git repository |

## Inside the retraining experiment

| Path under `experiments/run3-retrain-v1/` | Meaning |
|---|---|
| `projectvarna-run-3-retrain-v1.ipynb` | Executed notebook with Kaggle-specific paths and saved outputs. Keep the original in the ZIP; review outputs before making a public commit. |
| `checkpoints/best.pth` | Retrained checkpoint; publish as its own Release asset. |
| `checkpoints/training_history.json` | Recorded per-epoch training and validation metrics. |
| `checkpoints/threshold_config.json` | Validation-selected research threshold and associated measurements. |
| `checkpoints/test_fairness_report.*` | Internal test and subgroup reports. |
| `checkpoints/ddi_*report.json` | External DDI evaluation reports. |
| `export/project_varn_net.onnx` | Retrained ONNX model; Release asset. |
| `export/project_varn_net_float32.tflite` | Retrained float32 TFLite model; Release asset. |
| `export/onnx_export_validation.json` and `tflite_export_validation.json` | Recorded numerical export checks. These describe a small validation probe, not full clinical/device testing. |
| `export/model_manifest.json` | Research model metadata. Its paths point to Kaggle. Its sensitivity field is a validation measurement. |
| `environment.json` | Recorded Python, PyTorch, CUDA and GPU details. |
| `requirements-environment.txt` | Installed-package snapshot from Kaggle; not a minimal installation recipe or a validated portable lockfile. |
| `datasets/master_dataset.csv` | Initial combined metadata before tone estimation/deduplication; not the final training pool. |
| `datasets/source_records_with_estimated_tones.csv` | Source metadata with estimated tones and grouping information. |
| `datasets/deduplicated_dataset.csv` | Corrected retained pool used by the saved split tables. |
| `datasets/excluded_duplicate_copies.csv` | Redundant metadata rows removed. |
| `datasets/excluded_label_conflicts.csv` | Metadata rows excluded for conflicting labels. |
| `datasets/split_train.csv`, `split_val.csv`, `split_test.csv` | Saved image assignments to each split. |
| `datasets/ddi_eval.csv`, `ddi_predictions.csv` | External evaluation metadata and risk scores. |
| `figures/` | Retraining plots and Grad-CAM examples. |

The CSVs contain dataset paths, diagnosis labels and available patient/lesion identifiers. The ZIP contains these records for local research handoff. Raw dataset image folders are absent, but some figures and notebook outputs show dataset images. The CSV/figure directories are Git-ignored by default. Review dataset publication permissions and notebook outputs before publishing. Public notebooks may need a separate output-cleared copy; retain this executed original locally.

## What was checked

The retrained checkpoint/ONNX/TFLite hashes matched their saved export reports. The three saved splits exactly covered the 27,432-row deduplicated table and had no overlap in recorded group IDs, deduplication keys or image paths. This does not rule out unrecognized duplicates or establish complete patient independence. DDI confusion counts and AUC were independently recalculated from saved predictions and matched the reports.

The saved retraining history contains 21 epochs. Internal test eight-class accuracy is 55.68%, balanced accuracy 60.38%. At research threshold 0.535, internal test binary sensitivity/specificity are 84.62%/76.32%; DDI values are 79.53%/26.19%, with AUC 0.5976. DDI generalization is limited. The risk score includes actinic keratosis while the DDI reference endpoint is malignancy. Do not describe these as equivalent endpoints or clinical validation.

No model inference, training, conversion, app replacement or GitHub push was performed while building this handoff. Original checkpoint strict loading/inference remains unverified locally. The exact Kaggle source attachment and full training environment have not been reconstructed.

## App boundary

The existing app threshold is **0.575**. The retrained research threshold is **0.535**. The original notebook also contains historical calibration context. Publishing these files does not select a replacement mobile model. Leave the existing app model, label order, preprocessing and threshold alone unless a separate integration task explicitly authorizes a change.

## What is intentionally omitted

Duplicate extracted `best/` checkpoint folders, caches, virtual environments, raw image directories and the old archive checksum are omitted. The old checksum referred to a different ZIP. `history_at_notebook_end.json` is omitted when identical to `checkpoints/training_history.json`; if it differs, it is included. Source files remain unchanged. The new handoff has its own checksum.
