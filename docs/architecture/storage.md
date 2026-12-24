# Storage Layer Architecture & Driver Conventions

This document describes the architectural layout, storage subsystems, and native driver isolation patterns in `src/storage/`.

---

## 1. Subsystem Overview

The storage layer is partitioned into three discrete subsystems:

```
src/storage/
├── auth/
│   └── sessionStore.ts         # Display profile mirror and sign-out state
├── db/
│   └── migrations.ts           # SQLite schema creation, migrations (user_version), and invariants
├── photos/
│   └── photoStorage.ts         # Scoped photo filesystem storage, downsampling & cleanup
├── repositories/
│   ├── reminderRepository.ts   # CRUD operations and isolation for follow-up reminders
│   ├── scanRepository.ts       # Owner-scoped scan queries and mutations
│   └── settingsRepository.ts   # Legacy singleton settings used by tests
├── userData.ts                 # Owner-scoped health data export and deletion workflows
├── dataExportDriver.ts         # Lazy native directory picker, file writing, and sharing
├── saveScanResult.ts           # Unified transaction coordinator saving photos & database rows
└── saveScanResultCore.ts       # Pure core logic enabling zero-dependency unit tests
```

---

## 2. Test-Environment Driver Compatibility ([F03])

### The Problem
Project Varna runs unit and integration tests under Node.js (`node --test`) directly via `npm test` without booting an Android/iOS emulator or compiling native C++/Objective-C modules.

Modules such as `expo-secure-store` rely on native KeyStore/Keychain bindings. Loading them unconditionally in a Node.js process causes `ERR_MODULE_NOT_FOUND` or native binding crashes.

### The Solution: Lazy Loading & Injectable Shims
In `src/storage/auth/sessionStore.ts`:
1. `expo-secure-store` is dynamically loaded via a scoped `require('expo-secure-store')` protected by `try/catch`.
2. When the native module is unavailable (e.g. running in Node CLI or during test execution), an in-memory memory fallback shim is activated automatically.
3. Test suites can explicitly inject mock drivers via `setSecureStoreDriverShim()` and restore defaults via `resetSecureStoreDriverShim()`:

```typescript
// Architectural lazy-require pattern in sessionStore.ts:
function getSecureStore(): SecureStoreDriver {
  if (customDriver) return customDriver
  if (cachedDriver) return cachedDriver

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const nativeModule = require('expo-secure-store')
    cachedDriver = nativeModule
    return nativeModule
  } catch {
    // Headless test runner fallback
    return inMemoryFallbackShim
  }
}
```

> [!NOTE]
> `eslint-disable-next-line @typescript-eslint/no-require-imports` is intentionally scoped to this lazy loader. Do NOT replace with a top-level ESM import, as that would break the headless Node test runner.

---

## 3. Photo Storage Pipeline ([F04])

Scan photos are saved into app-private sandboxed directories under `${FileSystem.documentDirectory}scans/<scanId>/`.

### Downsampling Optimization
To prevent memory exhaustion and UI stutter when processing high-resolution camera captures (often 12–50 MP, 3000×4000+ pixels):
1. **Full-size image**: Downscaled to long edge $\le 1024\text{px}$ (`image.jpg`) with JPEG quality 0.82.
2. **Thumbnail**: Generated directly from the **already downsampled 1024px intermediate** (`imageResult.uri`) rather than re-decoding the raw 50MP capture a second time. This drastically cuts peak memory allocation and latency.
3. **Cache Cleanup**: Intermediate files written to the application cache directory by `saveAsync` are cleaned up in a `finally` block via `FileSystem.deleteAsync`.

### Portability via Relative Paths
- Only relative paths (e.g. `scans/<id>/image.jpg`) are saved in the SQLite database.
- The scan image component resolves stored paths inside the scan folder in the current app container. The list prefers the thumbnail and tries the saved full image if loading fails.

## 4. Profile privacy actions

`exportUserData(db, ownerId)` owns scan lookup, JSON payload creation, Android directory selection, and share-sheet fallback. It returns a saved location, a share-sheet outcome, or picker cancellation. The Profile screen owns progress state and user-facing alerts, including the protected-folder notice supplied through `onProtectedFolder`.

`dataExportDriver.ts` loads Expo FileSystem and Expo Sharing when an export runs. A dismissed picker stops the export. If a destination cannot be written, Expo Sharing opens the native file share sheet with a private copy. Foreground maintenance expires staged files after 24 hours. Tests inject a `DataExportDriver`; recipients and picker behaviour require a device check.

`deleteOwnerScans(db, ownerId, scanId?)` removes only matching database rows and queues corresponding photos and alarms in SQLite. An unsuccessful owner check queues nothing. Failed native deletion remains in the queue; the app retries jobs on launch, foreground, or at the user's request. Bulk deletion includes any prior soft-deleted records for the owner and removes their staged exports.

## 5. SQLite v4 and synthetic staging

The v4 migration adds per-owner sync state, a durable operation queue and a seed eligibility flag. Existing rows default to ineligible and the legacy singleton setting grants no account consent. Regular Preview and [synthetic staging](cloud-sync.md) queue eligible saves in the insert transaction. A restored result has empty path strings and uses the shared placeholder. Local and remote deletions use the same transaction helper for row removal and retryable file and alarm cleanup. Applying incoming commands advances the owner cursor or wipe version atomically with deletion.
