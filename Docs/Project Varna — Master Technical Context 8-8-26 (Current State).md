# Project Varna — Master Technical Context (Current State)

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
- SQLite / MMKV
- Clerk (planned)
- MongoDB (planned)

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

**Clinical threshold = 0.272 (**going to adjust this  threshold for now keeping with 0.272**)**

Reason:

The project prioritizes **not missing potentially malignant lesions**.

This threshold is intentionally conservative.

---

# Export Pipeline

Completed.

Pipeline:

PyTorch → ONNX → TensorFlow Lite

Successfully generated:

- fairdermet.onnx
- fairdermet\_float32.tflite
- fairdermet\_float16.tflite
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

## Components

The gatekeeper currently performs lightweight image validation before TensorFlow Lite inference.

The implementation uses:

- OpenCV
- NumPy
- Rule-based image analysis
- Confidence-aware decision logic

Examples of validation:

- Skin plausibility
- Color analysis
- Structural complexity
- Image quality
- Confidence thresholds

## Practical Impact

This dramatically reduced the model’s tendency to produce **high-confidence false positives on irrelevant images**. i tested this localy just by using that exported files and just python script so not on the mobile app yet 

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

Threshold (0.272)

↓

Assessment Result

This gatekeeper-first architecture is considered essential for both **real-world reliability** and **viva demonstrations**.

---

# Standalone Python Testing Pipeline

The current reference implementation is `test_model.py`.

It uses:

- `fairdermet_float32.tflite`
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
| `fairdermet_float32.tflite` | Same file                               |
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
6. Apply threshold (0.272) (going to adjust this  threshold) .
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

## High Priority

- Integrate gatekeeper into React Native.
- Integrate TensorFlow Lite inference.
- Build camera → gatekeeper → preprocessing → inference workflow.

## Medium Priority

- Clerk authentication.
- MongoDB integration.
- SQLite/MMKV implementation.
- Scan history.
- Longitudinal tracking.

## Low Priority

- Offline synchronization.
- PDF report generation.
- Doctor Mode functionality.

---

# Current Recommendation

Treat `test_model.py` as the **reference implementation**.

Future development should focus on reproducing its behavior inside React Native as faithfully as possible using:

- Vision Camera
- react-native-fast-opencv
- react-native-fast-tflite
- `fairdermet_float32.tflite`
- `model_manifest.json`

The gatekeeper-based assessment strategy is now considered one of the strongest aspects of Project Varna because it significantly improves robustness on random, healthy, and poor-quality images while preserving high sensitivity for early-stage lesion screening.
