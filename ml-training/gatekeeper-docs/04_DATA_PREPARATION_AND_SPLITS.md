# Data preparation, leakage prevention, and splits

## 1. Immutable-source rule

Keep `raw/<image_id>.jpg` immutable. Generate all prepared images from raw files through one versioned script. A model run must record:

- source manifest hash and row count;
- preprocessing version and crop algorithm version;
- duplicate-audit report;
- split seed/version;
- class mapping/version;
- package versions and model checkpoint hash.

## 2. Preparation sequence

1. Validate CSV schema and file existence; reject missing/invalid rows before training.
2. Strip or avoid EXIF GPS and identifiers according to the privacy policy.
3. Compute SHA-256 and perceptual hash from raw images.
4. Detect exact/near duplicates; assign same `group_id` or exclude unresolved duplicates.
5. Assign `train`/`val`/`test` **by group** before augmentation.
6. Materialize the same centre-square crop used by the app, then resize to the model input size.
7. Write `prepared_image_path`, pixel dimensions, hashes, split, and preprocessing version to generated manifests.
8. Apply augmentation only at training-loader time. Never save augmented variants into val/test.

## 3. Grouped split rules

The unit of independence is not one file. It is the strongest applicable group:

1. Same person/lesion → same `subject_id` and `group_id` → one split.
2. Same object or same scene captured repeatedly → one `group_id` → one split.
3. Same capture session/background/device setup with highly similar frames → normally one group; do not distribute burst images across splits.
4. Exact/perceptual duplicates always stay together or are excluded.

Use a stratified grouped split by `action_label`, with a fixed documented seed such as 42. Aim for approximately 65–70% train, 15–20% validation, and 15–20% test by groups. Exact percentages may vary after grouping; report actual counts.

Validation selects architecture, augmentations, and acceptance thresholds. The test set is locked until final comparison. Never tune thresholds after viewing test mistakes.

## 4. App/training preprocessing parity

The gatekeeper must see the same deterministic base input in training and in React Native:

```text
raw local image
→ square guide crop
→ RGB conversion
→ resize
→ normalization
→ gatekeeper tensor
```

The app presently makes a centre square crop in `src/ml/scanImage.ts`, then the lesion preprocessor resizes and ImageNet-normalizes in `src/ml/preprocessing.ts`. The gatekeeper implementation must define whether it consumes the 512×512 gatekeeper crop or the model’s 224×224 crop; choose one and apply it identically in Python and TypeScript. Store it in the gatekeeper manifest.

Do not insert `apply_clahe`, `remove_hair`, or `segment_lesion` only in React Native. If any is tested, create a separate experiment where the transform is applied consistently to train/val/test/app images. The baseline gatekeeper should use only crop/resize/RGB/normalization.

## 5. Training augmentation

Use only realistic, modest training augmentation on `train`:

- small rotation/translation/scale and horizontal flip where semantically safe;
- mild brightness, contrast, white-balance/colour temperature changes;
- moderate blur, JPEG compression, noise, shadow, and glare simulation;
- partial, realistic hair/occlusion augmentation only if it matches deployment images.

Do not use augmentations that alter the target meaning. Examples: a valid lesion cropped completely out should not remain `valid_lesion_photo`; a toy-car image should not be altered into a synthetic lesion; a non-skin image should not receive skin-tone colour transforms that turn it into a shortcut.

Record every augmentation policy/version. The validation and test loaders use no stochastic augmentation.

## 6. Class balance and sampling

Start with roughly balanced action classes by independent groups. If collection is unbalanced, use weighted sampling or class-weighted cross entropy **only on training**. Preserve naturally representative validation/test distributions and report both macro metrics and per-class counts.

Avoid a data shortcut such as all `non_skin` images being internet images and all lesion images being local camera images. Mix capture provenance/device/background across classes where feasible.
