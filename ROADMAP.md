# Project Varna — Implementation Roadmap

**Last Updated:** October 30, 2026
**Project Status:** Active Development  
**Current Focus:** Phase 2 - Local App and Persistence

---

## Project Overview

Building a privacy-preserving offline mobile app for early-stage skin lesion risk assessment using on-device TensorFlow Lite inference with a fairness-aware CNN model (ProjectVarnaNet).

**Key Innovation:** Gatekeeper-first architecture that validates images before inference to prevent false positives on non-lesion images.

---

## Implementation Phases

### Phase 1: Core ML Inference Pipeline (HIGH PRIORITY)

**Goal:** Get the ML model working on-device with gatekeeper validation.

**Status:** Complete (repository validation complete; Android repeat-inference memory verification pending)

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

- `/assets/models/projectVarnaNet_float32.tflite` — trained model
- `/assets/models/model_manifest.json` — model metadata

**Implementation steps:**

- [x] Create `src/ml/` directory for ML logic
- [x] Create `src/ml/types.ts` — TypeScript types for model I/O
- [x] Create `src/ml/preprocessing.ts` — image preprocessing pipeline
- [x] Create `src/ml/inference.ts` — TFLite model loading and inference
- [x] Validate model output and gatekeeper policies with automated tests
- [x] Add deterministic synthetic image fixtures with SHA-256 manifests
- [x] Validate the bundled model hash, output shape, logits, and probabilities
- [x] Centralize and test the RGB/ImageNet/NHWC preprocessing contract
- [x] Add an Android repeat-inference stress-test helper and verification procedure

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
- Apply threshold: 0.2550 (25.5%)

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
edge_density: 0.001 to 0.20
confidence_threshold: 0.45
entropy_max: 0.92
```

**Test Cases:**

- Valid lesion images -> should pass
- Clear skin -> should reject
- Random objects (watch, bottle) -> should reject
- Blurry images -> should reject

**Progress note:** Phase 1 complete. The custom Dev Client supports both live Camera and Gallery workflows. The gatekeeper actively filters non-skin and out-of-distribution inputs, while low-confidence model outputs are rejected with retake guidance. Deterministic fixtures and model/preprocessing contract validation are checked in; Android repeat-inference memory verification remains a physical-device follow-up.

#### 1.5 Risk Assessment Logic

- [x] Create `src/ml/riskAssessment.ts`
- [x] Implement threshold logic:

```typescript
if (malignantProb >= 0.2550) {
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

### Phase 2: Local App and Persistence (MEDIUM PRIORITY)

**Goal:** Build a complete offline app with local persistence. No account or network is required.

**Status:** In Progress (2.1 ✅ 2.2 ✅ 2.3 ✅ 2.4 ✅ 2.5 ✅)

**Depends on:** Phase 1 complete (ML pipeline working)

**Source of truth:** SQLite via `expo-sqlite`. MMKV is not used for scan data; it may be used only for small UI preferences.

**Offline and guest requirements:** Scanning, saving, history, dashboard, detail view, and deletion must work for a guest with no account and no internet, including on first launch.

#### 2.1 Database and storage layer

- [ x] Install and configure `expo-sqlite`
- [ x] Create schema versioning and migrations from day one
- [ x] Create one repository/storage layer for all screens; screens must not access SQLite directly
- [ x] Create the scan table with:
  - [x ] UUID `id`, `createdAt`, `updatedAt`, and nullable `deletedAt` timestamps
  - [ x] `syncState` (`local-only`, `pending`, or `synced`)
  - [ x] `ownerId` (empty for guests)
  - [x ] `modelVersion`
  - [ x] Relative `imagePath` and `thumbnailPath`
  - [ x] Risk level, top class, malignant probability, and all probabilities as JSON text
  - [ x] Optional `bodySite`, `symptomNotes`, and `lesionId`
- [x ] Create a settings table for sync choice, consent timestamp, and privacy-text version
- [x ] Compute total scans, last scan date, and streak from stored data rather than persisting derived values
- [ ] Native device verification pending (database persistence, relaunch, and Android memory test require a real-device check)

#### 2.2 Photo lifecycle

- [x] Store accepted photos under the app-private documents directory in `scans/<scan-id>/`
- [x] Save only when the user selects "Save to History"; rejected images are never saved
- [x] Store relative paths only, not absolute device paths
- [x] Resize saved images and create a thumbnail at save time
- [x] Delete the database row and the scan folder together

#### 2.3 Scan result and persistence flow

- [x] Add risk level, top class, confidence, and expandable class probabilities
- [x] Add "Save to History" and "Retake" actions
- [x] Copy the accepted temporary photo into permanent storage only on save
- [x] Roll back the permanent photo folder if database insertion fails
- [x] Preserve guest ownership when no account exists
- [x] Wire Save to History to persist the result and photo

#### 2.4 Scan History and Detail

- [x] Show scans newest first
- [x] Add All / High Risk / Follow-up filters
- [x] Add search by date or class
- [x] Open a scan detail view with the full result, photo, notes, and delete action
- [x] Save and update scan notes through the repository layer
- [x] Delete an individual scan and its private photo folder

#### 2.5 Dashboard

- [x] Compute total scans, last scan date, and streak from the repository
- [x] Show recent scans with thumbnails and risk badges
- [x] Add the scan call-to-action

#### 2.6 Privacy tools and navigation

- [ ] Add "Export my data"
- [ ] Add "Delete all my data", including guest data and photo folders
- [x] Keep bottom-tab navigation working
- [ ] Add transitions, back behavior, and loading states

**Definition of done:** A guest with no internet can scan, save, browse, search, open, and delete scans; delete all data; force-close; and reopen without losing saved records.

---

### Phase 3: Accounts, Secondary Features, and Cloud Sync (LOWER PRIORITY)

**Goal:** Add accounts and secondary features, then optional cloud backup in a risk-controlled sequence.

**Status:** Not Started

**Depends on:** Phase 2 complete

#### 3.1 Accounts and consent

- [x] Keep the existing Clerk integration
- [ ] Finish login and registration while preserving guest mode
- [ ] Add a separate, unselected signup consent choice for cloud sync
- [ ] Make the same sync setting available later in Settings
- [ ] Store consent choice, timestamp, and privacy-text version locally and in the cloud record
- [ ] Attach guest scans to a new account by filling `ownerId`
- [ ] When signing into an existing account with guest scans, ask whether to merge them
- [ ] Return to guest state on sign-out and isolate scans by owner

#### 3.2 Secondary features

- [ ] Learn screen with the lesion guide
- [ ] Profile, Settings, Privacy, Help, and Sign Out flows
- [ ] Urgent result screen
- [ ] Symptom checker
- [ ] Dermatologist finder
- [ ] Visual polish, accessibility, responsive layout, and haptics

#### 3.3 Optional cloud sync (last)

- [ ] Build a Node.js + Express backend with MongoDB Atlas; keep credentials on the server
- [ ] Verify the Clerk token on every request and derive identity from the token, never the request body
- [ ] Add Clerk user-created and user-deleted webhooks
- [ ] Add users and scans collections with a unique user ID plus scan ID index
- [ ] Implement repeat-safe batch upload, changed-scan download, consent update, cloud-delete, and account-delete APIs
- [ ] Upload scan metadata only; photos remain on the phone by default
- [ ] Upload pending records after save, on app open with internet, or from a manual "Sync now" action
- [ ] Use deletion markers and latest-update-wins for the limited mutable fields
- [ ] Restore metadata on a new phone with placeholder images when photos are unavailable
- [ ] Explain at opt-in that history is backed up but photos stay on the phone
- [ ] When sync changes from on to off, stop uploads immediately and offer explicit cloud-delete choices without changing local data
- [ ] When sync changes from off to on, ask whether to upload existing history or only future scans
- [ ] Keep local data when signing out, stop cloud access, and remove cloud data from both Clerk and MongoDB on account deletion

---

### Cross-phase acceptance tests

- [ ] Guest with no internet can scan, save, browse, search, delete, force-close, and reopen without losing data
- [ ] Deleting a scan removes both its database row and photo folder
- [ ] Guest-to-account attachment and guest-scan merge choices work correctly
- [ ] Sync can be toggled on and off with and without internet without losing local data
- [ ] Interrupted uploads can be retried without duplicate records
- [ ] Separate accounts on one phone cannot see one another's scans

---

## Technical Decisions Log

### Decided

1. Platform: React Native (Expo with EAS Custom Dev Client)
2. ML Model: `projectVarnaNet_float32.tflite` (already trained)
3. Gatekeeper: Port Python logic to TypeScript + OpenCV
4. Threshold: 0.2550 (from model_manifest.json)
5. Calibrated gatekeeper thresholds for mobile execution
6. Phase 1 first: ML pipeline before UI polish
7. Local scan database: SQLite via `expo-sqlite`
8. Scan photos: app-private files with relative paths stored in SQLite
9. Guest mode: core scanning and history work without an account or network
10. Cloud sync: optional, opt-in, metadata-only backup through a Node.js/Express API and MongoDB Atlas

### To Decide Later

1. Cloud backend hosting details
2. Map provider for Find a Dermatologist: Google Maps vs Mapbox vs static list
3. Production deployment: Google Play / TestFlight / APK download

---

## Progress Tracking

- Phase 1: Complete (100%)
- Phase 2: In Progress — 2.1 ✅ 2.2 ✅ 2.3 ✅ 2.4 ✅ 2.5 ✅
- Phase 3: Not Started (0%)

**Next Task:** Begin Phase 2.6 (Privacy tools and navigation polish), then complete native device verification

**Architecture reference:** `Docs/PROJECT VARNA: DATA ARCHITECTURE AND REMAINING PHASES PLAN.md` is the source of truth for data ownership, photo lifecycle, consent, and sync behavior. This roadmap is the actionable implementation tracker.
