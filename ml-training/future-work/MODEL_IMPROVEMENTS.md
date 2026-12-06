# Deferred improvements after Run 3 restoration

Recorded December 4, 2026. These are future requirements, not changes implemented in the restored Run 3 source. Gatekeeper training and lesion-model research remain separate from this semester's app polish.

## Baseline and replacement decision

- Keep Run 3 as the main model. Recover its original `best.pth` and matching configuration, class order, preprocessing, logs and predictions before making reproducibility claims.
- Later naming/readability cleanup must preserve its outputs and mobile integration behavior. Preserve a fixed set of inputs and reference outputs before refactoring.
- Compare any candidate against Run 3 using matched inputs, endpoint definitions, preprocessing and evaluation policies. Adopt a replacement only after comparable evidence meets or exceeds the agreed baseline goals. Never infer superiority by comparing unrelated notebook summaries.
- Keep the current mobile threshold `0.575`. Notebook calibration settings and future deployment changes need explicit, separate treatment.

## Gatekeeper and custom data — next semester

Retain the [complete specifications](../gatekeeper-docs/README.md), especially the [collection protocol](../gatekeeper-docs/01_DATA_COLLECTION_PROTOCOL.md), [label rules](../gatekeeper-docs/02_LABELING_GUIDELINES.md), [CSV schemas](../gatekeeper-docs/03_CSV_SCHEMAS.md) and [evaluation requirements](../gatekeeper-docs/06_EVALUATION_AND_ACCEPTANCE_TESTS.md).

Collect suitable lesion photos, clear skin without a visible lesion, non-skin inputs and poor-quality inputs with consent, privacy controls and source/person/device metadata. Train and evaluate a separate gatekeeper; do not mix action labels into the eight-class lesion dataset. Preserve independent grouped holdouts and realistic smartphone, lighting and skin-tone coverage.

The retained specification recognizes clear skin as its own action class and asks for a visible lesion before calling the lesion model. Recognizing clear skin does not create a healthy-skin output in the existing lesion classifier. Confirm the final clear-skin user flow when implementing that future stage; this restoration changes no gatekeeper policy.

## Dataset integrity and scalable duplicates

- Combine reliable patient/lesion identifiers, canonical cross-source image IDs and decoded-pixel hashes before splitting. Preserve original labels and the authority behind any cross-source label reconciliation; do not use majority votes to invent diagnoses.
- Use perceptual hashing for efficient candidate discovery and image comparisons as supporting evidence. Similarity is not proof of shared patient identity; weak similarity cannot prove independence either.
- Group unresolved plausible duplicates together for splitting. Quarantine complete development groups with unresolved exact-label conflicts or external-evaluation overlap; record exclusions and source/class effects. Predeclare safeguards against very large similarity components.
- Make manual review selective and allow partial overrides without breaking strong identity links. Archive decisions, candidate/evidence hashes and frozen split membership. Missing patient metadata must remain an acknowledged limitation.
- Frozen copy-detection embeddings, such as SSCD, may later expand candidates missed by perceptual hashes, including crops and rotations. Validate their usefulness and Kaggle cost before adding them; classifier embeddings alone must not establish identity.
- Keep DDI external to development and threshold selection. Do not silently remove difficult held-out examples or optimize exclusion rules against their predictions.

## Training and recovery checks

- Check correct class weighting/focal probabilities, accumulation tails, numerically stable pooling and the model's train/eval output contracts before a new run. Avoid untested combinations of weighting and sampling.
- Preserve GradScaler overflow recovery, count real optimizer updates, and advance the learning-rate scheduler only when an update succeeds. Detect persistent instability separately from recoverable scaled-gradient overflow.
- Save coherent selected weights plus latest optimizer, scheduler, scaler, random state and history. Exercise a real interruption between checkpoint writes and verify selected-checkpoint recovery before long training.
- Bind resume to source, configuration, environment, preprocessing and canonically ordered records. Reordered sampled rows must not silently count as the same resumable run.
- On Kaggle, preserve compatible preinstalled packages, verify fresh imports and CUDA availability, run a short real-GPU save/restart/resume check, and measure preparation/training/evaluation throughput. CPU probes alone do not establish remote compatibility.
- Use Kaggle Secrets for authenticated access. Do not reintroduce credentials into notebooks, comments or upload bundles.

## Preprocessing, generalization and reporting

- Keep CLAHE, hair-removal and segmentation utilities. Make any future experiment's enabled preprocessing explicit; compare controlled variants on development validation before claiming improvement.
- Inspect paired raw/prepared images across clinical and dermoscopic sources and relevant tone groups. Held-out visual checks are for input quality, not performance-driven filtering.
- Investigate clinical-image coverage, SCC confusion, acquisition differences and sparse trusted tone annotations. These are research hypotheses and coverage priorities, not established causes of model error.
- Distinguish eight-class classification, AK-inclusive risk and malignancy endpoints. Document source-native labels and any proxy exclusions. Select operating thresholds on a declared validation domain and report clinical, dermoscopic and pooled behavior separately.
- Report per-class/per-source support, sensitivity, specificity, balanced metrics and uncertainty. Keep measured tone annotations separate from image-derived estimates; small subgroup counts cannot establish fairness.
- Once DDI or an internal test has been inspected, preserve that evaluation history. Subsequent changes informed by those results require transparent reporting and, where needed, a fresh untouched holdout.

## Exports and integration

- Publish a fresh artifact set only after verification succeeds. A failed rerun must not package an older success manifest or stale TFLite file.
- Bind exported artifacts to checkpoint hashes, class order, preprocessing and tensor contracts; compare numerical outputs and decisions on representative fixtures. Quantization needs real representative data.
- Preserve matched reporting/export smoke checks and checkpoint-load tests before any integration change. Export parity establishes conversion consistency, not clinical performance or mobile preprocessing compatibility.
- Keep model, gatekeeper, inference and cloud feature improvements deferred until explicitly authorized. No newer experimental artifact is selected by retaining these notes.
