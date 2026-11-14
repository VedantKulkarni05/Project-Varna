# Project Varna

**Status (reviewed November 14, 2026):** The main mobile flows, local SQLite persistence, Clerk authentication, on-device inference, and supporting screens are implemented. Physical-device acceptance remains a separate verification task. Current-semester work is app polishing, debugging, and verification; model and gatekeeper improvement is deferred to the next stage/semester.

Start with the [documentation index](docs/README.md) for [current status](docs/current-status.md), [architecture](docs/architecture/README.md), [development rules](docs/contributing.md), and the [roadmap](docs/roadmap.md). Earlier audits and plans are preserved in the [archive](docs/archive/README.md).

<p align="center">
  <img src="./assets/logo/Banner.png" alt="Project Logo">
</p>

## Project Overview

Project Varna is a privacy-focused mobile application for early-stage skin lesion assessment. It performs on-device machine learning inference without transmitting images to external servers, providing an accessible screening tool designed to perform reliably across diverse skin tones.

<p align="center">
  <a href="https://youtu.be/t7wtb_ttn4Y" target="_blank" rel="noopener noreferrer">
    <img src="https://img.youtube.com/vi/t7wtb_ttn4Y/maxresdefault.jpg" alt="Watch Project Varna App Demo" width="720" style="max-width: 100%; border-radius: 12px;" />
  </a>
</p>
<p align="center">
  <a href="https://youtu.be/t7wtb_ttn4Y" target="_blank" rel="noopener noreferrer">
    <img src="https://img.shields.io/badge/YouTube-Watch%20Demo-FF0000?style=for-the-badge&logo=youtube&logoColor=white" alt="Watch Demo on YouTube" />
  </a>
</p>


## Features

- **Fully Offline Inference:** On-device machine learning inference using TensorFlow Lite (`react-native-fast-tflite`) with MobileNetV3 backbone (`projectVarnaNet_float32.tflite`).
- **Multi-Layer Gatekeeper:** Capture-time dual color-space skin detection (YCrCb / HSV), structural variance, edge-density filtering, and post-inference entropy validation to reject invalid or blurry inputs.
- **Eight-Class Classification:** Aggregate risk scoring uses the mobile app threshold `0.575`, read from `assets/models/model_manifest.json`. Training/Kaggle materials may describe a separate `0.2550` value; it is not the deployed mobile app threshold.
- **Robust Local Persistence:** SQLite database (`expo-sqlite`) with app-private filesystem photo storage, transaction rollbacks, relative paths, and orphan photo cleanup on startup.
- **Authentication & Guest Merge:** Clerk authentication with Full Name collection, optional & auto-generated unique Username support, 6-digit OTP email verification, secure session management, and automatic **Guest-to-Account Scan Merge** (`mergeGuestScans`) when creating an account or signing in.
- **Complete Screen Flows:** All 9 design-referenced flows implemented:
  1. **Onboarding:** Introductory flow with medical disclaimer and guest screening mode.
  2. **Dashboard:** Active streak calculation (with 1-day grace period), 3 summary statistics cards, recent scan list, and background model preloading.
  3. **Skin Scan:** Scrollable PDF-based layout with a contained Vision Camera preview, torch, front/back switching, 1x/2x zoom, and gallery fallback.
  4. **Urgent Result & Assessment:** Risk breakdown, confidence scoring, actionable clinical next steps, and concurrency-locked saving.
  5. **Scan History & Detail:** Risk filtering and text search, editable symptom notes, saved-image display, and single scan deletion.
  6. **Compare Scans / Evolution:** Side-by-side saved images and model risk outputs for visual review.
  7. **Symptom Checker:** 3-step pre-scan clinical questionnaire (body zone, duration, recent changes) carried directly into image metadata.
  8. **Find a Dermatologist:** Google Maps near-me handoff (`geo:0,0?q=...`), custom City/Zip code search, specialty filter chips, registry links (AAD, Skin Cancer Foundation), and visit preparation checklist.
  9. **Profile & Data Privacy:** Signed-in vs Guest user cards, inline display name editing, `@username` badge, local data export to JSON, and permanent data erasure with photo purging.
- **Local Health Data & Owner Isolation:** Scan records, reminders, and photos are scoped to accounts or guest mode. Assessment and health storage remain local; authentication uses Clerk and the root layout requires a configured publishable key. JSON export and text sharing are explicit user actions.

## Architecture

The screening pipeline processes user images through a multi-stage validation and inference sequence:

```text
User Image Capture (Vision Camera / Gallery Fallback)
         │
         ▼
Input Validity Gatekeeper (OpenCV & Color Analysis)
   ├── Dual Color-Space Skin Detection (YCrCb / HSV)
   ├── Structural Complexity Check (Edge Density & Variance)
   └── Structural Quality Check (Variance and Edge Density)
         │
         ├── [Rejected] ──> Prompt user to retake with actionable guidance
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
Post-Inference Gatekeeper (Entropy & Confidence Checks)
                 │
                 ▼
Risk Assessment Logic (Mobile App Threshold: 0.575)
                 │
                 ▼
Results Display (Urgent Result / Detailed Card / Symptom Notes)
                 │
                 ▼
Local Storage (SQLite Transaction + App-Private Filesystem Photo)
```

For complete technical specifications, dual-color space formulas, edge density ranges, and clinical recalibration details, see the [Gatekeeper Technical Specification](docs/ml/gatekeeper-specification.md).

## Tech Stack

### Frontend & Mobile Core

- React Native (0.81.5) with Expo (SDK 54) and Expo Router (v6)
- NativeWind (Tailwind CSS for React Native)
- React Native Reanimated and Gesture Handler
- Expo SQLite (`expo-sqlite`) for local persistence
- Expo FileSystem (`expo-file-system`) for private photo storage
- Expo Haptics (`expo-haptics`) for tactile feedback

### Native Modules & Computer Vision

- `react-native-fast-tflite`: On-device TensorFlow Lite runtime via C++ JSI bindings
- `react-native-fast-opencv`: Computer vision utilities for image gatekeeping
- `react-native-vision-camera`: Camera interface and photo capture
- `expo-dev-client`: Custom development builds supporting native modules

### Machine Learning

- Model: ProjectVarnaNet (MobileNetV3 backbone with fairness-aware training)
- Format: TensorFlow Lite (`projectVarnaNet_float32.tflite`, 224x224x3 input)
- Classification: 8 skin lesion categories with aggregate risk scoring

### Verification

See [current status](docs/current-status.md#verification-evidence) for dated test, TypeScript, lint, and Android bundling evidence. Earlier results remain in the [archived roadmap](docs/archive/mobile-completion-roadmap.md). Native device acceptance is still pending.

### Authentication & Cloud Boundary

- Clerk for user authentication with local owner ID scoping.
- `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` is required by the current root layout. If it is missing, the app displays a configuration screen before routes and guest mode are available.
- All health scan data and images remain 100% on-device in local SQLite and app storage; cloud backup and server sync are explicitly deferred to Stage II.

### Planned for Later Stages

MongoDB/API and optional metadata sync, cloud photo backup, Doctor Mode, and PDF reports are planned for later stages. This semester is limited to improving, polishing, debugging, and verifying the existing app. Model fine-tuning, gatekeeper improvement, and inference changes are deferred to the next stage/semester except for proven app integration regressions.

## Setup Instructions

### Prerequisites

- Node.js 20.19.4 or higher (required by the installed React Native version)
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
