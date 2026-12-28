# Project Varna — Current Status

**Updated:** December 28, 2026.

**Academic milestone complete.** Stage II feature development is frozen at Android Preview build 5. The owner verified the seven sync scenarios. All 192 automated tests passed at closeout. The final source handoff and presentation rehearsal remain separate tasks. See the [roadmap](roadmap.md) for deferred work and the [review](stage-ii-review.md) for open privacy, recovery and security limitations.

Project Varna uses Expo SDK 54 and React Native for on-device skin-lesion screening. The academic demonstration uses synthetic examples. Production and clinical deployment are outside this milestone.

Separately, the owner selected Run 3 as the main lesion model and authorized restoring its training source under `ml-training/run3/`. The newer experimental pipeline and its local results/exports have been removed from the project. Distinct Gatekeeper/custom-dataset plans and future improvement requirements are retained as deferred documentation. This changes no mobile model, gatekeeper, inference behavior or threshold.

## Implemented application

- Onboarding and guest entry; Clerk email/password registration, OTP verification, login, and local session mirroring.
- Dashboard statistics and recent scans; owner-scoped history, scan detail, notes, and comparison.
- Camera/gallery assessment using OpenCV validation, the bundled TensorFlow Lite model, and risk assessment.
- A white, scrollable scan screen based on the Skin Scan PDF, with a rounded camera card, targeting overlay, torch, camera switching, zoom, stacked actions, and tip card.
- Symptom questionnaire, lesion education, dermatologist map/directory handoff, and local follow-up reminders.
- Text report sharing, JSON export, and owner-scoped deletion of health records, reminders, and photo folders.

The main application has 14 intended screen routes. Supporting UI and helpers live outside `app/`.

## Recent structural changes

- The mobile refactor moves screens into `src/features/`. Expo Router keeps the original route files. Development and Production use local storage. The Preview profile supports the hosted Preview and separate Demo app.
- Scan hooks manage camera controls, assessment and saving. A per-owner workflow retains the crop during a save and cleans up after retakes, account changes and interrupted operations.

- The scan screen defers zoom and torch commands until the current camera preview starts, gates camera activity on focus and foreground state, and catches capture failures. Android confirmation of startup, switching, and resume behavior is pending.
- `src/features/scan/components/` owns the viewfinder and urgent result. Shared scan images, cards and risk badges live in `src/components/scan/`.
- Shared auth helpers live in `src/auth/authHelpers.ts`.
- Profile delegates privacy workflows to `src/storage/userData.ts`; the native export picker/file/share adapter is `src/storage/dataExportDriver.ts`.
- Account deletion now removes only that owner's photo folders. The earlier screen callback wiped the shared photo root; regression tests cover separate accounts, guests, and previously soft-deleted records.
- Scrollable tab screens reserve bottom space for the floating tab bar. The live layout still requires device confirmation.
- Current guidance, historical audits, PDFs, and diagram exports are organized under `docs/`.
- The dermatologist finder uses a serif heading, a focused location-search form, simple specialty and directory links, and an appointment checklist. Feature UI lives in `src/features/dermatologist/components/`. The screen handles Maps and browser handoff.

## Verification evidence

The refactor passed 196 mobile tests, TypeScript and focused ESLint. Local Android Hermes exports for the default and Preview configurations matched the baseline asset hashes. All 19 route and layout paths were preserved. Device verification of the refactored app is pending.

The November 14 component/documentation reorganization was verified with **152 passing tests**, a clean TypeScript check, focused ESLint checks, and an Android Metro bundle export. All **136 local Markdown links** passed validation; the 27 moved reference/diagram assets retained their original hashes. EAS ignore rules were checked locally to exclude documentation and screenshot references while retaining runtime code and the model.

During the preceding Profile refactor, the owner-isolation tests also rejected an intentionally inverted owner filter; the source was restored afterward.

The dashboard visual redesign was reverted at the user's request. Its route matches the prior committed version exactly; the 38 focused styling and storage checks passed after restoration. The dermatologist UI and EAS ignore changes remain separate.

The camera startup guard passed four focused tests for omitted controls before readiness, inactivity, camera changes, and zoom bounds. Removing the readiness guard made the tests fail; the source was restored. TypeScript, focused lint, and independent review passed. These are app-side checks; the reported CameraX error still requires Android device confirmation.

The dermatologist finder UI refresh passed TypeScript, focused ESLint, and the NativeWind audit. An isolated browser preview at 320px and 390px showed no horizontal overflow; interaction checks covered explicit search, specialty searches, near-me, clearing the input, directory links, and back navigation with external actions mocked. An isolated Android Metro bundle of the feature UI also succeeded. The browser preview temporarily bypassed the existing PostCSS configuration's missing `@tailwindcss/postcss` plugin; that configuration was restored afterward. These checks do not establish a full web build or physical-device keyboard, text-scaling, or Maps handoff behavior.

These results establish automated and bundling evidence. They do not establish APK installation, native camera/picker/share behavior, device memory stability, or clinical performance. Older counts such as 49 and 88 belong to archived review snapshots.

## Stage I Android release audit

On December 7, 2026, a clean install passed the Expo SDK 54 dependency check, TypeScript, ESLint, all **157 tests**, Android prebuild, and the Android Hermes bundle export. The model in the EAS archive and Android bundle matched the manifest SHA-256. The mobile threshold is **`0.575`**.

- The `preview` profile builds a standalone APK for internal distribution and uses the EAS `preview` environment. The inspected app archive excluded Git history, local environment and signing files, test images, and training files. The generated manifest disables Android Auto Backup.
- Compatible updates to `cross-spawn` and `shell-quote` cleared both critical npm findings. A [local compatibility adapter](../vendor/query-string-decoder/index.cjs) lets `query-string` 7 use the fixed `decode-uri-component` 0.5.1 while keeping Expo SDK 54 and the existing navigation packages. Both navigation query tests passed, along with the full **159-test** suite, TypeScript, lint, the SDK compatibility check, and Android Hermes export. The EAS archive includes the adapter. Remove the adapter and npm override once the navigation dependencies ship a fixed decoder directly.
- The latest full npm audit reported **11 high**, **31 moderate**, and **0 critical** findings. With development dependencies omitted, it reported **11 high**, **24 moderate**, and **0 critical**. Both audits cleared the four findings tied to URL decoding. No affected package copy from the remaining high findings appeared in the Android JavaScript source map.
- Expo Doctor passed **17 of 18** checks. React Native Directory lacked New Architecture verification for the TensorFlow Lite library and metadata for a Clerk wallet dependency. Native inference still needs a device check.
- **Preview authentication configured:** EAS `preview` supplies `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` for the existing Varna development instance. The value was verified in the linked Expo project. The app requires the key at launch, including for guest mode.
- **Device evidence:** The owner downloaded an existing APK, disconnected the phone from the internet, and reported completing the app flow successfully. This verifies offline use for the APK they tested. The final Stage I artifact still needs its own install check and verification of network-dependent sign-in. See the [roadmap](roadmap.md) and [Android memory procedure](testing/android-memory-test.md).

### Historical findings before Stage I remediation

- **High — deletion authorization.** [Single-scan deletion](../src/storage/repositories/scanRepository.ts#L114) checks the owner in SQLite, then calls photo cleanup even if SQLite deleted zero rows. Require a successful owner-scoped deletion before touching photo files.
- **High — health data during account changes.** [Comparison](../app/compare-scans.tsx#L42), [scan detail](../app/scan/%5Bid%5D.tsx#L49), and [history](../app/(tabs)/history.tsx#L57) do not bind loaded state to the current owner. A failed reload can leave prior data in state, and an older request can publish results after the owner changes. Clear owner-bound state on account changes and discard results from outdated requests. Automatic guest-data transfer also runs from [multiple paths](../app/(tabs)/index.tsx#L122). On shared devices, make the transfer explicit and perform it once in one transaction.
- **Medium — deletion and retention.** [Photo deletion](../src/storage/photos/photoStorage.ts#L173) and [bulk reminder cancellation](../src/notifications/notificationService.ts#L334) suppress native failures, so Profile can report that everything was wiped. The [scan screen](../app/(tabs)/scan/index.tsx#L88) discards references to temporary images without consistently removing those files. Track and retry incomplete cleanup, and remove app-created temporary images when a scan finishes or is discarded.
- **Medium — notification privacy and delivery.** [New reminders](../src/features/reminders/components/SetReminderModal.tsx#L80) default to personalised copy, which can include a name or body site. [Scheduling](../src/notifications/notificationService.ts#L161) uses a single date trigger for options labelled as recurring and can save an active reminder without an alarm if native scheduling fails.
- **Medium — permissions and export.** [Gallery selection](../app/(tabs)/scan/index.tsx#L120) requests library permission before showing the system picker, although SDK 54 can open the picker directly. [The export fallback](../src/storage/dataExportDriver.ts#L35) passes a local file URL to React Native's text share API, which omits that URL on Android. Use Android's selected-photo access and a file-sharing API for JSON exports.
- **Stale release code.** Login and registration display placeholder Google buttons. Release reminders expose a five-second test option and test actions. The storage API still exports the unused device-wide `deleteAllPhotos()` helper, and cloud sync settings helpers have test callers only. Keep existing database migrations for APK upgrades.

This was a source and build-artifact review. The fresh dependency audit reproduced the counts above. The matching Android JavaScript source map did not include affected copies of the high findings. The inspected EAS archive excluded environment files, signing material, and training and test images. The strict TypeScript unused-symbol check passed. This records the findings at the time of review. The implementation status is below.

### Stage I remediation

- Private screens remount on owner changes, and delayed actions check that their owner is still active. Sign-out locks the app and leaves a retry marker if interrupted. Signed-in users can choose whether to move local guest scans and reminders in an owner-scoped transaction. The symptom questionnaire passes its draft through session-scoped memory.
- SQLite v3 records photo and alarm cleanup jobs alongside authorised scan deletion. Profile shows pending cleanup and can retry it. Startup and foreground retry outstanding jobs. App-created scan images are removed as the scan flow finishes, and JSON files staged for sharing stay in app-private cache and are swept on foreground after 24 hours.
- Follow-ups now repeat, default to generic notification text, and retain existing one-time reminders until edited. The five-second presentation test remains available in both reminder screens and does not change any saved reminder. Android gallery access uses the system picker without broad media permissions, and the JSON export fallback shares a file through Expo Sharing.
- The updated suite passed 159 tests, including v2 migration, owner-scoped deletion with retry, export cancellation on account changes, repeating reminders, and the stand-alone test alert. TypeScript, lint, SDK 54 compatibility, Android Hermes export, and native prebuild passed. The connected host did not have an Android device, so install, upgrade, online sign-in, and native reminder and sharing checks remain pending for the new APK.
- npm reported **0 critical**, **15 high**, and **24 moderate** entries in the production dependency tree. Four more package entries were linked to the Clerk wallet dependency chain. The bundle includes Clerk, while the affected wallet and WebSocket package copies did not appear in its Android JavaScript source map.

### Authentication and scan image follow-up

- A Stage I device test reported that registration stalled after entering the email code, login did not complete, and saved photos were blank in the Dashboard and History lists. Clerk showed the registered account. This narrowed the registration problem to completing the local authentication flow after account creation.
- Email registration and password login now call Clerk’s `finalize()` at completion and show failures the SDK returns. Login can send and verify an email code when Clerk requests Device Trust or a second factor and offers email for that account. The existing auth layout navigates after Clerk confirms the active session.
- The shared photo component gives Expo Image a native size, resolves photos against the current private scan folder, and can show the saved full image when a list thumbnail is unavailable. Scan detail and comparison use the same component.
- TypeScript, ESLint, **166 tests**, Android Hermes export, and app archive checks passed for the first follow-up APK. The `preview` Android profile increments the remote build number.
- December 7, 2026 device retest confirmed thumbnails now render. Clerk's Varna development instance required organization selection after email verification, leaving the account created with a pending session. The auth layout now shows the pending requirement and lets the user restart that sign-in without clearing local data. The Dashboard remains gated on an active session.
- With the owner's approval, Clerk's development instance now allows personal accounts. A synthetic account completed signup and email verification, then signed in again on a fresh client using the email Device Trust challenge. Both flows returned active Clerk sessions. TypeScript, ESLint, **168 tests**, and an Android Hermes export passed. The recovery screen still needs an Android device check.
- December 7, 2026 auth repair limits account scan access to active Clerk sessions, including sessions restored by Clerk's offline cache. Startup can resume pending sign-in. Guests can continue while Clerk loads and switch to account access from the auth screens. Email password recovery is available from login and from a required reset.
- A synthetic Clerk development account completed registration, passed an email reset code challenge after an incorrect code and resend, and signed in from a fresh client using the new password and Device Trust. TypeScript, ESLint, **174 tests**, and Android Hermes export passed. The final Android upgrade and offline account restore still need device verification.

## Stage II Android Preview · December 24, 2026

Local Staging has been retired. Production keeps real assessments local. The [hosted preview](preview-sync.md) has a separate synthetic demo package and a gated real-result mode. The regular Preview service is live on Render Singapore with Atlas connected. Health and unauthenticated access checks passed. The owner reported successful uploads, cross-device downloads, offline sync, single deletion, erasure on disable, account wipe and account isolation. Privacy review remains open.

The [Stage II review](stage-ii-review.md) records the latest 187 mobile and 5 server test passes, dependency audit, Android export, stale code and remaining release decisions.

### Earlier local staging evidence

The mobile suite passed 184 tests, including sync queue recovery, owner isolation, synthetic data selection and build variant checks. Both server tests passed, including rollback after a failed queue insert. Both TypeScript checks, Expo lint, Android Hermes export and a staging Android prebuild passed. A loopback Docker Compose check verified TLS and HTTP 401 for an unauthenticated request. A separate integration run used locally signed synthetic sessions with Clerk middleware, two SQLite clients and a MongoDB replica set. It exercised account isolation, pagination, retries, concurrent enables, single deletion, account wipe, re-enabling, and restore filtering.

A local Android prebuild verified the staging app ID and the debug certificate copied from a simulated EAS file variable. The hosted staging build, physical Android testing with a dedicated Clerk instance, cross-device native cleanup and elapsed backup expiry remain pending.

## Runtime and privacy boundaries

- The app uses `assets/models/projectVarnaNet_float32.tflite` and its manifest. The mobile threshold is **`0.575`**, loaded through `getClinicalThreshold()`. Training/Kaggle references to `0.2550` are separate calibration context.
- SQLite schema v4 stores scan/reminder records and pending privacy cleanup; photos are app-private files referenced by relative paths. Clerk authenticates accounts; SecureStore holds the local session mirror.
- Guest ownership uses `''`; signed-in ownership uses the Clerk user ID. The user can choose to move guest records into the signed-in owner after authenticating.
- `app/_layout.tsx` requires `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` before routes mount. Guest operation without a configured key is unavailable.
- The hosted Demo accepts only synthetic results. Screening and photos remain on-device. Regular Preview supports opt-in result sync through Clerk-authenticated Express and Atlas.

## Run 3 restoration and future research

The [training workspace](../ml-training/) makes Run 3 the main source. Its 93-cell notebook, 22 Python modules and six historical figures were initially recovered from Git snapshot `84b66ba32e8f9a3048f3ad62da88a84d06a16710` (October 30, 2026). Subsequent owner-authorized maintenance renamed the model class/module to `ProjectVarnNet` / `model/project_varn_net.py` and project-facing references to `ProjectVarna`. Model architecture, parameter names, checkpoint bytes and six historical figures are preserved. Original restore and maintained-source hashes are distinguished in `ml-training/run3/RESTORATION.json`.

Fresh-run corrections retain image/lesion/patient identifiers, join optional ISIC identity metadata, recognize ISIC lesion groups and reject blank grouping identifiers. Loader creation now precedes the batch preview; the guarded DDI sweep follows prediction generation. Kaggle paths are configurable, DDI download is optional, secrets are accessed only when enabled, and mid-run package installers were removed. The [setup guide](../ml-training/run3/RUN3_SETUP.md) distinguishes bounded helper requirements and exact per-session version capture from an unavailable original Run 3 environment lock.

Twenty focused CSV/ordering tests pass. Accepting blank IDs deliberately made the unrelated-image grouping regression fail, after which the correct source was restored. Syntax and rename-only model-code comparisons pass; model tensors, classifier input transforms and mobile ML files are unchanged. CLAHE, hair-removal and segmentation remain Python utilities outside the classifier image loader. These checks do not establish a complete fresh Kaggle GPU run. Corrected future splits do not reconstruct the original checkpoint's holdout; image-only grouping and cross-source duplication still limit independence claims.

Subsequent Kaggle runtime cleanup removes stale laptop/Windows/framework labels and fixed VRAM assumptions. The notebook requires an enabled CUDA GPU, reports actual hardware and uses `cuda:0`; model batch size 16 and accumulation 4 remain unchanged. A shared loader policy applies configured pinning/workers/prefetch/persistence across training and evaluation, falling back to main-process loading for notebook-incompatible multiprocessing start methods. Worker initialization reseeds each augmentation pipeline's private generators to avoid correlated forked streams. The old memory-threshold stop and per-epoch cache flush are removed, and epoch timing/peak memory are logged. Thirty-three local checks now cover preparation plus runtime policy using test doubles; real Kaggle GPU throughput remains unmeasured. The original notebook had 93 cells; the maintained handoff copy removes inactive debugging/empty cells and records its current count in the provenance file.

The owner supplied the Run 3 checkpoint as an extracted `ml-training/run3-artifacts/best/` directory. It is byte-identical to the preserved `ml-training/best/` directory. A reconstructed `run3-artifacts/best.pth` preserves all 910 payload files exactly; storage lengths, finite model storage and selected architecture shapes pass static checks. The [checkpoint verification report](../ml-training/run3-artifacts/checkpoint-verification.json) records its checksum and limitations. Strict PyTorch loading and forward inference remain unverified because PyTorch is unavailable locally. The recovered notebook has no execution outputs, and its historical figures are not independently tied to a verified checkpoint. These checks establish neither reproducible training results nor a complete recreation of the original Kaggle environment.

The newer experimental source, tests, result archives, audit caches, exports and upload packages have been removed from the active project at the owner's request. Their implementation and verification claims do not apply to restored Run 3. The [future improvement checklist](../ml-training/future-work/MODEL_IMPROVEMENTS.md) consolidates requirements worth retaining. The [Gatekeeper and custom-dataset specifications](../ml-training/gatekeeper-docs/README.md), absent from the Run 3 snapshot, remain deferred plans.

No training, checkpoint execution, export or deployment was performed during restoration. The bundled mobile artifact and manifest are unchanged; its threshold remains `0.575`. A future replacement requires comparable evaluation against Run 3 and a separate integration decision.

## Known limitations and pending verification

Run 3 checkpoint provenance, matching environment and reproducible evaluation remain to be verified. Future research must preserve evaluation history, report external/generalization and subgroup limitations, and avoid tuning against DDI or internal-test outcomes while presenting them as untouched evaluation. Mobile integration is a separate deferred task.

- Sign-in uses email and password. Google sign-in is unavailable. The dermatologist finder opens external Maps searches and medical directories; it does not verify providers or book appointments. The app does not include integrated clinic listings or a finder backend.
- Reports are text summaries; PDF reports and Doctor Mode are future work. Scan comparison displays saved images and model outputs; it does not measure morphological change.
- Camera input is cropped to a centered square. Verify framing against the visual guide on a device before claiming an exact guide crop.
- Native camera/OpenCV/TFLite, export/share, notifications, permissions, and repeated-inference memory behavior need physical-device checks. See the [roadmap](roadmap.md) and [memory procedure](testing/android-memory-test.md).
- Model artifact metrics are reported values, not independent evidence of clinical accuracy or fairness across devices or skin tones.
- The mobile manifest test covers the inclusive `0.575` boundary separately from training-context fixtures. Native inference remains a device check.

See [architecture](architecture/README.md) for boundaries, [development rules](contributing.md) before coding, and the [archive](archive/README.md) for previous reviews.
