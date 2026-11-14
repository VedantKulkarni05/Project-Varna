# Project Varna — Current Status

**Updated:** November 14, 2026.

Project Varna is an Expo SDK 54 / React Native application for on-device skin-lesion screening. This semester focuses on app polish, debugging, and verification. Model, gatekeeper, and inference improvements are deferred to the next semester except for a proven app integration regression.

## Implemented application

- Onboarding and guest entry; Clerk email/password registration, OTP verification, login, and local session mirroring.
- Dashboard statistics and recent scans; owner-scoped history, scan detail, notes, and comparison.
- Camera/gallery assessment using OpenCV validation, the bundled TensorFlow Lite model, and risk assessment.
- A white, scrollable scan screen based on the Skin Scan PDF, with a rounded camera card, targeting overlay, torch, camera switching, zoom, stacked actions, and tip card.
- Symptom questionnaire, lesion education, dermatologist map/directory handoff, and local follow-up reminders.
- Text report sharing, JSON export, and owner-scoped deletion of health records, reminders, and photo folders.

The main application has 14 intended screen routes. Supporting UI and helpers live outside `app/`.

## Recent structural changes

- The scan screen defers zoom and torch commands until the current camera preview starts, gates camera activity on focus and foreground state, and catches capture failures. Android confirmation of startup, switching, and resume behavior is pending.
- `components/scan/` owns `ScanViewfinder`, `UrgentResult`, `ScanThumbnailCard`, and `RiskBadge`. `components/ui/` is reserved for general UI primitives when needed.
- Shared auth helpers live in `src/auth/authHelpers.ts`.
- Profile delegates privacy workflows to `src/storage/userData.ts`; the native export picker/file/share adapter is `src/storage/dataExportDriver.ts`.
- Account deletion now removes only that owner's photo folders. The earlier screen callback wiped the shared photo root; regression tests cover separate accounts, guests, and previously soft-deleted records.
- Scrollable tab screens reserve bottom space for the floating tab bar. The live layout still requires device confirmation.
- Current guidance, historical audits, PDFs, and diagram exports are organized under `docs/`.
- The dermatologist finder uses a serif heading, a focused location-search form, simple specialty and directory links, and an appointment checklist. Feature UI lives in `components/dermatologist/`; the route retains external Maps/browser handoff.

## Verification evidence

The November 14 component/documentation reorganization was verified with **152 passing tests**, a clean TypeScript check, focused ESLint checks, and an Android Metro bundle export. All **136 local Markdown links** passed validation; the 27 moved reference/diagram assets retained their original hashes. EAS ignore rules were checked locally to exclude documentation and screenshot references while retaining runtime code and the model.

During the preceding Profile refactor, the owner-isolation tests also rejected an intentionally inverted owner filter; the source was restored afterward.

The dashboard visual redesign was reverted at the user's request. Its route matches the prior committed version exactly; the 38 focused styling and storage checks passed after restoration. The dermatologist UI and EAS ignore changes remain separate.

The camera startup guard passed four focused tests for omitted controls before readiness, inactivity, camera changes, and zoom bounds. Removing the readiness guard made the tests fail; the source was restored. TypeScript, focused lint, and independent review passed. These are app-side checks; the reported CameraX error still requires Android device confirmation.

The dermatologist finder UI refresh passed TypeScript, focused ESLint, and the NativeWind audit. An isolated browser preview at 320px and 390px showed no horizontal overflow; interaction checks covered explicit search, specialty searches, near-me, clearing the input, directory links, and back navigation with external actions mocked. An isolated Android Metro bundle of the feature UI also succeeded. The browser preview temporarily bypassed the existing PostCSS configuration's missing `@tailwindcss/postcss` plugin; that configuration was restored afterward. These checks do not establish a full web build or physical-device keyboard, text-scaling, or Maps handoff behavior.

These results establish automated and bundling evidence. They do not establish APK installation, native camera/picker/share behavior, device memory stability, or clinical performance. Older counts such as 49 and 88 belong to archived review snapshots.

## Runtime and privacy boundaries

- The app uses `assets/models/projectVarnaNet_float32.tflite` and its manifest. The mobile threshold is **`0.575`**, loaded through `getClinicalThreshold()`. Training/Kaggle references to `0.2550` are separate calibration context.
- SQLite schema v2 stores scan/reminder records; photos are app-private files referenced by relative paths. Clerk authenticates accounts; SecureStore holds the local session mirror.
- Guest ownership uses `''`; signed-in ownership uses the Clerk user ID. Authentication can merge guest records into the signed-in owner.
- `app/_layout.tsx` requires `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` before routes mount. Guest operation without a configured key is unavailable.
- The app has no MongoDB/API, metadata sync, or cloud photo backup. Clerk authentication uses its external service; health assessment and storage remain local.

## Known limitations and pending verification

- Google sign-in is a placeholder. The dermatologist finder opens external Maps searches and medical directories; it does not verify providers or book appointments. The app does not include integrated clinic listings or a finder backend.
- Reports are text summaries; PDF reports and Doctor Mode are future work. Scan comparison displays saved images and model outputs; it does not measure morphological change.
- Camera input is cropped to a centered square. Verify framing against the visual guide on a device before claiming an exact guide crop.
- Native camera/OpenCV/TFLite, export/share, notifications, permissions, and repeated-inference memory behavior need physical-device checks. See the [roadmap](roadmap.md) and [memory procedure](testing/android-memory-test.md).
- Model artifact metrics are reported values, not independent evidence of clinical accuracy or fairness across devices or skin tones.
- The pure risk-policy tests still use an explicit training-context `0.2550` value; they do not verify that runtime wiring reads `0.575` from the manifest.

See [architecture](architecture/README.md) for boundaries, [development rules](contributing.md) before coding, and the [archive](archive/README.md) for previous reviews.
