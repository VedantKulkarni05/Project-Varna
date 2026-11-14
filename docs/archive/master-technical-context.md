> Archived context. Findings, plans, paths, and verification claims below belong to the original review. Use [current status](../current-status.md) and [architecture](../architecture/README.md) for the implemented app. Original dates and historical claims are retained.

# Project Varna — Master Technical Context (Current State)

**Current-state review:** November 14, 2026. The filename is historical; use this date and the update below for current app scope and implementation status.

## Project Title

**Project Varna: A Privacy-Preserving Edge Computing Mobile Application for Early-Stage Skin Cancer Assessment and Lesion Risk Screening**

---

# Project Overview

Project Varna is a **final-year engineering project** focused on developing a **fully offline mobile application** for **early-stage skin lesion risk assessment** using **edge computing**. The system performs all image processing and inference **on-device**, preserving user privacy and allowing operation without an internet connection.

The project is intentionally positioned as a **clinical decision-support / screening tool**, not a diagnostic system.

**Important distinction**

- The application performs **risk assessment**, not medical diagnosis.
- It is designed to identify potentially suspicious lesions and recommend further medical evaluation when appropriate.
- It should prefer **high sensitivity and cautious uncertainty** over confident incorrect predictions.

---

# Core Project Goals

The application is intended to:

- Assess skin lesion images directly on a smartphone.
- Operate **completely offline**.
- Preserve user privacy through **edge computing**.
- Reduce skin-tone bias through a fairness-aware training approach.
- Reject invalid or poor-quality images before inference.
- Store scan history locally.
- Optionally synchronize data to the cloud when the user signs in and connectivity becomes available.

---

# Technology Stack

## Mobile Application

- React Native (Expo)
- TypeScript
- Expo Router
- NativeWind
- React Native Vision Camera
- react-native-fast-opencv
- react-native-fast-tflite
- SQLite (scan history and local persistence)
- Clerk (provider and auth UI present; account/consent flows incomplete)
- MongoDB (planned backend for optional metadata-only cloud sync)

## Backend

decided:

- Node.js
- Express
- MongoDB

The backend is currently planned primarily for **optional cloud synchronization**, not for model inference.

## Machine Learning

- PyTorch
- MobileNetV3-Large (timm)
- ProjectVarnaNet custom architecture
- OpenCV
- Albumentations
- ONNX
- TensorFlow Lite
- onnx2tf conversion pipeline
- Kaggle Notebooks (Tesla T4 GPU)

---

# Current Development Status

**Current repository state (reviewed November 14, 2026):** The main mobile routes, local persistence, privacy controls, Clerk account flows, on-device inference, and supporting app features are implemented in source. Physical-device acceptance and repeat-inference memory verification remain separate verification tasks; this review did not rerun tests or builds. Current-semester work is to improve, polish, debug, and verify the existing app. Model fine-tuning, gatekeeper improvement, and inference changes are deferred to the next stage/semester, except for proven app integration regressions.

Later-stage features include MongoDB/API and optional metadata synchronization, cloud photo backup, Doctor Mode, and PDF reports. These are planned and are not part of the current app implementation.

## Completed

### Project Setup

- Repository created.
- React Native (Expo) initialized.
- TypeScript configured.
- Expo Router configured.
- NativeWind configured.
- Overall application architecture defined.

### UI/UX

- Complete Figma design created.
- Onboarding screen implemented.
- Doctor Mode UI designed in Figma.
- Navigation structure planned.

### ML Repository Audit

A full audit of the original GitHub repository was performed.

**Critical discovery**

The repository documentation originally suggested a complex preprocessing pipeline including:

- CLAHE
- Hair removal
- Inpainting
- Lesion segmentation
- Morphological operations

However, after auditing the training and inference code, it was determined that the **actual active preprocessing baseline** is:

- RGB conversion
- Resize to 224×224
- ImageNet normalization
- Tensor preparation

The advanced OpenCV utilities exist in the repository but are **not part of the active inference pipeline**.

This dramatically simplified the React Native deployment strategy.

---

# Datasets

## Training Datasets

- HAM10000
- ISIC 2019
- PAD-UFES-20

## Fairness Benchmark

- DDI (Diverse Dermatology Images) — Stanford AIMI

The DDI dataset is used **only for fairness evaluation**, not for deployment inference.

---

# Model Architecture

The deployed model is based on **ProjectVarnaNet**, which extends **MobileNetV3-Large** with:

- Fairness Attention Module
- GeM Pooling
- Multi-task fairness-aware loss

The model predicts **8 lesion classes**.

---

# Training Status

Completed.

A working trained checkpoint already exists.

No additional retraining is currently required.

---

# Internal Test Evaluation

Final held-out test results:

- Overall Accuracy: **76.04%**
- Balanced Accuracy: **74.96%**
- Sensitivity (malignant detection): **85.41%**
- Specificity: **85.98%**
- False Negative Rate: **14.59%**

These metrics represent the internal evaluation of the trained ProjectVarnaNet model.

---

# DDI Fairness Evaluation

A complete fairness evaluation was successfully performed on the **DDI benchmark dataset**.

Results:

- Sensitivity: **96.23%**
- Specificity: **4.87%**
- AUC-ROC: **0.5851**
- Equalized Odds Gap: **1.83%**

Per-group sensitivity:

- FST I–II: 95.56%
- FST III–IV: 97.18%
- FST V–VI: 95.35%

Interpretation:

The model achieved a **fairness gap below the project target of 5%**, indicating relatively consistent sensitivity across different skin-tone groups.

The model is intentionally calibrated toward **high sensitivity**, which is appropriate for an early-stage screening application.

---

# Clinical Threshold

A threshold sweep was performed.

Final decision:

**Training/Kaggle calibration threshold = 0.2550 (25.5%).** This is not the deployed mobile app threshold. The current app reads `0.575` from `assets/models/model_manifest.json`; preserve and document the distinction between training experiments and mobile runtime.

Reason:

The project prioritizes **not missing potentially malignant lesions**.

This threshold is intentionally conservative.

---

# Export Pipeline

Completed.

Pipeline:

PyTorch → ONNX → TensorFlow Lite

Successfully generated:

- ProjectVarnaNet ONNX export
- projectVarnaNet\_float32.tflite
- ProjectVarnaNet float16 export (if retained from the training pipeline)
- model\_manifest.json
- SHA-256 verification
- Deployment artifacts

TensorFlow Lite verification:

Input:

- 1 × 224 × 224 × 3

Output:

- 1 × 8

The exported model is ready for React Native deployment.

---

# Major Breakthrough — Input Validity Gatekeeper

## Status

Working prototype successfully implemented.

A standalone Python testing pipeline (`test_model.py`) was created to evaluate the exported TensorFlow Lite model **without the mobile application**.

This became a major improvement over the original repository behavior.

## Purpose

The original model could produce **confident cancer predictions on completely unrelated images**.

Examples:

- keyboards
- bottles
- walls
- tables
- shadows
- blurred images
- incorrect body parts

This is unacceptable for a real-world screening application and problematic during project demonstrations.

The gatekeeper was designed to prevent this failure mode.

## Current Gatekeeper Behavior

### Random Objects

Correctly rejected as invalid.

### Healthy Skin

Most healthy skin images are rejected as **non-lesion / invalid** instead of being incorrectly labeled as high-risk cancer.

### Actual Lesion Images

Suspicious lesion images continue through the assessment pipeline and receive meaningful predictions.

## Components & Multi-Layer Gatekeeper Policy

The gatekeeper currently performs multi-layer image validation before TensorFlow Lite inference (input validity) and after inference (prediction plausibility).

The implementation uses:

- OpenCV (`react-native-fast-opencv`)
- NumPy / Typed Arrays
- Rule-based dual-color-space skin detection
- Structural complexity and contrast metrics
- Post-inference confidence and Shannon entropy validation

### Recalibrated Thresholds & Clinical Rationale (November 2026)

To prevent false rejections of real cancerous lesions (such as dark nodular melanomas, ulcerated carcinomas, scabs, and circular dermoscopy captures), the gatekeeper thresholds were recalibrated:

| Metric | Previous Threshold | Recalibrated Threshold | Clinical Rationale |
| :--- | :--- | :--- | :--- |
| **Agreed Skin Fraction** (`minAgreedSkinFraction`) | `0.40` (40%) | **`0.15` (15%)** | Dark/ulcerated cancer lesions and circular dermoscopy vignetting deviate from standard skin chrominance. 15% agreed coverage passes genuine lesions while rejecting non-skin objects (cars/toys test at < 5%). |
| **Single Detector Skin Fraction** (`minSingleDetectorSkinFraction`) | `0.45` (45%) | **`0.22` (22%)** | Allows dark lesions where only one color space triggers strongly, preventing false "no skin" rejections on atypical lesions. |
| **Minimum Source Crop Dimension** (`MIN_SOURCE_DIMENSION`) | `224px` | **`96px`** | Allows cropped clinical dataset samples (ISIC, HAM10000) and zoomed web photos to be evaluated without artificial size rejection. |
| **Contrast Variance** (`minVariance`) | `150` | **`120`** | Prevents rejection of lesions captured under soft, diffuse, or clinical ring lighting. |
| **Minimum Canny Edge Density** (`minEdgeDensity`) | `0.0010` (0.10%) | **`0.0003` (0.03%)** | Accommodates smooth, gel-coupled dermoscopy images and nodular basal cell carcinomas without artificial blur errors. |
| **Maximum Canny Edge Density** (`maxEdgeDensity`) | `0.20` (20%) | **`0.25` (25%)** | Accommodates crusted, scaly, or hyperkeratotic lesions (e.g. squamous cell carcinoma, actinic keratosis) without mistaking high texture for artificial objects. |
| **Focal Contrast** (`minFocalContrast`) | `8.0` | **`3.5`** | Detects subtle, erythematous (pink), or hypopigmented lesions against surrounding skin. |
| **Center Variance** (`minCenterVariance`) | `200.0` | **`60.0`** | Detects large lesions filling the majority of the crop frame where center-to-periphery luminance difference is subtle. |
| **Minimum Top Confidence** (`minTopConfidence`) | `0.45` (45%) | **`0.35` (35%)** | Prevents early/borderline cancers with split class probabilities from being rejected before reaching the clinical risk aggregation engine. |
| **Maximum Normalized Entropy** (`maxNormalizedEntropy`) | `0.92` | **`0.94`** | Allows equivocal lesion distributions to be processed and assigned to the clinical "Uncertain" category rather than hard-rejected. |

### Diagnostic Output Codes

The gatekeeper categorizes rejection reasons into actionable clinical guidance:
- `no_skin_detected`: Low skin-tone pixel coverage.
- `poor_quality`: Insufficient contrast variance or severe blur.
- `clear_skin`: Low focal contrast and center variance (lacks visible focal lesion).
- `artificial_object`: Excessive high-frequency edge density (> 25%).
- `low_confidence`: Ambiguous model distribution (top confidence < 35% or normalized entropy > 0.94).

## Practical Impact

This dramatically reduced the model’s tendency to produce **high-confidence false positives on irrelevant images**. The gatekeeper is now integrated into the mobile camera/gallery pipeline. Deterministic synthetic fixtures provide repository regression coverage; real-device memory and persistence verification remain separate physical-device checks.

---

# Important Architectural Decision

The gatekeeper is now considered a **core component of the deployed system**, not merely a testing utility.

The deployment architecture will be:

Camera

↓

Input Validity Gatekeeper

↓

Resize + Normalize

↓

TensorFlow Lite Inference

↓

Malignant Probability Aggregation

↓

Threshold (0.575 in the deployed mobile app; training materials may use 0.2550)

↓

Assessment Result

This gatekeeper-first architecture is considered essential for both **real-world reliability** and **viva demonstrations**.

---

# Standalone Python Testing Pipeline

The original reference implementation was `test_model.py`. The deployed reference is now the TypeScript pipeline under `src/ml/`, with the model manifest, preprocessing policy, gatekeeper policy, and deterministic fixture tests serving as the checked-in contracts.

It uses:

- `projectVarnaNet_float32.tflite`
- `model_manifest.json`

The script performs:

1. Image loading
2. Input validity gatekeeping
3. Image preprocessing
4. TensorFlow Lite inference
5. Probability aggregation
6. Thresholding
7. Assessment generation

The behavior of this script is considered the **reference behavior that should be reproduced in React Native**.

---

# React Native Port Feasibility

The goal is to reproduce the Python pipeline **almost exactly** inside the mobile application.

Equivalent mapping:

| Python                      | React Native                            |
| --------------------------- | --------------------------------------- |
| OpenCV                      | react-native-fast-opencv                |
| NumPy                       | Typed arrays + TypeScript math          |
| TensorFlow Lite             | react-native-fast-tflite                |
| `projectVarnaNet_float32.tflite` | Same file                               |
| `model_manifest.json`       | Read locally from app assets            |
| Threshold logic             | Same TypeScript implementation          |
| Gatekeeper rules            | Same OpenCV + TypeScript implementation |

The system is expected to remain **fully offline**.

No cloud inference is required.

No model conversion to another language is required beyond the existing TensorFlow Lite export.

---

# Planned React Native Inference Pipeline

1. Capture image using React Native Vision Camera.
2. Pass image to OpenCV gatekeeper.
3. If invalid:
   - Show:
     > “Unable to assess this image. Please capture a clear close-up image of a skin lesion.”
4. If valid:
   - Resize to 224×224
   - Normalize
   - Run TensorFlow Lite inference
5. Aggregate malignant probability.
6. Apply the mobile manifest threshold (0.575). Do not substitute a Kaggle/training threshold here.
7. Display:
   - Low Risk
   - Medium Risk
   - High Risk
   - **Uncertain / Needs Further Evaluation**

---

# Clinical Output Strategy

This is considered an important viva defense.

The application should never behave as if it is providing a medical diagnosis.

Preferred outputs:

### Invalid Input

“Unable to assess. Please capture a clear close-up image of a skin lesion.”

### Suspicious Lesion with Low Confidence

“Potentially suspicious lesion detected. Confidence is low. Please capture a clearer image or consult a dermatologist for further evaluation.”

### Medium Confidence

“Medium risk assessment.”

### High Confidence

“High risk assessment. Professional dermatological evaluation is recommended.”

This uncertainty-aware behavior is considered **safer, clinically more realistic, and academically defensible**.

---

# Authentication and Storage Plan

Authentication will be implemented during the frontend phase.

Stack:

- Clerk
- MongoDB
- Node.js
- Express

Offline-first policy:

- Scan history stored locally.
- Users may optionally sign in.
- Cloud synchronization occurs only when:
  - the user opts in,
  - internet is available.

No image or assessment data is required to leave the device unless synchronization is enabled.

---

# Major Issues Already Solved

| Issue                                       | Status                              |
| ------------------------------------------- | ----------------------------------- |
| Flutter vs React Native decision            | Solved                              |
| Missing TensorFlow Lite model               | Solved                              |
| Repository preprocessing uncertainty        | Solved                              |
| Albumentations compatibility                | Solved                              |
| PyTorch checkpoint loading (`weights_only`) | Solved                              |
| `torch.load` recursion issue                | Solved                              |
| DDI fairness evaluation errors              | Solved                              |
| Binary label mapping                        | Solved                              |
| Threshold calibration                       | Solved                              |
| ONNX export                                 | Solved                              |
| TensorFlow Lite conversion                  | Solved                              |
| Tensor shape verification                   | Solved                              |
| Random image false-positive behavior        | **Largely mitigated by gatekeeper** |

---

# Current Remaining Work

## Completed Mobile Work

- Integrated the gatekeeper, preprocessing, TensorFlow Lite inference, and risk assessment into the React Native camera/gallery flow.
- Added SQLite as the local source of truth for guest scan history.
- Added app-private photo storage with relative paths, thumbnails, orphan cleanup, and rollback when persistence fails.
- Added Save to History, History search/filtering, scan detail navigation, probability display, notes, individual deletion, dashboard totals, last-scan date, and a real consecutive-day streak.
- Added deterministic synthetic image fixtures, model artifact SHA-256/output-contract checks, preprocessing-contract tests, and an Android repeat-inference stress-test helper.

## Remaining Verification and Product Work

### Current semester

- Improve, polish, debug, and verify the existing mobile app.
- Complete physical Android acceptance and repeat-inference memory verification when device access is available.
- Keep model training/fine-tuning, gatekeeper improvement, and inference changes out of scope except for proven app integration regressions.

### Later stages / next semester

- Fine-tune and improve the model, gatekeeper, and inference pipeline.
- Implement MongoDB/API and optional metadata sync, cloud photo backup, Doctor Mode, and PDF reports as separately scoped work.

---

# Current Recommendation

Treat the checked-in TypeScript pipeline and model manifest as the **deployed reference implementation**. The historical `test_model.py` behavior remains the basis for the gatekeeper design, while mobile-specific thresholds and algorithms are documented as calibrated deployment behavior.

The implemented mobile pipeline now reproduces the documented active baseline using:

- Vision Camera
- react-native-fast-opencv
- react-native-fast-tflite
- `projectVarnaNet_float32.tflite`
- `model_manifest.json`

The mobile model contract is checked in: input `[1, 224, 224, 3]`, float32 NHWC; eight finite logits; softmax probabilities; malignant indices `0–3`; and clinical threshold `0.575` from the manifest. Some Kaggle/training documentation describes `0.2550`; do not treat it as the deployed app threshold. Deterministic fixtures cover lesion-like, clear-skin, object-like, and blurry image categories. These fixtures are regression assets, not clinical validation data.

The gatekeeper-based assessment strategy is now considered one of the strongest aspects of Project Varna because it significantly improves robustness on random, healthy, and poor-quality images while preserving high sensitivity for early-stage lesion screening.
