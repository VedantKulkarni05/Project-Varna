# Project Varna

![Project Varna banner](assets/logo/Banner.png)

Project Varna is an Android app for skin lesion screening. It assesses photos on the device and stores scans and photos in the app's private storage. Screening works offline in guest mode. Use the results as a screening aid. [Evaluation limits](docs/current-status.md#known-limitations-and-pending-verification)

[Watch the app demo](https://youtu.be/t7wtb_ttn4Y)

## Features

- **Offline screening** — Capture a photo or select one from the gallery. The app checks the image before running the on-device model and showing a screening result.
- **Scan history** — Filter saved scans, edit symptom notes, and compare two scans side by side.
- **Follow-up tools** — Set recurring reminders, answer a short symptom questionnaire, or open a nearby dermatologist search in Maps.
- **Account and guest access** — Use guest mode or sign in with email and password. Reset your password by email and choose whether to move guest scans and reminders into your account.
- **Privacy controls** — Scans and photos stay in app-private storage. Export a copy of your scan data or delete your local records from Profile.

## Tech stack

- **App** — React Native, TypeScript, Expo SDK 54, Expo Router, and NativeWind
- **Camera and screening** — VisionCamera, OpenCV, and TensorFlow Lite
- **Accounts and storage** — Clerk, Expo SecureStore, SQLite, and Expo FileSystem
- **Reminders and builds** — Expo Notifications and EAS Build

## Folder structure

```text
app/                      Expo Router screens and layouts
├── (auth)/               Login, registration, and password reset
├── (tabs)/               Dashboard, Scan, History, Learn, and Profile
└── scan/                 Saved scan detail
components/               Reusable screens and UI grouped by feature
├── auth/                 Email code entry and pending sign-in
├── scan/                 Camera controls, results, and saved scan images
├── reminders/            Follow-up reminder forms and scheduling controls
└── profile/              Account and privacy controls
src/                      Shared app logic
├── auth/                 Sign-in, password recovery, and startup routing rules
├── camera/               Camera helpers
├── context/              Session state and active scan owner
├── ml/                   Image checks, preprocessing, inference, and risk scoring
├── notifications/        Local reminder scheduling and delivery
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
__tests__/                Auth, storage, notifications, and other regression tests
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

## Stage I Android APK

Stage I device smoke test passed. The project owner installed and ran the preview APK on Android. For testing, download the signed APK from the project's Expo EAS build page. The preview APK runs without a development server.

To create an internal preview APK, sign in with the EAS CLI and configure `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the EAS `preview` environment. With Android signing already set up, run:

```bash
eas build --platform android --profile preview --non-interactive --freeze-credentials --no-wait
```

## Setup for local development

Install Node.js 20.19.4 or newer, npm, and the Android Studio toolchain. Start an Android emulator or connect an Android phone with USB debugging enabled. Varna uses native camera and screening modules, so it runs in a custom Expo development client. [Expo SDK 54 local development guide](https://github.com/expo/expo/blob/sdk-54/docs/pages/guides/local-app-development.mdx)

1. Install dependencies with `npm ci`.
2. Create a local `.env` file in the project root with the line below. Replace the placeholder with your Clerk **publishable** key. The app needs this key at startup, including in guest mode.

   ```dotenv
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_publishable_key
   ```

3. Run `npm run android` to build and launch the development client. For later JavaScript changes, run `npm start` and open the installed client to connect to Metro.

Run `npm run typecheck`, `npm run lint`, and `npm test` to check changes.

## Documentation

See the [documentation index](docs/README.md) for [current status and verification](docs/current-status.md), [architecture](docs/architecture/README.md), and the [development guide](docs/contributing.md). The [model manifest](assets/models/model_manifest.json) records the mobile risk threshold of `0.575`.
