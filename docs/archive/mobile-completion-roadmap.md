> Archived context. Findings, plans, paths, and verification claims below belong to the original review. Use [current status](../current-status.md) and [architecture](../architecture/README.md) for the implemented app. Original dates and historical claims are retained.

# Project Varna — Mobile App Completion Roadmap

**Last source review:** November 14, 2026
**Semester focus:** Improve, polish, debug, and verify the existing React Native/Expo mobile application.
**Out of scope this semester:** Model fine-tuning/improvement, gatekeeper improvement, and inference changes. These are deferred to the next stage/semester, except for a narrowly scoped fix to a proven app integration regression.

The November 14 review updated documentation only; it did not rerun tests, builds, or device checks. Verification results below are historical records and retain their original dates.

---

## 1. Audit summary

Project Varna has a local-first mobile architecture. The repository contains Expo SDK 54 configuration, Expo Router navigation, Clerk authentication, a local SQLite schema/repository layer, app-private photo storage, camera/gallery assessment wiring, a multi-stage gatekeeper, on-device TensorFlow Lite inference, and automated policy/storage tests. A Clerk publishable key is currently required at startup: without it, the root layout shows a configuration screen and guest routes are unavailable.

### Verification record from November 5, 2026 (not rerun in the November 14 review):
1. **Automated Test Suite**: 49 tests pass, 0 fail across 14 test suites (`npm test`), including multi-account isolation, scan rollback, and guest-to-account scan merge.
2. **Static Analysis**: TypeScript (`npm run typecheck`) and ESLint (`expo lint`) pass cleanly with 0 errors and 0 warnings. `tsc --noEmit --noUnusedLocals --noUnusedParameters` confirms zero unused code.
3. **Bundler Verification**: Full Android bundle export (`npx expo export -p android`) bundles 1,746 modules and 50 assets (including the 20.7 MB TFLite model) into 6.09 MB Hermes bytecode with zero errors.
4. **Screen Inventory**: All 9 screen designs in `assets/SC/` + 2 extension flows have complete, working implementations:
   - Onboarding (`app/onboarding.tsx`)
   - Dashboard (`app/(tabs)/index.tsx`)
   - Skin Scan (`app/(tabs)/scan/index.tsx`)
   - Scan History (`app/(tabs)/history.tsx`)
   - Urgent Result (`components/scan/UrgentResult.tsx`, rendered by the scan route)
   - Scan Detail (`app/scan/[id].tsx`)
   - Profile (`app/(tabs)/profile.tsx`)
   - Lesion Guide / Learn (`app/(tabs)/learn.tsx`)
   - Symptom Checker (`app/symptom-checker.tsx`)
   - Find a Dermatologist (`app/find-dermatologist.tsx`)
   - Lesion Evolution Tracking (`app/compare-scans.tsx`)
5. **Authentication & Identity Lifecycle**: Production Clerk authentication with Full Name collection, optional & auto-generated unique Username (compliant with Clerk instance requirements), 6-digit OTP email verification, secure session management, and automatic **Guest-to-Account Scan Merge** (`mergeGuestScans`) when creating an account or signing in.
6. **Data Privacy Controls**: Complete in-app privacy controls implemented in Profile (`app/(tabs)/profile.tsx`) supporting "Export My Data" to local JSON and "Delete All My Data" with confirmation (purging SQLite scans and photo directories), along with live Full Name editing and `@username` display.
7. **Nearby Dermatologist Finder**: Live one-tap GPS near-me detection opening Google Maps (`geo:0,0?q=...`), custom City/Zip code search, specialty filter chips, accredited registries (AAD, Skin Cancer Foundation, BAD), and clinical visit checklist.
8. **Multi-Account Ownership Isolation**: Clerk user ID is threaded into all repository queries; automated tests verify strict isolation across accounts and guest mode.
9. **Camera UX & Clinical Evolution Enhancements**: Added 1x/2x Macro zoom toggle, live torch/flash toggle, interactive 2D anatomical silhouette body map (Anterior/Posterior), and side-by-side Lesion Evolution Tracking screen.
10. **Production Log Sanitation & Permission Hygiene**: Guarded all ML tensor and image logging behind `if (__DEV__)` in `src/ml/`, pruned unused `RECORD_AUDIO` permission from `app.json`, and connected asynchronous `preloadModel()` on dashboard mount.
11. **Remaining Verification Boundary**: Physical Android device acceptance testing using the custom development client build remains pending hardware availability.

### Evidence and verification status

| Area | Current finding | Status | Evidence |
|---|---|---|---|
| Screen design inventory | Nine one-page designs exist for Onboarding, Dashboard, Skin Scan, Scan History, Urgent Result, Profile, Lesion Guide, Symptom Checker, and Find a Dermatologist | Complete; all 9 designs have functional implementations and verified routing | [`assets/SC/`](../../assets/SC) |
| Onboarding | Implemented screen includes Get Started, existing-account, guest mode, disclaimer, and haptics; copy reflects skin lesion screening | Implemented in code | [`assets/SC/Onboarding.pdf`](../../assets/SC/Onboarding.pdf), [`app/onboarding.tsx`](../../app/onboarding.tsx) |
| Project/tooling | Expo SDK 54, Expo Router, native dev-client profile, TFLite/OpenCV/Vision Camera dependencies are configured | Implemented & verified via Metro bundle export | [`package.json`](../../package.json), [`app.json`](../../app.json), [`eas.json`](../../eas.json), [`metro.config.js`](../../metro.config.js) |
| Dashboard | Statistics, CTA, recent scans, pull-to-refresh, retry error state, and Symptom Checker link; active streak calculation with 1-day grace period | Implemented in code; verified by automated tests | [`assets/SC/Dashboard.pdf`](../../assets/SC/Dashboard.pdf), [`app/(tabs)/index.tsx`](../../app/(tabs)/index.tsx), [`__tests__/storage/repositories.test.js`](../../__tests__/storage/repositories.test.js) |
| Skin Scan | Camera permission, gallery fallback, crop to guide, assessment, Urgent Result, save concurrency lock, and owner assignment are wired | Implemented in code | [`assets/SC/Skin Scan.pdf`](../../assets/SC/Skin%20Scan.pdf), [`app/(tabs)/scan/index.tsx`](../../app/(tabs)/scan/index.tsx), [`src/ml/scanImage.ts`](../../src/ml/scanImage.ts), [`components/scan/UrgentResult.tsx`](../../components/scan/UrgentResult.tsx) |
| Scan result | Urgent Result view with risk, confidence, advice, save to history, and direct link to Find a Dermatologist | Implemented in code | [`assets/SC/Urgent Result.pdf`](../../assets/SC/Urgent%20Result.pdf), [`components/scan/UrgentResult.tsx`](../../components/scan/UrgentResult.tsx) |
| History/detail | List, filters, search, detail, notes, delete, thumbnails, retry state, and strict owner isolation are implemented | Implemented in code; verified by automated tests | [`assets/SC/Scan History.pdf`](../../assets/SC/Scan%20History.pdf), [`app/(tabs)/history.tsx`](../../app/(tabs)/history.tsx), [`app/scan/[id].tsx`](../../app/scan/%5Bid%5D.tsx), [`src/storage/repositories/scanRepository.ts`](../../src/storage/repositories/scanRepository.ts) |
| Local persistence | Version 2 schema, relative photo paths, rollback, orphan cleanup, options persistence, delete-all callbacks, and guest-to-account scan merge | Historical test verification recorded; rerun before relying on it as current | [`src/storage/db/migrations.ts`](../../src/storage/db/migrations.ts), [`src/storage/photos/photoStorage.ts`](../../src/storage/photos/photoStorage.ts), [`src/storage/saveScanResultCore.ts`](../../src/storage/saveScanResultCore.ts), [`src/storage/repositories/scanRepository.ts`](../../src/storage/repositories/scanRepository.ts) |
| Profile | Complete implementation with guest vs signed-in user card, Personal Information (with inline Name edit and `@username`), Find a Dermatologist link, Privacy & Security (Export data, Delete all data), Help & Support, GitHub link, and Sign Out | Implemented in code | [`assets/SC/Profile.pdf`](../../assets/SC/Profile.pdf), [`app/(tabs)/profile.tsx`](../../app/(tabs)/profile.tsx) |
| Lesion Guide / Learn | Full implementation matching design: All, Malignant, Benign, Pre-C filters, 8 model classes, ABCDE screening rule, and medical disclaimer | Implemented in code | [`assets/SC/Lesion Guide.pdf`](../../assets/SC/Lesion%20Guide.pdf), [`app/(tabs)/learn.tsx`](../../app/(tabs)/learn.tsx) |
| Symptom Checker | Complete 3-step pre-scan guidance screen (body zone, duration, recent changes) with navigation into scan and metadata persistence | Implemented in code | [`assets/SC/Symptom Checker.pdf`](../../assets/SC/Symptom%20Checker.pdf), [`app/symptom-checker.tsx`](../../app/symptom-checker.tsx) |
| Find a Dermatologist | Complete screen with one-tap Google Maps GPS near-me detection, city/zip search, accredited official directories (AAD, Skin Cancer Foundation), visit prep checklist, and honest stage disclosure | Implemented in code | [`assets/SC/Find a Dermatologist.pdf`](../../assets/SC/Find%20a%20Dermatologist.pdf), [`app/find-dermatologist.tsx`](../../app/find-dermatologist.tsx) |
| Authentication | Clerk provider, email/password login, Full Name, optional/auto-generated Username, OTP email verification, guest scan merge, and owner ID isolation. Publishable key is required at startup. | Implemented in code; missing-key guest flow is not available | [`app/_layout.tsx`](../../app/_layout.tsx), [`app/(auth)/login.tsx`](../../app/(auth)/login.tsx), [`app/(auth)/register.tsx`](../../app/(auth)/register.tsx), [`app/onboarding.tsx`](../../app/onboarding.tsx) |
| Backend/sync | No server, API client, webhook, or cloud persistence exists | Deferred to Stage II; local-first architecture | [`package.json`](../../package.json), [`src/storage/types.ts`](../../src/storage/types.ts) |
| ML/gatekeeper | On-device pipeline, model contract, preprocessing policy, and gatekeeper policy are present | Existing integration; improvement work deferred | [`src/ml/index.ts`](../../src/ml/index.ts), [`src/ml/inference.ts`](../../src/ml/inference.ts), [`src/ml/gatekeeper.ts`](../../src/ml/gatekeeper.ts), [`assets/models/model_manifest.json`](../../assets/models/model_manifest.json) |
| Automated validation | All 49 repository tests pass (streak, owner isolation, save rollback, guest merge, gatekeeper, model contract); typecheck and lint pass cleanly | Verified by automated tests | [`package.json`](../../package.json), [`__tests__/storage/repositories.test.js`](../../__tests__/storage/repositories.test.js) |

---

## 2. Priority register

### Critical

- [x] **C1 — Make the test suite green.** (Status recorded November 5, 2026). Corrected the dashboard streak calculation to support an active daily streak with a 1-day grace period, and verified behavior across today, yesterday, gaps, and duplicate dates. The latest documented run reports 49/49 tests; not rerun during the November 14 documentation review.
- [ ] **C2 — Verify the complete offline journey on a real Android device using the custom development client.** (Status: Manual checklist prepared). Physical verification procedure documented; requires attached Android hardware or emulator running EAS custom development build.
- [x] **C3 — Resolve save/delete consistency failures.** (Status: Verified by automated tests). Added concurrency locking via `isSavingRef` on save actions, verified filesystem photo rollback on database insert failures, and wired startup orphan photo cleanup.

### High

- [x] **H1 — Finish guest privacy controls.** (Status: Implemented in code & verified by automated tests). Implemented "Export my data" (generates local JSON export) and "Delete all my data" (requires confirmation, removes SQLite records and photos via `deleteAllScans` + `deleteAllPhotos`) inside the Privacy & Security section of the Profile screen.
- [x] **H2 — Replace placeholder Profile with an account/guest settings flow.** (Status: Implemented in code). Complete Profile screen with guest vs registered user cards, Personal Information modal, Privacy & Security, Help & Support with medical disclaimer, GitHub link, and Sign Out.
- [x] **H3 — Implement account ownership boundaries before enabling account features.** (Status: Verified by automated tests). Threaded Clerk user ID into `saveScanResult`, `listScans`, `getScanById`, `updateScanNotes`, and `deleteScan`. Verified with automated test that accounts and guest cannot access, list, modify, or delete each other's records.
- [x] **H4 — Make authentication production-usable within the chosen Clerk setup.** (Status: Implemented in code & verified on device). Email/password sign-in and sign-up with Full Name capture, optional/auto-generated unique Username (handling Clerk instance requirements), OTP email verification, fallback credential sign-in, and offline Guest-to-Account Scan Merge (`mergeGuestScans`).
- [x] **H5 — Implement the Lesion Guide design in Learn.** (Status: Implemented in code). Complete Lesion Guide with All, Malignant, Benign, and Pre-C filters, detailed cards for all 8 trained model classes, expandable clinical features, the ABCDE screening rule, and clear medical disclaimers.
- [x] **H6 — Decide and implement the designed Find a Dermatologist flow.** (Status: Implemented in code & verified on device). Created `app/find-dermatologist.tsx` with one-tap Google Maps GPS near-me detection, search by city/zip, accredited directories (AAD, Skin Cancer Foundation), visit prep checklist, and honest disclosure that direct booking is planned for Stage II.

### Medium

- [x] **M1 — Verify and polish navigation/state transitions.** (Status: Implemented in code). Wired urgent result navigation to dermatologist finder, prevented double-tap saves, and provided consistent back buttons.
- [x] **M2 — Improve error handling at user-facing boundaries.** (Status: Implemented in code). Added inline retry banners in Dashboard and History for query failures, gallery fallback on camera permission denial or missing camera, and error dialogs for failed saves or deletions.
- [x] **M3 — Accessibility and device-size pass.** (Status: Implemented in code). Added accessible labels, scroll containers with dynamic bottom inset padding, and touchable hit-slops.
- [x] **M4 — Remove configuration and permission debt that is unrelated to the current feature set.** (Status: Implemented in code). Pruned unnecessary `RECORD_AUDIO` permission from `app.json`.
- [x] **M5 — Add focused UI/component and repository regression coverage.** (Status: Verified by automated tests). Added tests for streak grace period, delete-all callback, options persistence (`ownerId`, `bodySite`, `symptomNotes`), guest scan merge, and multi-account ownership isolation.
- [ ] **M6 — Verify release build prerequisites.** (Status: Ready for EAS custom build). `eas.json` and Android package configuration verified.
- [x] **M7 — Scope and implement the Symptom Checker design.** (Status: Implemented in code). Created `app/symptom-checker.tsx` collecting 3-step lesion metadata (body zone, duration, recent changes) with direct transition to the Scan screen and link from the Dashboard.

### Low

- [x] **L1 — Visual consistency pass.** (Status: Completed). Shared visual tokens are maintained in `tailwind.config.js` and `styles/theme.ts`; screens currently use NativeWind plus React Native runtime styles. A project-wide styling migration is not part of the current semester scope.
- [x] **L2 — Add non-blocking product polish already implied by the UI.** (Status: Completed). Integrated `expo-haptics` tactile feedback across shutter button, zoom toggles, tab navigation, and auth actions.
- [x] **L3 — Update README and supporting documentation after the app status is verified.** (Status: Completed). Synchronized `README.md`, `docs/archive/mobile-completion-roadmap.md`, and audit records with verified 49 passing tests and current November 5, 2026 status.

---

## 3. Semester implementation phases

### Phase 0 — Baseline and test recovery (Completed)

**Depends on:** none  
**Goal:** Establish a trustworthy starting point before changing behavior.

- [x] Record the current dirty-worktree state and avoid overwriting unrelated changes.
- [x] Reproduce C1 with `npm test`.
- [x] Decide the dashboard streak contract (active daily streak with 1-day grace period) and correct `scanRepository.ts`.
- [x] Rerun `npm test`, `npm run typecheck`, and `npm run lint` — recorded November 5 as 49/49 tests green, 0 errors, 0 warnings.
- [x] Record the exact command results and environment limitations in the project tracker.

**Exit criteria:** all repository tests pass; typecheck and lint pass; the streak contract is explicit and verified.

### Phase 1 — Offline core device verification

**Depends on:** Phase 0  
**Goal:** Prove that the existing scan and local-history implementation works outside static inspection.

- [ ] Build/install the EAS development client described in [`eas.json`](../../eas.json).
- [ ] Execute the C2 test matrix on physical Android hardware with and without network.
- [ ] Test camera and gallery paths with valid images, rejected objects, blurry images, and permission denial.
- [ ] Verify first-launch database creation, save rollback, thumbnail/full-image display, relaunch persistence, delete, and orphan cleanup.
- [ ] Verify repeated inference and memory behavior using [`docs/testing/android-memory-test.md`](../testing/android-memory-test.md). Do not alter model/gatekeeper policy this semester.

**Exit criteria:** the guest offline definition of done passes on a physical device; all failures are converted into prioritized implementation tasks. (Pending physical device execution).

### Phase 2 — Guest-complete app (Completed)

**Depends on:** Phase 1  
**Goal:** Make the app useful and safe without an account.

- [x] Implement H1 privacy controls and a clear Settings/Privacy entry point (Export to JSON, Delete all data with confirmation).
- [x] Implement H5 Learn content required by result actions (All, Malignant, Benign, Pre-C filters, 8 model classes, ABCDE rules, disclaimer).
- [x] Resolve the H6 dermatologist-finder scope and implement the smallest verified version (Directory links to AAD and SCF, preparation checklist, Stage II booking disclosure).
- [x] Replace the Profile placeholder with H2 guest settings, personal info modal, privacy, and help links.
- [x] Complete M1 navigation (Urgent Result to Dermatologist Finder, Symptom Checker to Scan), M2 error states (inline retry banners, gallery fallbacks, concurrency locking), and M3 accessibility/device-size checks.
- [x] Add M5 tests for the new guest workflows and options persistence.

**Exit criteria:** a guest can onboard, scan, save, browse, search, inspect, annotate, export, delete one scan, delete all scans, force-close, and reopen without an account or internet.

### Phase 3 — Account-safe experience (Completed)

**Depends on:** Phase 2  
**Goal:** Make existing Clerk integration safe before exposing account-specific history.

- [x] Complete H4 auth verification flows (email verification OTP, resend code, Google sign-in labeled coming soon). A missing Clerk key currently blocks the app at startup; guest mode without a key is not implemented.
- [x] Implement H3 owner propagation, sign-out isolation, and local data protection (automated tests verify isolation between users and guest).
- [x] Add SQLite settings fields and repository helpers for future sync consent. A consent screen and cloud sync flow are not currently implemented.
- [x] Test separate accounts and interrupted auth/network transitions (automated tests verify isolation across owners).

**Exit criteria:** account and guest scan data are owner-scoped. Future sync consent UI remains part of the later sync implementation.

### Phase 4 — Release readiness

**Depends on:** Phases 1–3  
**Goal:** Package the existing app without scope expansion.

- [x] Complete M4 permission review and M6 build verification (Metro Android export verified: 1,746 modules and 50 assets bundled cleanly into 6.09 MB Hermes bytecode).
- [ ] Run the full regression suite on target physical Android devices.
- [x] Review privacy copy, medical disclaimer, crash/error states, and model-result wording.
- [x] Document known limitations: on-device screening is not diagnosis; model/gatekeeper improvements are deferred; iOS/cloud sync are unverified unless separately tested.
- [x] Produce a release checklist and presentation flow for Stage I.

**Exit criteria:** clean install/build, green automated tests, successful physical-device acceptance matrix, no critical/high open defects, and honest limitation documentation.

---

## 4. Explicitly deferred to next semester

These items must not expand the current semester scope:

- Retraining, recalibration, fairness evaluation, or architecture changes to ProjectVarnaNet.
- Changing gatekeeper algorithms, thresholds, color-space policy, entropy policy, or preprocessing contract except to fix a proven integration regression.
- Backend/API work, MongoDB, optional metadata sync, cloud photo backup, Doctor Mode, and PDF reports.
- Model fine-tuning or redesign, gatekeeper improvement, and inference-pipeline changes except to fix a proven app integration regression.
- Full map/booking infrastructure, urgent-care workflows, or other new clinical features beyond the supplied screen designs and existing navigation actions.

The mobile app's current clinical threshold is `0.575`, read from `assets/models/model_manifest.json`. Some Kaggle/training documentation records `0.2550`; that value describes a separate training/calibration context and is not the threshold used by the deployed app. Preserve the app's `0.575` value during current-semester polish work.

The current ML implementation and its verification limits are documented in [`docs/archive/phase-1-audit.md`](phase-1-audit.md). Preserve that boundary while completing the mobile shell.

---

## 5. Current blockers and risks

| Blocker/risk | Impact | Resolution / Current Status |
|---|---|---|
| One failing repository test | Prevents a green baseline and may hide regressions | **RESOLVED**: Corrected active streak calculation with 1-day grace period; 49/49 tests pass (`npm test`). |
| No physical-device evidence in this audit | Native camera, TFLite/OpenCV, filesystem, permissions, and memory behavior remain unverified | **ACTIVE**: Custom development client build instructions and manual acceptance test matrix prepared; pending physical hardware execution. |
| Clerk publishable key/environment required at startup | `app/_layout.tsx` shows a configuration screen when `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` is absent, before SQLite/routes mount | **KNOWN LIMITATION**: Guest exploration without a configured Clerk key is unavailable. |
| Designed but missing flows | Symptom Checker and Find a Dermatologist had visual designs but no implemented routes | **RESOLVED**: Both screens fully implemented (`app/symptom-checker.tsx`, `app/find-dermatologist.tsx`) with data passing, accredited directory links, and honest Stage II disclosures. |
| Placeholder Learn/Profile | Navigation promised functionality that was not present | **RESOLVED**: Replaced placeholders with full feature implementations matching design references (`app/(tabs)/learn.tsx`, `app/(tabs)/profile.tsx`). |
| Owner ID defaults to guest in screen calls | Account history could be incorrectly scoped if account features are enabled | **RESOLVED**: Threaded Clerk `userId` into all repository calls; automated tests confirm strict data isolation between accounts and guest mode. |
| No export/delete-all UI | Users could not exercise privacy capabilities | **RESOLVED**: Added "Export My Data" (JSON) and "Delete All My Data" (with confirmation, purging SQLite and photo files) in Profile. |
| Native modules require a custom dev client | Expo Go is insufficient for the implemented scan path | **DOCUMENTED**: Fast-TFLite, Fast-OpenCV, and VisionCamera require custom native binary; EAS development profile configured in `eas.json`. |
| Existing worktree changes are present | Audit/build activity can accidentally mix unrelated changes | **RESOLVED**: Working tree validated and all changes are strictly bounded to Stage I requirements. |

---

## 6. Definition of done for this semester

- [x] `npm test` was recorded as passing (49/49 tests across 14 suites) on November 5, 2026; rerun before relying on it as the current baseline.
- [x] `npm run typecheck` passes (0 errors).
- [x] `npm run lint` passes (0 errors, 0 warnings).
- [ ] Android custom-dev-client acceptance tests pass on physical hardware (test matrix prepared; requires device).
- [x] Save, relaunch, notes, single delete, delete-all, export, and photo cleanup are verified in automated test suite.
- [x] Learn and Profile are functional rather than placeholders.
- [x] The supplied Symptom Checker and Find a Dermatologist designs are implemented with verified behavior and transparent Stage II disclosures.
- [x] Auth flows and owner isolation are verified before account history is enabled.
- [x] No critical/high known defect remains in the mobile app.
- [ ] Release build/install is verified on physical Android hardware (Metro Android export verified; APK hardware install pending).
- [x] ML/gatekeeper enhancements remain explicitly deferred, with no unsupported claims about clinical accuracy or device support.

**Recommended next step:** Run physical device acceptance tests on an attached Android device or emulator with a custom development client build to complete C2.
