# Project Varna

![Project Varna banner](assets/logo/Banner.png)

Project Varna is an Android app for skin lesion screening. It assesses photos on the device and stores scans and photos in the app's private storage. Screening works offline in guest mode. Use the results as a screening aid. [Evaluation limits](docs/current-status.md#known-limitations-and-pending-verification)

[Watch the app demo](https://youtu.be/t7wtb_ttn4Y)

## Features

- **Offline screening** — Capture a photo or select one from the gallery. The app checks the image before running the on-device model and showing a screening result.
- **Scan history** — Filter saved scans, edit symptom notes, and compare two scans side by side.
- **Follow-up tools** — Set recurring reminders, answer a short symptom questionnaire, or open a nearby dermatologist search in Maps.
- **Account and guest access** — Use guest mode or sign in with email and password. Reset your password by email and choose whether to move guest scans and reminders into your account.
- **Privacy controls** — Photos, body sites, symptom notes and reminders stay on the device during sync. Profile supports JSON export and deletion.
- **Optional result sync** — In Android Preview, sign in and open **Profile → Privacy & Security**. Enabling sync shares up to 10 recent eligible results from that phone, then new signed-in saves across devices. Guest transfers and legacy records remain local. Offline changes retry when the app reconnects.

## Tech stack

- **App** — React Native, TypeScript, Expo SDK 54, Expo Router, and NativeWind
- **Camera and screening** — VisionCamera, OpenCV, and TensorFlow Lite
- **Accounts and storage** — Clerk, Expo SecureStore, SQLite, and Expo FileSystem
- **Reminders and builds** — Expo Notifications and EAS Build

## Folder structure

```text
app/                      Expo Router entry points and layouts
├── (auth)/               Login, registration, and password reset
├── (tabs)/               Dashboard, Scan, History, Learn, and Profile
└── scan/                 Saved scan detail
src/                      Mobile implementation
├── features/             Screens, feature UI, scan hooks and workflow
├── components/           Shared navigation and scan components
├── theme/                Colors and fonts shared with NativeWind
├── utils/                Export, report, ID and cache helpers
├── auth/                 Sign-in, password recovery, and startup routing rules
├── camera/               Camera helpers
├── context/              Session state and active scan owner
├── ml/                   Image checks, preprocessing, inference, and risk scoring
├── notifications/        Local reminder scheduling and delivery
├── sync/                 Per-account sync, offline queue and shared result contract
└── storage/              Local persistence and data privacy operations
    ├── auth/             SecureStore session profile and sign-out state
    ├── db/               SQLite schema and migrations
    ├── photos/           App-private photo storage and cleanup
    └── repositories/     Owner-scoped scan and reminder queries
assets/
├── models/               Bundled TensorFlow Lite model and manifest
├── fonts/                App typefaces
├── images/               App graphics and splash artwork
└── logo/                 Branding assets
server/                   Express API, Clerk verification and MongoDB persistence
__tests__/                Mobile tests grouped by domain, discovered by run.cjs
docs/
├── architecture/         App design, data storage, and notifications
├── ml/                   Mobile image validation and screening specifications
└── testing/              Android device test procedures
ml-training/
├── run3/                 Run 3 training code and notebooks
└── run3-artifacts/       Checkpoint records and verification metadata
vendor/
└── query-string-decoder/ Local npm compatibility adapter for URL decoding
```

### Finding a screen

Start with the route in `app/` and follow its default export to the feature. For example, the [Scan tab](app/%28tabs%29/scan/index.tsx) opens [ScanScreen](src/features/scan/screens/ScanScreen.tsx). Its [hooks](src/features/scan/hooks/) manage the camera, assessment and saving. The [scan workflow](src/features/scan/services/scanWorkflow.ts) manages temporary images and prevents duplicate saves. See the [architecture map](docs/architecture/README.md) and [root configuration guide](docs/contributing.md#root-configuration).

## Stage II complete for academic demonstration

**Feature development is frozen at Android Preview build 5.** The [roadmap](docs/roadmap.md) defers cloud photo backup, PDF medical reports, Doctor Mode, appointment booking, model improvements, fairness evaluation and production security and compliance. Use synthetic examples for demonstrations. Public release and clinical use have no approval.

### Android Preview

Build 5 is the latest published Preview APK. The project owner verified upload, cross-device download, offline sync, single deletion, cloud erasure on disable, account-wide wipe and account isolation on that build. See the [Stage II review](docs/stage-ii-review.md) for release conditions and [deployment guide](docs/preview-sync.md) for setup. Use fabricated data for testing while privacy review is open.

The mobile refactor followed build 5. It preserved the 19 route and layout paths and retired the local Staging profile. The [refactor checks](docs/current-status.md#verification-evidence) covered 196 mobile tests and local Android exports. Device verification of the refactored source is pending.

The Preview app sends result IDs, timestamps, model version, prediction, risk and scores through Clerk-authenticated Express on Render to MongoDB Atlas. Other devices show an image placeholder. Turning sync off erases cloud results and keeps local copies. Deleting a synced scan removes it across devices. **Delete All My Data** also clears offline saves when the device receives the wipe. Account and deletion identifiers remain for synchronization. The Clerk login and exported copies remain separate.

### Standalone APK

Download the signed APK from [EAS build 5](https://expo.dev/accounts/vedant-kulkarni/projects/Project-Varna/builds/3fa0d891-a012-497c-8457-d0de0164d5d4). The preview APK runs without a development server.

To create an internal preview APK, sign in with the EAS CLI and configure `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `VARNA_API_URL` (Render HTTPS origin) and `VARNA_SYNC_MODE=preview` in the EAS `preview` environment. With Android signing already set up, run:

```bash
eas build --platform android --profile preview --non-interactive --freeze-credentials --no-wait
```

### Source handoff

Keep the mobile app, `server/`, tests and documentation together on the main development branch. Render deploys the separate backend-only `varna-render` branch. See [repository and build contents](docs/contributing.md#repository-and-build-contents) for what to share.

## Setup for local development

Install Node.js 20.19.4 or newer, npm, and the Android Studio toolchain. Start an Android emulator or connect an Android phone with USB debugging enabled. Varna uses native camera and screening modules, so it runs in a custom Expo development client. [Expo SDK 54 local development guide](https://github.com/expo/expo/blob/sdk-54/docs/pages/guides/local-app-development.mdx)

1. Install dependencies with `npm ci`.
2. Create a local `.env` file in the project root with the line below. Replace the placeholder with your Clerk **publishable** key. The app needs this key at startup, including in guest mode.

   ```dotenv
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_publishable_key
   ```

3. Run `npm run android` to build and launch the development client. For later JavaScript changes, run `npm start` and open the installed client to connect to Metro.

Install the `sqlite3` CLI for the storage tests. Run `npm run typecheck`, `npm run lint`, and `npm test` to check changes.

## Documentation

See the [documentation index](docs/README.md) for [current status and verification](docs/current-status.md), [architecture](docs/architecture/README.md), and the [development guide](docs/contributing.md). The [model manifest](assets/models/model_manifest.json) records the mobile risk threshold of `0.575`.
