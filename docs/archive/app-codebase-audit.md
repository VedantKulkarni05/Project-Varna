> Archived context. Findings, plans, paths, and verification claims below belong to the original review. Use [current status](../current-status.md) and [architecture](../architecture/README.md) for the implemented app. Original dates and historical claims are retained.

# Project Varna — App Codebase Audit Report

**Historical report; source recheck November 14, 2026:** The test count and findings below describe the audit snapshot and were not comprehensively rerun for this update. Do not treat each recommendation as current without checking the source. Current project scope is app polish/debugging this semester; model, gatekeeper, and inference improvements are deferred to the next stage/semester. The mobile threshold is `0.575` from `assets/models/model_manifest.json`; training/Kaggle references to `0.2550` are not the app runtime threshold. The root layout also requires a Clerk publishable key before guest routes can run. Styling policy is now NativeWind for static presentation, with React Native styles retained for dynamic/animation/native API needs; no project-wide migration is planned. The November 14 review did not run tests or builds.

**Generated:** 2026-11-14  
**Scope:** App codebase only — `app/`, `components/`, `styles/`, `src/` (excluding `src/ml/`)  
**Excluded:** `src/ml/`, `ml-training/`, `assets/models/`  
**Auditor:** Antigravity code-review-and-quality skill  
**Status at audit time:** 88 tests passing · 0 TypeScript errors · 0 lint warnings

---

## Executive Summary

The Project Varna app codebase is **generally well-structured and production-ready** for a React Native/Expo app of this complexity. The layered architecture (screens → repositories → DB), the notification driver abstraction, and the well-decomposed reminder components are commendable. The test suite with 88 passing tests and clean TypeScript compilation attest to disciplined development.

The main technical debt falls into three clusters:

1. **Duplication between login/register** — both files re-declare identical helper functions
2. **Overly large files** — `profile.tsx` (768 lines) with 3 inline Modals; `register.tsx` (719 lines)
3. **A handful of architecture boundary violations** — raw SQL appearing outside the repository layer in two places

No critical security vulnerabilities were found. The codebase has no dead/zombie features, no unused packages, and no stale imports that survived lint.

---

## Findings by Severity

### Required

---

#### [R01] `isSessionExistsError` and `goToHome` duplicated verbatim in login and register

| | |
|---|---|
| **Files** | `app/(auth)/login.tsx:23–30, 61–109` · `app/(auth)/register.tsx:24–30, 81–109` |
| **Evidence** | `grep -rn "isSessionExistsError"` confirms identical function bodies in both files. `grep -rn "goToHome"` shows the same pattern. The two `isSessionExistsError` declarations are character-for-character identical. The `goToHome` logic is functionally identical (merge guest scans + call `setSignedInSession` + `router.replace('/(tabs)')`). |
| **Impact** | Any future change (e.g. a new Clerk error code, different navigation target, additional guest merge step) must be made in two places. High risk of divergence. |
| **Recommendation at audit time** | Extract both helpers into a shared module used by both auth screens. The initial extraction placed that module inside the auth route directory. |
| **Current location** | `src/auth/authHelpers.ts`. Both auth screens import from this module outside the route directory. |

---

#### [R02] Raw SQL executed outside the repository layer in `notificationService.ts`

| | |
|---|---|
| **File** | `src/notifications/notificationService.ts:348` |
| **Evidence** | `await db.runAsync('DELETE FROM reminders WHERE ownerId = ?', ownerId)` — this raw `DELETE` is embedded inside `cancelAllReminders()` in the notification service, bypassing `reminderRepository.ts`. The existing `deleteReminder` and `deleteRemindersByScanId` functions in the repo do not cover a bulk-by-owner delete, so the service wrote raw SQL directly instead of extending the repo. |
| **Impact** | The repo layer is the single source of truth for all SQL against `reminders`. Mutations in two places make it easy to miss the notification service when reasoning about database behaviour (e.g. if `ownerId` indexing changes or the table is renamed in a migration). |
| **Recommendation** | Add `deleteAllRemindersByOwner(db, ownerId)` to `reminderRepository.ts` and call it from `cancelAllReminders`. The service already has this pattern for other operations. |

---

#### [R03] Raw SQL in root layout component (`_layout.tsx` `OrphanPhotoCleanup`)

| | |
|---|---|
| **File** | `app/_layout.tsx:~61` |
| **Evidence** | `OrphanPhotoCleanup` runs `db.getAllAsync('SELECT id FROM scans WHERE deletedAt IS NULL')` directly in the root layout. All other scan reads go through `scanRepository.listScans()` or `getScanById()`. |
| **Impact** | Same as [R02] — schema changes (e.g. renaming `deletedAt`, adding an owner filter) would need to be reflected in `_layout.tsx` manually, with no guarantee of discovery. |
| **Recommendation** | Add a `listScanIds(db): Promise<string[]>` function to `scanRepository.ts` (or reuse `listScans` with a minimal field projection). `OrphanPhotoCleanup` calls that instead of issuing raw SQL. |

---

#### [R04] `profile.tsx` at 768 lines — three full Modals implemented inline

| | |
|---|---|
| **File** | `app/(tabs)/profile.tsx` |
| **Evidence** | The file contains three `<Modal>` trees (Personal Information, Privacy & Security, Help & Support) in addition to the main screen render tree and six `useCallback` action handlers. The render section alone starts at line 400 and runs to 768. |
| **Impact** | The file is hard to navigate and maintain. Each modal is a self-contained UI with its own conditional state (`isEditingName`, `isSavingName`, `isExporting`, `isDeleting`) that could be isolated. Changes to one modal risk accidental JSX edits in an adjacent one due to deeply nested trees. |
| **Recommendation** | Extract each modal to `components/profile/PersonalInfoModal.tsx`, `PrivacyModal.tsx`, `HelpModal.tsx`. Profile screen passes `visible` + `onClose` props. This follows the existing pattern already established in `components/reminders/SetReminderModal.tsx`. |

---

### Optional / Consider

---

#### [O01] `as any` casts on `router.push` calls are widespread

| | |
|---|---|
| **Files** | `app/_layout.tsx:143,145,156,158` · `app/scan/[id].tsx:245` · `app/(tabs)/history.tsx:153` · `app/(tabs)/profile.tsx:452` · `app/reminders.tsx:266` |
| **Evidence** | `grep -rn "as any" app/` returns 8 occurrences of `router.push(... as any)` across 5 screens. |
| **Impact** | These casts silence Expo Router's type-checked navigation, making refactors to route names undetectable by the compiler. If `/compare-scans` or `/reminders` paths change, the casts will hide the error. |
| **Recommendation** | Add the missing routes to `app.json`'s typed routes, or use Expo Router's typed `Href` utility (available in SDK 54) to get `router.push<'/compare-scans'>(...)`. Since the same set of routes appear across multiple screens, a single `ROUTES` constants file would centralise them. |

---

#### [O02] `as any` on notification trigger object in `notificationService.ts`

| | |
|---|---|
| **File** | `src/notifications/notificationService.ts:184, 291, 380` |
| **Evidence** | The `trigger: { type: 'date', date: nextTrigger, channelId: 'default' } as any` casts are used because `NotificationDriver.SchedulableNotificationRequest` uses a broad `Record<string, unknown>` union that doesn't directly accept the typed trigger. |
| **Impact** | Low — the driver layer itself normalises the trigger before passing it to `expo-notifications`, so the runtime is correct. But it suppresses future type breakage. |
| **Recommendation** | Extend `SchedulableNotificationRequest.trigger` to include a `DateTrigger` discriminated union matching SDK 54's `NotificationTriggerInput`, removing the need for `as any`. |

---

#### [O03] Unsafe UUID fallback in `saveScanResult.ts`

| | |
|---|---|
| **File** | `src/storage/saveScanResult.ts:29–42` |
| **Evidence** | `createScanId()` falls back to `Math.random().toString(36)` when `crypto.randomUUID` is unavailable. |
| **Impact** | `Math.random()` is not cryptographically secure; collision probability is elevated in the fallback branch. For scan IDs used as primary keys, a collision would silently overwrite a record. |
| **Recommendation** | Replace the custom fallback with `expo-crypto`'s `randomUUID()` (already available in Expo SDK 54 via `expo-crypto`). The project already installs many Expo packages; this avoids the bespoke fallback entirely. |

---

#### [O04] Duplicated notification handler extraction logic in `_layout.tsx`

| | |
|---|---|
| **File** | `app/_layout.tsx:141–146` and `app/_layout.tsx:153–158` |
| **Evidence** | Two blocks that extract `scanId`/`type` from notification response data are essentially identical — one for cold-start tap, one for foreground tap. The only difference is which response object they read from. |
| **Impact** | Low risk, mostly readability. Future changes to data shape (e.g. adding a new field) must be applied twice. |
| **Recommendation** | Extract to a shared `extractNotificationData(response)` helper function at the top of the bridge. |

---

#### [O05] `keychainAccessible: 1` magic number in `sessionStore.ts`

| | |
|---|---|
| **File** | `src/storage/auth/sessionStore.ts:31` |
| **Evidence** | `const SECURE_STORE_OPTIONS = { keychainAccessible: 1, // SecureStore.AFTER_FIRST_UNLOCK }`. The numeric `1` is a hardcoded magic constant that equals `SecureStore.AFTER_FIRST_UNLOCK`. The comment explains the intent, but the constant itself isn't imported. This is because `sessionStore.ts` lazy-loads `expo-secure-store` to support test environments. |
| **Impact** | Low. If `expo-secure-store`'s internal enum ever reorders values, the constant would silently break. |
| **Recommendation** | Import `SecureStore.AFTER_FIRST_UNLOCK` as a typed constant (using a type-only import or by exporting the value from the lazy-load shim) to avoid relying on the numeric value. |

---

#### [O06] `generateId()` in `reminderRepository.ts` uses `Math.random()`

| | |
|---|---|
| **File** | `src/storage/repositories/reminderRepository.ts:42–44` |
| **Evidence** | `'rem_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36)` — creates reminder IDs using non-cryptographic randomness. |
| **Impact** | Low collision risk for reminder IDs in a single-user local DB. Same concern as [O03] but lower severity since reminder IDs are non-security-critical. |
| **Recommendation** | Align with [O03] fix — use `expo-crypto` for both ID generators for consistency. |

---

### Nit

---

#### [N01] `LESION_CATALOG` static data defined inline in `learn.tsx`

| | |
|---|---|
| **File** | `app/(tabs)/learn.tsx` (approximately lines 15–130) |
| **Evidence** | A large `LESION_CATALOG` array constant (~115 lines) is defined at module level inside the screen file. It is never mutated and doesn't depend on any runtime state. |
| **Impact** | Clutters the screen component with static reference data. Harder to test or reuse. |
| **Recommendation** | Move to `src/data/lesionCatalog.ts`. Screen imports it. No logic change. |

---

#### [N02] `catch (err: any)` typed catches in auth and profile screens

| | |
|---|---|
| **Files** | `app/(auth)/login.tsx:154` · `app/(auth)/register.tsx:208, 348, 374` · `app/(tabs)/profile.tsx:156` |
| **Evidence** | Five `catch (err: any)` blocks that then access `err?.message`. |
| **Impact** | With `strict: true` in tsconfig, these work but suppress the error type. |
| **Recommendation** | Replace `err: any` with `err: unknown` and use a type-narrowing helper: `(err instanceof Error ? err.message : 'An error occurred.')`. Aligns with the stricter typing already used elsewhere in `src/`. |

---

#### [N03] `profile.tsx` combines auth state from three separate sources

| | |
|---|---|
| **File** | `app/(tabs)/profile.tsx:55–70` |
| **Evidence** | Lines 55–57 destructure from `useAuth()`, `useUser()`, and `useSession()` separately. Line 69 combines them: `const isSignedIn = isSessionSignedIn || Boolean(isAuthSignedIn || isUserSignedIn)`. Line 70: `const ownerId = activeOwnerId || userId || user?.id || ''`. |
| **Impact** | The triply-sourced boolean/ID pattern is defensive but adds cognitive overhead. This is partly by design (Clerk + local session), but `SessionContext` could expose a single computed `isSignedIn` and `ownerId` to avoid callers having to re-compute it. |
| **Recommendation** | Expose `isSignedIn: boolean` and `ownerId: string` from `SessionContext.tsx`. Callers consume one context instead of three hooks. |

---

#### [N04] `handleGoogleSignUp` stub in `register.tsx` is dead UI

| | |
|---|---|
| **File** | `app/(auth)/register.tsx:381–387` |
| **Evidence** | `handleGoogleSignUp` immediately calls `Alert.alert('Coming Soon', ...)` and the Google button renders a `(Coming Soon)` label inline. The function body is permanently a stub. |
| **Impact** | Zero runtime impact. It is a known placeholder. |
| **Recommendation** | Either implement OAuth or remove the button for the initial release to avoid a "coming soon" button in a shipped app. The equivalent stub exists in `login.tsx` as well. |

---

#### [N05] `DATABASE_VERSION` re-exported from `src/storage/index.ts` but unused externally

| | |
|---|---|
| **File** | `src/storage/index.ts:2` |
| **Evidence** | `export { DATABASE_VERSION, migrateDbIfNeeded } from './db/migrations'`. Neither symbol is consumed by any screen or component outside `_layout.tsx`, which calls `initializeDatabase(db)` (which internally calls `migrateDbIfNeeded`). |
| **Impact** | Harmless. Barrel re-export with no consumers. |
| **Recommendation** | Remove the re-export from `index.ts`; keep `DATABASE_VERSION` and `migrateDbIfNeeded` as internal implementation details of `src/storage/db/`. |

---

### FYI / Observations

---

#### [F01] Two parallel style systems coexist in the app

| | |
|---|---|
| **Evidence** | Auth screens (`login.tsx`, `register.tsx`, `onboarding.tsx`, `index.tsx`) use **NativeWind/Tailwind** className props. All tab screens and components use **`StyleSheet.create`** objects from `styles/*.styles.ts`. |
| **Impact** | No runtime issue — both compile correctly. The split creates inconsistency: developers must context-switch between utility-class and StyleSheet paradigms depending on which screen they're in. `tailwind.config.js` defines a full token system (`bg-bg-primary`, `text-text-primary`, etc.) that the tab screens don't benefit from. |
| **Recommendation** | Decide on one primary system going forward. The StyleSheet approach wins if the design token DSL (`profileStyles`, `scanDetailStyles`, etc.) is intentional. The NativeWind approach wins if you want less verbosity. No immediate action required — document the decision in CONTRIBUTING.md so future screens are consistent. |

---

#### [F02] `SyncState` type defined but only ever set to `'local-only'`

| | |
|---|---|
| **File** | `src/storage/types.ts:5` · `src/storage/repositories/scanRepository.ts:19` |
| **Evidence** | `SyncState = 'local-only' | 'pending' | 'synced'` is defined but `createScan()` hardcodes `'local-only'` and no code path ever transitions to `'pending'` or `'synced'`. |
| **Impact** | Zero. The type is infrastructure for a future sync feature. The DB schema CHECK constraint on `syncState` is correct. |
| **Recommendation** | Add a `// TODO: sync implementation` comment in `types.ts` to flag this as intentionally incomplete rather than a forgotten refactor. |

---

#### [F03] Lazy-require pattern used in two driver files for test-environment compatibility

| | |
|---|---|
| **Files** | `src/notifications/notificationDriver.ts:67` · `src/storage/auth/sessionStore.ts:46` |
| **Evidence** | Both files use `require('expo-notifications')` and `require('expo-secure-store')` inside try/catch blocks to allow Node.js test environments (Jest) to load them without native modules. |
| **Impact** | Zero — this is the correct pattern for Expo SDK 54 test environments and is already used by the notification driver that ships with many Expo starters. The `eslint-disable-next-line @typescript-eslint/no-require-imports` comments are correctly scoped. |
| **Recommendation** | No action needed. Document in `docs/architecture/notifications.md` or `docs/architecture/storage.md` that the lazy-require is intentional for Jest compatibility. |

---

#### [F04] `processAndSaveScan` in `photoStorage.ts` calls `ctx.resize({ width: ... })` for both main and thumbnail but uses `tempUri` for both

| | |
|---|---|
| **File** | `src/storage/photos/photoStorage.ts:113–134` |
| **Evidence** | Lines 113–119: main image is resized from `tempUri`. Lines 127–133: thumbnail is also resized from `tempUri` (the original temp source). Both operations produce intermediate files in the cache directory before copying to the scan folder. This means two separate ImageManipulator contexts are created and two cache files are written per save. |
| **Impact** | Minor performance note — the thumbnail could be generated from the already-resized main image (1024px source) rather than from the original camera output. For typical phone camera resolutions (12–50 MP), generating a 200px thumbnail from the 1024px intermediate would be faster than processing the full-resolution source twice. |
| **Recommendation** | Optional micro-optimization: generate thumbnail from the resized `imageDestUri` instead of from `tempUri`. Not blocking. |

---

## Architecture Assessment

### What Works Well

- **Repository layer** — `scanRepository.ts`, `reminderRepository.ts`, `settingsRepository.ts` are clean, focused, and correctly abstract all SQL behind typed interfaces. Finding [R02] is the only breach.
- **Notification driver abstraction** — The `notificationDriver.ts` and `sessionStore.ts` lazy-require pattern enables a 88-test suite that runs in Node without native modules. This is well-designed.
- **`SetReminderModal` decomposition** — The reminder UI is correctly split into `FrequencySelector`, `CustomIntervalPicker`, `TriggerPreviewCard`, `PrivacyModeRow` sub-components. This is the model `profile.tsx` should follow.
- **`SessionContext.tsx`** — Clean `useMemo` + `useCallback` stabilisation. No unnecessary re-renders.
- **Photo storage design** — Relative paths stored in DB, resolved at read time. Portable across installs and updates. Well-documented in file header.
- **Migration system** — `migrations.ts` has a correct, versioned migration pattern with WAL mode set outside transactions and proper `user_version` gating.

### Structural Concerns

- **`profile.tsx` is the app's most complex file** — 768 lines containing a full screen + three modals + five async handlers. If a single file size limit had to be chosen, 400 lines is a reasonable ceiling for screen components.
- **Auth screen duplication (historical finding)** — login and register had equivalent guards, session merge, and routing. Shared helpers now live in `src/auth/authHelpers.ts`.

---

## Dead Code Summary

| Item | File | Status |
|---|---|---|
| `DATABASE_VERSION` re-export | `src/storage/index.ts:2` | No external consumers — safe to remove from barrel |
| `handleGoogleSignUp` stub | `register.tsx:381` and `login.tsx` | Live UI with placeholder alert — either implement or remove |
| `SyncState 'pending'/'synced'` values | `src/storage/types.ts:5` | Intentional future feature — not dead, just unimplemented |
| `'hourly'` frequency in `reminderRepository` | `src/storage/db/migrations.ts:45` | Available in DB schema and UI but rarely used. Not dead. |

---

## Style System Inconsistency

| Screen Group | Style Approach |
|---|---|
| `app/index.tsx`, `app/onboarding.tsx`, `app/(auth)/login.tsx`, `app/(auth)/register.tsx` | NativeWind className props |
| All `app/(tabs)/*.tsx`, `app/scan/[id].tsx`, `app/reminders.tsx`, `app/compare-scans.tsx`, `app/symptom-checker.tsx`, `app/find-dermatologist.tsx` | `StyleSheet.create` via `styles/*.styles.ts` |
| `components/reminders/*.tsx` | `StyleSheet.create` |
| `components/CustomTabBar.tsx` | Mixed — some NativeWind, some inline `StyleSheet` |

**Recommendation:** Document the convention. The `styles/*.styles.ts` approach is richer (design tokens + typed references), but NativeWind is more ergonomic. If NativeWind is to be expanded, the global Tailwind config already has the full token set.

---

## File Size Violations

Files exceeding 400 lines (a reasonable soft ceiling for screen/component files):

| File | Lines | Primary Cause |
|---|---|---|
| `app/(tabs)/profile.tsx` | 768 | 3 inline Modals + screen |
| `app/(auth)/register.tsx` | 719 | Full sign-up flow + OTP verification view in one file |
| `components/symptom-checker/AnatomicalBodyMap.tsx` | 607 | SVG body map (newly added) — complexity justified |
| `app/compare-scans.tsx` | 441 | Scan comparison screen — acceptable |
| `app/scan/[id].tsx` | 412 | Scan detail — acceptable |
| `src/notifications/notificationService.ts` | 382 | Full notification service — acceptable |
| `components/reminders/SetReminderModal.tsx` | 330 | Well-structured, good candidate if further features added |
| `src/utils/reportFormatter.ts` | 316 | 3 clearly separated formatters — acceptable |

**Action required:** `profile.tsx` and `register.tsx` only.

---

## Dependency Assessment

No unused `package.json` dependencies were identified. All installed packages have confirmed usages:

| Package | Used in |
|---|---|
| `react-native-svg` | `components/symptom-checker/AnatomicalBodyMap.tsx` |
| `expo-haptics` | `app/(auth)/login.tsx`, `register.tsx` |
| `expo-secure-store` | `src/utils/cache.ts`, `src/storage/auth/sessionStore.ts` |
| `expo-image-manipulator` | `src/storage/photos/photoStorage.ts` |
| `expo-file-system` | `photoStorage.ts`, `profile.tsx` |
| `@clerk/expo` | `_layout.tsx`, auth screens, `SessionContext` |
| `react-native-reanimated` | `AnatomicalBodyMap.tsx`, `CustomTabBar.tsx` |
| `nativewind` | Auth screens, `app/index.tsx`, `onboarding.tsx` |

`READ_EXTERNAL_STORAGE` permission in `app.json` is included for compatibility but is effectively a no-op on Android 13+ where scoped storage applies. It's harmless but can be removed from the manifest for cleanliness if targeting API 33+.

---

## Verification

All findings were confirmed against actual file contents before being reported:

- [R01] Confirmed: identical 7-line `isSessionExistsError` body found in both files via grep
- [R02] Confirmed: `runAsync('DELETE FROM reminders WHERE ownerId = ?')` at line 348 of `notificationService.ts`
- [R03] Confirmed: raw `getAllAsync('SELECT id FROM scans ...')` in `_layout.tsx` `OrphanPhotoCleanup`
- [R04] Confirmed: `profile.tsx` is 768 lines with 3 inline `<Modal>` trees
- [O01] Confirmed: 8 `as any` casts on `router.push` across 5 files
- [O03] Confirmed: `Math.random()` fallback UUID in `saveScanResult.ts:38`
- [N01] Confirmed: `LESION_CATALOG` defined at module scope in `learn.tsx`
- [N05] Confirmed: `DATABASE_VERSION` re-exported from barrel, no external usage found

---

## Priority Order for Remediation

| Priority | Finding | Effort |
|---|---|---|
| 1 | [R01] Extract shared auth helpers | Low — simple file extraction |
| 2 | [R02] Add `deleteAllRemindersByOwner` to repo | Low — 5-line addition |
| 3 | [R03] Add `listScanIds` to scan repo | Low — 5-line addition |
| 4 | [R04] Extract profile modals to components | Medium — JSX extraction |
| 5 | [O03] Replace UUID fallback with expo-crypto | Low |
| 6 | [O01] Add typed routes or ROUTES constants | Low–Medium |
| 7 | [N01] Move `LESION_CATALOG` to data file | Low |
| 8 | [N02] Replace `catch (err: any)` with `unknown` | Low |
| 9 | [F01] Document style system convention | Low |

