> Archived context. Findings, plans, paths, and verification claims below belong to the original review. Use [current status](../current-status.md) and [architecture](../architecture/README.md) for the implemented app. Original dates and historical claims are retained.

# Project Varna — Current Context

**Reviewed:** November 14, 2026. This is a source-based repository review, not a fresh test/build run or a physical-device verification.

## Project and current semester

Project Varna is an Expo SDK 54 / React Native app for on-device skin-lesion screening. Its current semester is focused on improving, polishing, debugging, and verifying the existing app. The integrated model and gatekeeper are considered adequate for the current app work. Model fine-tuning, fairness/model evaluation improvements, gatekeeper improvement, and inference changes belong to the next stage/semester, except for a narrowly scoped correction to a proven app integration regression.

Later-stage features include MongoDB/API and optional metadata sync, cloud photo backup, Doctor Mode, and PDF reports. These are planned work; they are not implemented in the current app.

## Runtime architecture

- `app/` contains Expo Router routes: onboarding, Clerk login/register, five main tabs, scan and urgent result, scan detail, compare scans, symptom checker, reminders, and dermatologist finder.
- `src/ml/` contains camera-image crop helpers, OpenCV validation, 224×224 RGB ImageNet preprocessing, TFLite model loading/inference, post-inference confidence/entropy checks, and risk assessment.
- The deployed model is `assets/models/projectVarnaNet_float32.tflite`; its contract and metadata live in `assets/models/model_manifest.json`.
- `src/storage/` uses SQLite (schema v2) and repositories for scans/reminders. Images and thumbnails are app-private files; relative file paths are stored in SQLite.
- Clerk handles account authentication. Expo SecureStore holds a local session mirror. Guest scan owner ID is empty; account records are scoped by Clerk user ID. Guest records are merged during successful authentication flows.
- `src/notifications/` schedules local follow-up reminders using Expo Notifications.
- No app backend, MongoDB client, cloud sync, or cloud photo backup is present.

## Mobile clinical threshold

The app's current clinical risk threshold is **`0.575`**, read from `assets/models/model_manifest.json` through `getClinicalThreshold()`. Preserve this value for the mobile app. Training/Kaggle materials may state `0.2550`; that is a separate training/calibration context and must not be presented as the deployed app threshold. Keep app documentation explicit about this distinction.

Risk labels are screening guidance, not a medical diagnosis. Preserve the disclaimer and guidance to seek professional evaluation.

## Main features currently in code

Onboarding/guest entry, Clerk auth, dashboard, camera/gallery scan, image gatekeeper, on-device inference, result sharing, local scan history and detail, symptom notes, scan comparison, symptom questionnaire, lesion education, dermatologist directory/map handoff, follow-up reminders, JSON export, and local delete-all controls.

Google sign-in is a placeholder. The dermatologist flow links to maps/directories rather than offering booking. Reports are text summaries; PDF reports are deferred. Styling convention: NativeWind for static presentation; retain React Native styles for runtime values, animations, and native APIs that need them. Do not undertake a broad migration solely to remove existing inline styles. See `docs/styling.md`.

## Known verification and documentation notes

- The source-based review found that `app/_layout.tsx` blocks route/database startup if `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` is missing. Do not describe no-key guest operation as implemented unless that behavior is changed and verified.
- The app crops to a centered square, while the scan guide is a visual overlay; confirm framing behavior on device before claiming a pixel-exact guide crop.
- Native camera/OpenCV/TFLite/storage/notification integration and memory behavior require device testing. Repository unit tests do not prove clinical performance.
- Project documents previously reported 49 passing tests, clean typecheck/lint, and Android bundling as of November 5, 2026. Those checks were not rerun in the November 14 source review.
- `__tests__/ml-policy.test.js` currently passes `0.2550` directly into the pure risk-policy helper. It does not assert that the app runtime reads `0.575` from the manifest; keep this distinction visible when later updating test coverage.
- `assets/models/model_manifest.json` reports 60.77% overall accuracy, 72.49% balanced accuracy, and 3.51% DDI specificity. Treat these as reported artifact metrics, not independently validated results; retain this limitation when discussing fairness/performance.
- `AGENTS.md` is the project-level implementation guidance. Its Expo rule requires the exact SDK 54 documentation; verify that a reference has not redirected to another SDK version.

## Commands

- `npm start`
- `npm run android`
- `npm run ios`
- `npm run web`
- `npm run typecheck`
- `npm run lint`
- `npm test`

Use the custom development client for native modules. Consult `docs/archive/mobile-completion-roadmap.md` for the current-semester boundary, `docs/ml/gatekeeper-specification.md` for mobile policy, `docs/archive/phase-1-audit.md` for historical audit context, and `docs/testing/android-memory-test.md` for the manual Android memory procedure.
