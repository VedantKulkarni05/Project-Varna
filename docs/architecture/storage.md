# Storage Layer Architecture & Driver Conventions

This document describes the architectural layout, storage subsystems, and native driver isolation patterns in `src/storage/`.

---

## 1. Subsystem Overview

The storage layer is partitioned into three discrete subsystems:

```
src/storage/
├── auth/
│   └── sessionStore.ts         # Secure auth session credentials & offline guest tokens
├── db/
│   └── migrations.ts           # SQLite schema creation, migrations (user_version), and invariants
├── photos/
│   └── photoStorage.ts         # Scoped photo filesystem storage, downsampling & cleanup
├── repositories/
│   ├── reminderRepository.ts   # CRUD operations and isolation for follow-up reminders
│   ├── scanRepository.ts       # CRUD operations, soft deletes, and queries for skin scans
│   └── settingsRepository.ts   # App settings, clinical disclaimer consent, and telemetry flags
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
- Absolute URIs are reconstructed at runtime via `resolveAbsoluteUri(relativePath)` to ensure data persists cleanly across app updates and container migrations.

## 4. Profile privacy actions

`exportUserData(db, ownerId)` owns scan lookup, JSON payload creation, Android directory selection, and share-sheet fallback. It returns a saved location, a share-sheet outcome, or picker cancellation. The Profile screen owns progress state and user-facing alerts, including the protected-folder notice supplied through `onProtectedFolder`.

`dataExportDriver.ts` loads Expo FileSystem and React Native only when an export runs. Tests inject a `DataExportDriver` into `exportUserData`; native picker, write, and share behavior still requires device verification. Temporary share files are removed in a `finally` block.

`deleteUserData(db, ownerId)` cancels that owner's reminders and removes their scan records and photo folders. The `deleteAllScans` repository callback receives the deleted owner's scan IDs, including previously soft-deleted records. Never call the device-wide `deleteAllPhotos()` helper for an account-scoped deletion: all owners share the scans root directory.

