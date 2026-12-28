# Application Architecture

This describes the mobile app and Preview service. Future features and research plans are listed separately in the [roadmap](../roadmap.md).

## Folder responsibilities

| Location | Responsibility |
|---|---|
| `app/` | Route entry points, startup routing and Expo Router layouts |
| `src/features/<feature>/` | Screens, feature-specific components, hooks and services |
| `src/components/scan/` | Scan cards, stored images and risk badges shared across screens |
| `src/components/navigation/CustomTabBar.tsx` | Navigation shared by the five main tabs |
| `src/auth/` | Shared authentication helpers and post-authentication coordination |
| `src/context/` | Local session context and active owner identity |
| `src/ml/` | Framing, gatekeeper, preprocessing, model contract, inference, and risk policy |
| `src/storage/` | SQLite, repositories, local sessions/photos, save/export/deletion coordination |
| `src/notifications/` | Scheduling, messages, native notification driver, and reminder coordination |
| `src/sync/` | Per-owner queue, result contract, reconciliation and remote deletion |
| `server/` | Clerk-authenticated API, MongoDB transactions and cleanup |
| `src/utils/` | JSON payload formatting, report formatting, IDs, and token caching |
| `src/theme/theme.ts`, `tailwind.config.js` | JavaScript and NativeWind design tokens |
| `__tests__/` | Node unit/integration tests and deterministic image fixtures |
| `assets/` | Model artifact/manifest, fonts, logos, screen references, and screenshots |
| `docs/` | Current app guidance and explicitly archived records |

`ScanThumbnailCard` and `RiskBadge` belong to scan UI even when used on Home, History, Compare, and Detail screens: their inputs and presentation depend on scan records and ML risk levels. Keep general UI independent of those domain types. Add abstractions when they clarify a real responsibility rather than to meet a file-size target.

## Startup and navigation

The [root layout](../../app/_layout.tsx) loads fonts, configures the SQLite provider and Clerk, synchronizes the local session mirror, runs orphan-photo cleanup, and handles notification responses. A missing Clerk publishable key currently leads to a configuration screen before normal routes mount.

`app/(auth)/` contains login/register routes. `app/(tabs)/` contains Home, Scan, History, Learn, and Profile. Root stack routes provide onboarding, scan detail, compare, symptom checker, reminders, and dermatologist finding. `UrgentResult` is rendered by the scan screen and is not a route. See [Expo Router's SDK 54 source documentation](https://github.com/expo/expo/blob/sdk-54/docs/pages/router/basics/core-concepts.mdx) for the route-directory boundary.

The custom tab bar floats above the screen using absolute positioning. Scrollable tab content reserves bottom space plus the device safe-area inset so the final item can move above it.

## Assessment workflow

```text
Camera or gallery image
  -> centered-square crop
  -> OpenCV validity/quality checks
  -> 224 x 224 RGB Float32 ImageNet preprocessing
  -> bundled ProjectVarnaNet TensorFlow Lite inference
  -> confidence/entropy checks and risk assessment (threshold 0.575)
  -> result UI
  -> explicit save: photo processing + SQLite record
```

The [scan screen](../../src/features/scan/screens/ScanScreen.tsx) connects camera, assessment and save hooks. Each owner gets a [scan workflow](../../src/features/scan/services/scanWorkflow.ts) that guards concurrent captures and saves. It keeps a successful crop for retry and discards it on retake, successful save or unmount after pending writes finish. Viewfinder and result presentation live in `src/features/scan/components/`. The model artifact, label order, tensor format, normalization, and mobile threshold form a coupled runtime contract. See the [gatekeeper specification](../ml/gatekeeper-specification.md); tuning is deferred this semester.

## Identity, persistence, and privacy

Clerk owns authentication. The session context exposes an account owner only when Clerk supplies a matching active session, including through Clerk's resource cache for offline startup. The SecureStore profile mirror supplies display fields for the confirmed owner. Guest entry stays available while Clerk loads and remains selected until the user opens account sign-in. A pending Clerk session can be resumed from startup or from the auth routes without opening account records.

Guest records use an empty owner ID and account records use the Clerk user ID. Repository queries must preserve that boundary. SQLite and lesion photos use local app storage.

Photos are stored as files with relative paths in SQLite. Saving coordinates file creation and record creation, with rollback on failure. Profile uses `exportUserData`, `deleteOwnerScans` and the sync provider for account-wide removal. Deletion cancels the owner's reminders and removes only that owner's records and photo folders. See [storage](storage.md) and [notifications](notifications.md).

The [hosted Demo service](cloud-sync.md) accepts only synthetic fixture results. Regular [Android Preview](../preview-sync.md) offers opt-in result sync. Production keeps results local. JSON exports and shared text reports require explicit user actions.

## Verification boundaries

Pure policies, repositories, and injected drivers are tested in Node. Metro export verifies bundling, while native camera, permissions, file pickers, notification delivery, and inference memory behavior require a custom development client and device testing. Current evidence is recorded in [current status](../current-status.md).
