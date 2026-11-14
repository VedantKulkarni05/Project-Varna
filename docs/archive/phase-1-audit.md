> Archived context. Findings, plans, paths, and verification claims below belong to the original review. Use [current status](../current-status.md) and [architecture](../architecture/README.md) for the implemented app. Original dates and historical claims are retained.

# Phase 1 Audit

**Current app-scope note (November 14, 2026):** This file contains historical audit findings and status claims. For the current semester, app work is limited to improving, polishing, debugging, and verifying the existing mobile app; model fine-tuning, gatekeeper improvement, and inference changes are deferred to the next stage/semester except for proven app integration regressions. The deployed mobile threshold is `0.575` from `assets/models/model_manifest.json`; `0.2550` belongs to separate training/Kaggle documentation. This documentation update did not rerun tests, builds, or device checks.

**Stage I Completion Audit Update (November 5, 2026):**
The mobile application has reached Stage I completion ahead of the presentation. All 9 visual design references from `assets/SC/` plus Lesion Evolution Tracking (`app/compare-scans.tsx`) are implemented and wired. Local SQLite persistence (`expo-sqlite`) with photo filesystem storage, transaction rollback, and orphan cleanup is fully verified. Multi-account data isolation between authenticated users and guest mode is enforced, complete with automatic Guest-to-Account Scan Merge (`mergeGuestScans`). Production Clerk authentication with Full Name, optional & auto-generated unique Username (handling Clerk instance requirements), and 6-digit OTP email verification is verified on device. The dashboard streak calculation supports an active streak with a 1-day grace period. Automated test suite now passes with 49/49 tests green across 14 test suites, with clean TypeScript typecheck, zero ESLint errors, and clean Android Metro bundling (1,746 modules into 6.09 MB Hermes bytecode). Physical Android dev-client acceptance testing remains pending attached hardware execution.

**Historical Status update (October 30, 2026):** The confidence/entropy gate is active after inference, structural policy tests use the approved 20% edge-density limit, the runtime threshold is `0.2550`, deterministic image fixtures and model/preprocessing contract tests are checked in, and the current validation results are recorded by the repository test commands. Android repeat-inference memory testing remains a physical-device verification step documented in `docs/testing/android-memory-test.md`.

## 1. Executive Summary

Workspace access was confirmed. The Phase 1 camera → local image processing → TFLite inference → risk-result flow is implemented and connected in the Scan screen. Model asset integrity matches its manifest SHA-256.

The three-layer gatekeeper is active in the implemented pipeline, and the checked-in policy suite passes. Full image-fixture coverage, native integration coverage, and independent device verification remain outside the repository's automated checks.

## 2. Phase 1 Completion Matrix

| Requirement | Expected in Phase 1 | Actual Implementation | Status | Evidence |
| --- | --- | --- | --- | --- |
| Expo custom dev-client setup | EAS development profile and native libraries | `eas.json`, Expo SDK 54, native ML/camera dependencies present | COMPLETE | `eas.json`, `package.json` |
| Android camera permission | Camera capture permission and Vision Camera setup | Android manifest and Scan screen request/use camera permission | COMPLETE | `app.json`, `app/(tabs)/scan/index.tsx` |
| iOS camera configuration | Android/iOS configured | No `ios/` project and no explicit iOS camera usage description in Expo config | NOT VERIFIABLE | `app.json` |
| Model integration | Bundled TFLite model, manifest, cached inference | Model is bundled, Metro accepts `.tflite`, manifest drives labels/threshold | COMPLETE | `src/ml/inference.ts`, `metro.config.js` |
| Preprocessing | RGB, 224×224, float32, ImageNet normalization, NHWC | Code performs these steps | COMPLETE | `src/ml/preprocessing.ts` |
| TFLite output/risk aggregation | Softmax 8 logits; malignant indices 0–3; mobile app threshold 0.575 | Implemented from manifest | COMPLETE | `src/ml/inference.ts`, `assets/models/model_manifest.json` |
| Gatekeeper: colour and structure | Skin detection, variance, edge-density checks | Implemented before inference | COMPLETE | `src/ml/gatekeeper.ts` |
| Gatekeeper: confidence/entropy | Third validation layer based on model output | Runs after inference using model probabilities | COMPLETE | `src/ml/index.ts`, `src/ml/gatekeeper.ts` |
| Risk assessment | High/uncertain/low logic at mobile threshold 0.575 and confidence threshold 0.45 | Runtime threshold comes from the model manifest | COMPLETE | `src/ml/riskAssessment.ts`, `assets/models/model_manifest.json` |
| Camera/gallery wiring | Capture/select → assessment → result/error UI | Both paths call `runSkinAssessment`; loading, rejection, and result states exist | COMPLETE | `app/(tabs)/scan/index.tsx` |
| Static/mobile validation tests | Policy, lesion, clear skin, objects, blur test cases | Automated policy tests pass; image fixtures and native integration tests remain unavailable | PARTIAL | `__tests__/ml-policy.test.js`, `docs/archive/mobile-completion-roadmap.md` |
| Phase 2 storage/history | Not required in Phase 1 | Not implemented, as expected | COMPLETE | `docs/archive/mobile-completion-roadmap.md`, `app/(tabs)/history.tsx` |

## 3. Critical Findings

### Confidence gatekeeper was previously inactive (resolved)

- **Severity:** High
- **Location:** `src/ml/index.ts`, `src/ml/gatekeeper.ts`
- **Resolution:** Confidence and entropy validation now runs after inference using the model probabilities. Low-confidence outputs are rejected with retake guidance, and the policy is covered by automated tests.

### Quality gates previously failed static checks (resolved)

- **Severity:** High
- **Location:** `src/ml/inference.ts:105`, `src/utils/cache.ts:3`
- **Resolution:** `npm run typecheck` passes and `npm run lint` passes cleanly in the current workspace. The earlier `require()` warning in `src/ml/inference.ts` was removed with a typed static model-asset import.

### Image-fixture validation remains limited

- **Severity:** High
- **Location:** `docs/archive/mobile-completion-roadmap.md`, `temp/test_model.py`
- **Current state:** The checked-in policy suite covers confidence, entropy, colour agreement, structural boundaries, and risk thresholds. Deterministic lesion/object/clear-skin/blur fixtures and model/preprocessing contract tests are now included; native camera/gallery and Android memory coverage still require a physical-device run.
- **Follow-up:** Run the documented native integration and repeat-inference memory procedures before making broader device-performance claims.

## 4. Important Improvements

### Gatekeeper recalibrated for clinical lesion sensitivity (resolved)

- **Severity:** Resolved (Recalibrated November 2026)
- **Location:** `src/ml/gatekeeperPolicy.ts`, `src/ml/gatekeeper.ts`, `temp/test_model.py`
- **Resolution:** Gatekeeper policy thresholds were recalibrated against clinical cancer lesion captures. The dual-space skin detector allows dark, ulcerated, or vignetted lesions to pass (>=15% agreed or >=22% single detector, while blocking non-skin objects at <5%). Canny edge density bounds are calibrated to [0.0003, 0.25] to accommodate smooth gel-coupled melanomas and textured keratoses; focal contrast and center variance checks detect subtle lesions. TypeScript and Python implementations are synchronized.

### Rejection diagnostics are internally consistent (resolved)

- **Severity:** Resolved
- **Location:** `src/ml/gatekeeperPolicy.ts`, `src/ml/gatekeeper.ts`
- **Resolution:** Diagnostic reasons and user-facing messages are derived directly from `GATEKEEPER_POLICY` constants.

### “No skin detected” emission (resolved)

- **Severity:** Resolved
- **Location:** `src/ml/gatekeeper.ts`, `src/ml/types.ts`
- **Resolution:** A failed colour check properly assigns `no_skin_detected` with actionable user guidance, distinct from structural blur/noise `poor_quality`.

## 5. Minor Improvements

- Remove unused imports in the Scan screen, `app/index.tsx`, and `src/ml/gatekeeper.ts`.
- Remove unnecessary `RECORD_AUDIO` permission unless audio capture is planned.
- Preload the model when appropriate; `preloadModel()` exists but has no caller.
- Avoid logging file paths, raw logits, and full probabilities in production builds.
- The scan guide is visual only; it does not crop the captured image to the guide frame. This is acceptable for Phase 1 but should be documented.

## 6. Architecture Review

| Area | Classification | Finding |
| --- | --- | --- |
| Camera → gatekeeper → preprocessing → inference → risk → UI | MATCH | The main Scan route executes this connected local flow. |
| On-device model packaging | MATCH | Model asset, manifest, Metro setup, and model cache are present; manifest SHA matches the actual 20 MB model. |
| Three-layer gatekeeper | MATCH | Confidence validation runs after inference and is covered by policy tests. |
| Python gatekeeper port | DIVERGENCE | Mobile colour-mask policy, image size, edge algorithm, and thresholds differ materially from the reference. |
| Design-system onboarding/tab styling | MATCH | Fonts, palette, tag layout, custom floating tab bar, and haptics largely follow `docs/design.md`. |
| Skin Scan Figma layout | DIVERGENCE | Actual screen is a full-screen dark camera UI, not the specified white structured screen with back/help controls and info card. This does not block the minimal Phase 1 UI. |

## 7. ROADMAP Review

Completed Phase 1 work:

- Native dependencies, EAS development profile, Android camera setup.
- Bundled TFLite model/manifest and matching integrity hash.
- 224×224 ImageNet preprocessing.
- TFLite inference, softmax, malignant aggregation, and thresholded risk logic.
- Camera and gallery assessment paths with loading, rejection, and result UI.

Remaining verification limits:

- Native iOS permission/build configuration is not verifiable from this Android-focused workspace.
- Image-fixture and native integration validation is not reproducible from checked-in test assets.

Premature work:

- Clerk authentication screens and provider are implemented even though authentication is Phase 3. This does not block Phase 1 or the Phase 2 storage work.

Phase 2 items are tracked separately from the Phase 1 gate. Storage, dashboard, history, and detailed results are now implemented; privacy tooling and native persistence verification remain outside the Phase 1 acceptance gate.

## 8. Documentation Review

- `README.md` claims local-only persistence and local history storage; SQLite persistence, photo lifecycle, history, detail, and dashboard flows are now implemented. Privacy export/delete-all and native persistence verification remain Phase 2 work.
- `README.md` claims blur and illumination validation; the code only uses variance and edge density.
- `README.md` names `Model_float32.tflite`; actual asset is `projectVarnaNet_float32.tflite`.
- A historical `TECHNICAL_HANDOVER.md` (absent from the current checkout) contained SQLite/MMKV ambiguity; the current source of truth is SQLite via `expo-sqlite`, with no MMKV scan storage.
- The handover says Clerk is planned, but Clerk provider/login/register code exists.
- Handover evaluation numbers conflict with `model_manifest.json`, including equalized-odds and sensitivity figures. Model performance must be documented with dataset, split, metric definition, and source of truth.
- `docs/design.md` is visually useful, but the implemented onboarding subtitle discusses “nutritional profile” rather than skin-lesion assessment.

## 9. User Flow Review

Actual Phase 1 flow:

```text
Launch
→ Clerk provider and font loading
→ signed-in tabs or onboarding
→ Scan tab
→ camera permission/device check
→ capture or gallery selection
→ gatekeeper colour + structural checks
→ preprocessing
→ TFLite inference
→ risk assessment
→ in-place result/rejection modal
→ “Scan Another”
```

Connected states exist for permission denial, unavailable device, loading, gatekeeper rejection, inference failure, and successful result. The failure is the confidence/entropy state: it cannot occur through the gatekeeper in the current sequence.

## 10. ML Pipeline Review

Implementation correctness:

- Input dimensions, NHWC float32 tensor construction, RGB normalization, class labels, malignant indices, softmax, and threshold use match the manifest.
- The model binary hash matches the manifest hash.
- The TFLite runtime receives an `ArrayBuffer`, but strict TypeScript currently rejects the buffer typing.

Not verifiable:

- Actual device runtime behavior.
- Inference latency.
- Claimed sample predictions.
- Model accuracy, calibration, clinical reliability, or fairness performance.

The repository provides model metrics in its manifest, but contradictory documentation prevents treating them as a verified project-wide performance claim.

## 11. Testing Review

Existing:

- `npm test` passes with 32 tests across Discord workflow, gatekeeper policy, and risk policy suites.
- `npm run typecheck` passes.
- `npm run lint` passes cleanly in the current workspace. An earlier run recorded one `require()` warning in `src/ml/inference.ts`; it was subsequently resolved.

Remaining Phase 1 coverage gaps:

- Preprocessing expected pixel values and tensor layout.
- Softmax/output handling and threshold boundaries.
- Gatekeeper valid/reject/uncertain cases.
- Python/mobile parity fixtures.
- Camera and gallery success/failure transitions.
- TFLite integration in a custom development client.

## 12. Technical Debt

| Debt | Blocks Phase 2? | Can postpone? |
| --- | --- | --- |
| Image fixtures and native integration tests | No | Yes |
| Reference/mobile gatekeeper drift without fixture comparison | No | Yes |
| Documentation contradictions | No, but risky | Briefly |
| Placeholder Home/History/Learn/Profile screens | No; Phase 2/3 scope | Yes |
| Premature Clerk implementation | No, unless retained | Yes after static-check cleanup |

## 13. What Was Done Well

- The core Scan screen is genuinely wired to the ML entry point for both camera and gallery inputs.
- The ML code is sensibly separated into preprocessing, inference, gatekeeper, risk assessment, types, and orchestration modules.
- Manifest-driven labels, malignancy indices, and threshold avoid duplicated model metadata.
- The model binary’s SHA-256 matches the manifest.
- Camera permission/device/error/loading states are explicitly handled.
- The phase boundary is mostly respected for storage and end-user history features.

## 14. Phase 1 → Phase 2 Readiness

### Completed for Phase 1

- Model confidence/entropy validation executes after inference.
- Policy tests cover confidence, entropy, structural boundaries, colour agreement, and risk thresholds.
- Strict TypeScript and ESLint checks pass.
- Mobile gatekeeper thresholds are documented and aligned with the approved policy.

### Follow-up validation

- Add reproducible image fixtures and native camera/gallery integration tests.
- Verify iOS camera permission/build behavior using a generated iOS build.

### SHOULD FIX

- Correct documentation claiming storage, blur/illumination checks, incompatible model filenames, and contradictory evaluation metrics.
- Fix rejection reason mapping and inaccurate threshold messages.
- Verify iOS camera permission/build behavior using a generated iOS build.
- Remove unnecessary audio permission and production-sensitive debug logs.

### CAN WAIT

- Phase 2 local persistence, dashboard/history/result-detail UI.
- Learn, profile, symptom checker, doctor finder, backend, and cloud sync.
- Visual parity refinements for the Figma Skin Scan design.

## 15. Final Assessment

The repository contains an implemented local scan-to-inference pipeline. The mobile risk threshold is `0.575` in the manifest; older statements in this audit that call `0.2550` the runtime threshold are superseded. Historical test/typecheck/lint results above were not rerun during the November 14 documentation review. Image fixtures do not constitute clinical validation; native integration coverage and physical-device verification remain separate evidence requirements.

Phase 2 can proceed with local persistence and history work. The working preprocessing, manifest-driven inference, camera/gallery wiring, and risk-assessment structure should remain unchanged unless new validation evidence requires recalibration.
