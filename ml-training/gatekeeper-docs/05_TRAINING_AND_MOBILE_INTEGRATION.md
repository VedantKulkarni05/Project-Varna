# Training and mobile integration

## 1. Recommended v1 model

Train a lightweight four-class image classifier for gatekeeping, exported to Float32 TFLite. A MobileNet-family backbone is appropriate because the task is simple, must run offline, and should add little latency. This is a new model; do not modify the output head of the existing eight-class lesion model in v1.

Suggested training components:

- transfer-learning backbone initialized with ImageNet weights;
- four-logit output in the exact `classes.csv` order;
- weighted cross entropy only if class imbalance remains after collection;
- early stopping/checkpoint selection on validation metric chosen before training, preferably validation macro F1 plus a safety constraint on invalid-image false acceptance;
- AMP/GPU training if available; CPU/mobile TFLite inference only.

Use the existing `ml-training/` patterns for checkpointing/export as references, but create a separate gatekeeper training entry point and separate artifact names. Do not reuse the lesion taxonomy or `MALIGNANT_CLASSES`.

## 2. Required artifacts

Every export must include:

```text
gatekeeper.tflite
gatekeeper_manifest.json
classes.csv
metrics.json
confusion_matrix.csv
test_predictions.csv
```

`gatekeeper_manifest.json` must include at least:

```json
{
  "model_name": "ProjectVarnaGatekeeper",
  "version": "1.0.0",
  "input_shape": [1, 224, 224, 3],
  "input_layout": "NHWC",
  "input_dtype": "float32",
  "color_format": "RGB",
  "normalization": {"mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225]},
  "classes": ["valid_lesion_photo", "skin_no_visible_lesion", "non_skin", "poor_quality"],
  "acceptance": {"valid_lesion_min_probability": "selected_on_validation", "reject_on_low_confidence": true},
  "preprocessing_version": "<immutable-version>",
  "sha256": "<model-file-hash>"
}
```

Replace placeholder values with real measured values. Never ship a manifest that says `selected_on_validation` literally.

## 3. Mobile pipeline requirements

Replace the semantic pre-inference decision in `src/ml/gatekeeper.ts` with the gatekeeper TFLite inference, while retaining cheap input-decode failures and optionally cheap blur/exposure warnings.

```text
capture → deterministic crop → gatekeeper preprocess → gatekeeper TFLite
→ manifest-driven decision → only accepted image reaches existing lesion preprocess/TFLite
```

The existing lesion model’s post-inference entropy check (`src/ml/index.ts`) must not be used as a substitute for the new gatekeeper. It may remain a second abstention signal only after a valid-lesion image reaches the lesion model.

Requirements for the TypeScript layer:

- load gatekeeper model and manifest locally using the same offline mechanism as `src/ml/inference.ts`;
- validate TFLite input/output shape, class count, class order, model hash, and manifest before inference;
- use a dedicated `GatekeeperModelOutput` type, not the lesion `ModelOutput`/risk type;
- return `action_label`, confidence, probabilities, action, and a safe user message;
- never expose rejected-image lesion probabilities because none should be computed;
- log only aggregated/de-identified diagnostic metrics in development; do not upload images by default.

## 4. React Native feasibility

Offline crop/resize and TFLite inference are feasible in the existing architecture. `expo-image-manipulator` handles local image transformations, and the app already uses native OpenCV for heuristic metrics. Do not assume every OpenCV routine is exposed by the selected React Native binding; test CLAHE/inpainting/segmentation on both Android and iOS before implementing them.

Grad-CAM is development/report tooling, not a mobile gatekeeper requirement. Standard TFLite execution is inference-oriented and does not provide the PyTorch backward-gradient graph Grad-CAM normally requires. Generate visualizations offline from the PyTorch model when needed.

## 5. Model versioning and rollback

Keep the existing lesion model and gatekeeper independently versioned. The app must be able to display gatekeeper version, lesion-model version, manifests, and measured test-set version in a developer-only screen. If the gatekeeper artifact fails integrity/shape checks, fail closed: do not run lesion risk inference.
