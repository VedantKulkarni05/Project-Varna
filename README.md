# Project Varna

**Phase 1 status:** Complete. The local camera/gallery scan-to-inference pipeline is implemented; Phase 2 covers persistence and history.

<p align="center">
  <img src="./assets/logo/Banner.png" alt="Project Logo">
</p>

## Project Overview

Project Varna is a privacy-focused mobile application for early-stage skin lesion assessment. It performs on-device machine learning inference without transmitting images to external servers, providing an accessible screening tool designed to perform reliably across diverse skin tones.

## Features

- Fully offline, on-device machine learning inference using TensorFlow Lite
- Multi-layer image validity gatekeeper to filter non-lesion or degraded inputs before inference
- Fairness-aware 8-class skin lesion classification
- Calibrated clinical decision thresholding for malignancy risk stratification
- Real-time camera viewfinder with capture controls
- Privacy-first design with on-device processing; local history is planned for Phase 2

## Architecture

The screening pipeline processes user images through a multi-stage validation and inference sequence:

```text
User Image Capture (Vision Camera)
         │
         ▼
Input Validity Gatekeeper (OpenCV)
  ├── Dual Color-Space Skin Detection (YCrCb / HSV)
  ├── Structural Complexity Check (Edge Density & Variance)
  └── Structural Quality Check (Variance and Edge Density)
         │
         ├── [Rejected] ──> Prompt user to retake with guidance
         │
         └── [Passed]
                 │
                 ▼
Image Preprocessing (224x224 RGB, Float32, ImageNet Normalization)
                 │
                 ▼
On-Device Inference (ProjectVarnaNet via TensorFlow Lite)
                 │
                 ▼
Risk Assessment Logic (Malignancy Threshold Evaluation)
                 │
                 ▼
Results Display (Local History planned for Phase 2)
```

## Tech Stack

### Frontend & Mobile Core


- React Native (0.81) with Expo (SDK 54) and Expo Router
- NativeWind (Tailwind CSS for React Native)
- React Native Reanimated and Gesture Handler


### Native Modules & Computer Vision

- react-native-fast-tflite: On-device TensorFlow Lite runtime via C++ JSI bindings
- react-native-fast-opencv: Computer vision utilities for image gatekeeping
- react-native-vision-camera: Camera interface and photo capture
- expo-dev-client: Custom development builds supporting native modules


### Machine Learning

- Model: ProjectVarnaNet (MobileNetV3 backbone with fairness-aware training)
- Format: TensorFlow Lite (`projectVarnaNet_float32.tflite`, 224x224x3 input)
- Classification: 8 skin lesion categories with aggregate risk scoring

### Phase 1 Validation

- `npm test`: 32 tests passed
- `npm run typecheck`: passed
- `npm run lint`: passed cleanly in the current workspace


An earlier Phase 1 validation run recorded one existing `require()` warning in `src/ml/inference.ts`; that warning was subsequently removed with a typed static model-asset import.

### Authentication & Backend (Optional / Cloud Sync)

- Clerk for user authentication
- Node.js, Express, MongoDB (planned for cloud backup)


## Setup Instructions

### Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- EAS CLI: `npm install -g eas-cli`
- Android device or Android Studio emulator (for native development build)

### 1. Install Dependencies

```bash
npm install
```

### 2. Build the Custom Development Client

Because the project relies on native C++ libraries (TensorFlow Lite, OpenCV, Vision Camera), a custom development client is required rather than standard Expo Go.

```bash
# Login to Expo Application Services
eas login


# Build the development client for Android
eas build --profile development --platform android
```

Once the build finishes:

1. Download and install the generated APK on your Android device.
2. Open the installed application.

### 3. Start the Development Server

```bash
npx expo start
```

Scan the QR code displayed in the terminal using the custom development client installed on your device to begin development with live reload.
