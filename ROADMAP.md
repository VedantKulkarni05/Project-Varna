# Project Varna — Implementation Roadmap

**Last Updated:** September 9, 2026  
**Project Status:** Active Development  
**Current Focus:** Phase 1 - Core ML Pipeline

---

## Project Overview

Building a privacy-preserving offline mobile app for early-stage skin lesion risk assessment using on-device TensorFlow Lite inference with a fairness-aware CNN model (ProjectVarnaNet).

**Key Innovation:** Gatekeeper-first architecture that validates images before inference to prevent false positives on non-lesion images.

---

## Implementation Phases

### Phase 1: Core ML Inference Pipeline (HIGH PRIORITY)

**Goal:** Get the ML model working on-device with gatekeeper validation.

**Status:** Complete (Verified with on-device camera and gallery validation)

#### 1.1 Project Setup & Native Module Configuration

- [x] Decision: Use EAS Custom Dev Client (stay in Expo ecosystem)
- [x] Install `eas-cli`: `npm install -g eas-cli`
- [x] Initialize EAS: `eas login` and `eas build:configure`
- [x] Create development build config in `eas.json`

#### 1.2 Install Required Libraries

```bash
# Core ML libraries
npm install react-native-fast-tflite
npm install react-native-fast-opencv
npm install react-native-vision-camera
npx expo install expo-dev-client

# Built development client
eas build --profile development --platform android
```

**Libraries:**

- `react-native-fast-tflite` — TensorFlow Lite inference
- `react-native-fast-opencv` — OpenCV for gatekeeper (color space conversion, edge detection)
- `react-native-vision-camera` — Camera capture
- `expo-dev-client` — Custom development builds with native modules

#### 1.3 Model Integration (Static Images First)

**Files to use:**

- `/assets/models/fairdermet_float32.tflite` — trained model
- `/assets/models/model_manifest.json` — model metadata

**Implementation steps:**

- [x] Create `src/ml/` directory for ML logic
- [x] Create `src/ml/types.ts` — TypeScript types for model I/O
- [x] Create `src/ml/preprocessing.ts` — image preprocessing pipeline
- [x] Create `src/ml/inference.ts` — TFLite model loading and inference
- [x] Test with static images

**Preprocessing Pipeline:**

```typescript
1. Load image
2. Resize to 224x224
3. Convert to RGB float32 [0, 1]
4. Apply ImageNet normalization:
   mean = [0.485, 0.456, 0.406]
   std = [0.229, 0.224, 0.225]
5. Create tensor [1, 224, 224, 3]
```

**Model Output:**

- 8 class probabilities (logits -> softmax)
- Aggregate malignant probability (sum of indices 0, 1, 2, 3)
- Apply threshold: 0.272 (27.2%)

#### 1.4 Gatekeeper Implementation

**Port Python logic to TypeScript + OpenCV**

- [x] Create `src/ml/gatekeeper.ts`
- [x] Implement Layer 1: Dual color-space skin detection (YCrCb + HSV)
- [x] Implement Layer 2: Structural complexity (variance + edge density)
- [x] Implement Layer 3: Model confidence check (entropy + top class confidence)

**Gatekeeper Thresholds:**

```typescript
min_skin_fraction: 0.05
variance: >= 120
edge_density: 0.001 to 0.25
confidence_threshold: 0.30
entropy_max: 0.92
```

**Test Cases:**

- Valid lesion images -> should pass
- Clear skin -> should reject
- Random objects (watch, bottle) -> should reject
- Blurry images -> should reject

**Progress note:** Phase 1 complete. Verified on-device using custom Dev Client with both live Camera and Gallery workflows. The gatekeeper actively filters non-skin / out-of-distribution inputs, and the on-device TFLite inference pipeline produces reliable predictions across tested lesion samples (e.g., Basal Cell Carcinoma at 72.5%, Dermatofibroma at 100%, Melanocytic Nevi at 45.3%). Inconclusive/healthy inputs trigger low top confidence (<35%) and are flagged appropriately as UNCERTAIN.

#### 1.5 Risk Assessment Logic

- [x] Create `src/ml/riskAssessment.ts`
- [x] Implement threshold logic:

```typescript
if (malignantProb >= 0.272) {
  if (topConfidence < 0.45) {
    return "UNCERTAIN — Recommend Retake or Consult"
  } else {
    return "HIGH RISK — Consult a Doctor"
  }
} else {
  return "Low Risk"
}
```

#### 1.6 Camera Integration

- [x] Request camera permissions (Android/iOS configured)
- [x] Set up Vision Camera in Scan screen
- [x] Capture photo -> convert to format for gatekeeper
- [x] Wire: Camera -> Gatekeeper -> Preprocessing -> Inference -> Result

#### 1.7 Basic Scan Screen UI

**Minimal UI for testing:**

- [x] Camera preview (full screen or large centered)
- [x] "Capture" button (bottom center)
- [x] Loading spinner during inference
- [x] Error state (if gatekeeper rejects)
- [x] Result display (risk level + top class)

---

### Phase 2: Essential Screens & Local Storage (MEDIUM PRIORITY)

**Goal:** Build a usable end-to-end app with local data persistence.

**Status:** Not Started

**Depends on:** Phase 1 complete (ML pipeline working)

#### 2.1 Local Storage Setup

- [ ] Choose storage: SQLite or MMKV
- [ ] Install library: `expo-sqlite` or `react-native-mmkv`
- [ ] Create schema:

  ```typescript
  ScanRecord {
    id: string
    imagePath: string
    timestamp: Date
    riskLevel: 'low' | 'high' | 'uncertain'
    topClass: string
    malignantProbability: number
    allProbabilities: Record<string, number>
    gatekeeperPassed: boolean
  }
  ```

#### 2.2 Implement Dashboard (Home Screen)

- [ ] Greeting section ("Good Morning")
- [ ] Stats cards (Total Scans, Last Scan date, Streak)
- [ ] "Ready to Scan?" CTA card -> navigate to Scan screen
- [ ] Recent Scans list (last 3-5 scans with thumbnails and risk badges)
- [ ] Pull stats from local storage

#### 2.3 Implement Scan History Screen

- [ ] Load all scans from local storage
- [ ] Display in chronological order (newest first)
- [ ] Filter tabs: All / High Risk / Low Risk
- [ ] Search bar (search by date or class name)
- [ ] Tap scan -> view detailed results

#### 2.4 Implement Scan Result Screen

- [ ] Risk level (large, prominent)
- [ ] Top predicted class
- [ ] Confidence percentage
- [ ] "Save to History" button
- [ ] "Retake" button
- [ ] Option to view all class probabilities (expandable)

#### 2.5 Navigation Polish

- [x] Ensure bottom tab navigation works correctly
- [ ] Add transitions between screens
- [ ] Handle back button behavior
- [ ] Add loading states throughout

---

### Phase 3: Secondary Features & Polish (LOWER PRIORITY)

**Goal:** Add secondary features and visual polish.

**Status:** Not Started

**Depends on:** Phase 2 complete (core app functional)

#### 3.1 Authentication (Clerk + MongoDB)

- [x] Set up Clerk authentication (integrated with persistent token cache)
- [ ] Create backend API (Node.js + Express + MongoDB)
- [ ] Set up Clerk webhooks -> sync users to MongoDB
- [ ] Implement JWT-based API authentication
- [ ] Add login/register screens

#### 3.2 Optional Cloud Sync

- [ ] Design sync API endpoints
- [ ] Implement "Sync to Cloud" toggle in settings
- [ ] Upload scan metadata (not images, for privacy)
- [ ] Sync scan history across devices
- [ ] Handle offline -> online sync conflicts

#### 3.3 Lesion Guide (Learn Screen)

- [ ] Create static educational content (8 lesion types)
- [ ] 2-column grid layout with lesion images
- [ ] Filter tabs (All / Malignant / Benign)
- [ ] Tap lesion -> detailed info screen

#### 3.4 Profile Screen

- [ ] User info display
- [ ] Menu navigation (Settings, Privacy, Help)
- [ ] Link to GitHub repo
- [ ] Sign Out button

#### 3.5 Symptom Checker

- [ ] Multi-step form (body location, duration, changes)
- [ ] Body zone selector (interactive illustration)
- [ ] Save symptom data with scan
- [ ] Optional: use symptoms to adjust risk assessment

#### 3.6 Find a Dermatologist

- [ ] Map integration (Google Maps or similar)
- [ ] Location search
- [ ] Static list of dermatologists (or API integration)
- [ ] "Book" button (placeholder or external link)

#### 3.7 Urgent Result Screen

- [ ] High-risk alert UI (red theme)
- [ ] Prominent "Find Dermatologist" CTA
- [ ] Clear explanation of high-risk result
- [ ] Save & Continue option

#### 3.8 Visual Polish

- [ ] Refine spacing and alignment across all screens
- [ ] Add micro-interactions (button press states, transitions)
- [ ] Add haptic feedback where appropriate
- [ ] Ensure design consistency with DESIGN.md
- [ ] Test on different screen sizes
- [ ] Accessibility improvements (contrast, font scaling)

---

## Technical Decisions Log

### Decided

1. Platform: React Native (Expo with EAS Custom Dev Client)
2. ML Model: `fairdermet_float32.tflite` (already trained)
3. Gatekeeper: Port Python logic to TypeScript + OpenCV
4. Threshold: 0.272 (from model_manifest.json)
5. Calibrated gatekeeper thresholds for mobile execution
6. Phase 1 first: ML pipeline before UI polish

### To Decide Later

1. Local storage: SQLite vs MMKV (decide in Phase 2)
2. Cloud backend hosting: Railway, Render, Vercel, or self-hosted
3. Map provider for Find a Dermatologist: Google Maps vs Mapbox vs static list
4. Production deployment: Google Play / TestFlight / APK download

---

## Progress Tracking

- Phase 1: In Progress (30%)
- Phase 2: Not Started (0%)
- Phase 3: Not Started (0%)

**Next Task:** Start Phase 1.3 (Model Integration & Preprocessing Pipeline)
