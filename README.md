# Project Varna

![Project Varna banner](assets/logo/Banner.png)

**Screen a skin spot and track changes over time.** Varna analyzes photos directly on your Android phone, even when you're offline.

> [!WARNING]
> **For demonstration only.** Varna can give incorrect results. It cannot diagnose or rule out skin cancer. If a spot concerns you, see a dermatologist regardless of the result.

**[Watch the demo](https://youtu.be/t7wtb_ttn4Y)** · [Try the Android preview](#try-the-android-preview) · [What stays on your phone?](#what-stays-on-your-phone) · [Developer guide](#for-developers)

## What changed since the last photo?

Finding two photos of the same spot in a crowded camera roll can be hard. Remembering which one you took before the spot started itching can be harder.

Varna keeps a photo, its screening result, and your notes together. You can open two saved scans side by side, record what you notice, and set a reminder to check again.

## Inside the app

These screenshots come from an earlier build. The percentages on the example result describe that image. They do not measure the app’s accuracy.

| Start a scan | Review an example result | Compare saved scans |
| :---: | :---: | :---: |
| ![Home screen with Start Scan and recent scans](assets/Project-Varna-UI-Screenshots/MainScreen.png) | ![Example screening result with options to find a dermatologist or save the scan](assets/Project-Varna-UI-Screenshots/ScanResult.png) | ![Scan history with filters and a Compare button](assets/Project-Varna-UI-Screenshots/ScanHistory.png) |
| **Explore the skin guide** | **Set a reminder** | **Find a dermatologist** |
| ![Skin guide with expandable descriptions of different types of spots](assets/Project-Varna-UI-Screenshots/LesionGuide.png) | ![Recurring reminders with options to view the scan or pause reminders](assets/Project-Varna-UI-Screenshots/ActiveReminders.png) | ![Location search and links to specialist directories](assets/Project-Varna-UI-Screenshots/FindDermatsNearMe.png) |

## Try the Android preview

The [demo video](https://youtu.be/t7wtb_ttn4Y) shows the app without installing anything. To explore it on an Android phone, download the [Preview build 5 installation file (APK)](https://expo.dev/accounts/vedant-kulkarni/projects/Project-Varna/builds/3fa0d891-a012-497c-8457-d0de0164d5d4). It runs without a computer or development server.

**Use fictional notes and synthetic sample images only.** The preview is for testing, and its privacy review is still open.

1. **Start as a guest.** Choose **Continue as guest** on the welcome screen. You can try screening offline without creating an account.
2. **Choose a photo.** Open **Scan** and use the camera or **Upload from Gallery**. Varna checks the image quality and whether it can detect skin. If it rejects the image, you can try another.
3. **Review the result.** The model runs on your phone and can return a low, high, or uncertain risk estimate. Choose **Save to History** to keep the scan.
4. **Compare and follow up.** Save a second example, then open **History → Compare**. You can also add symptom notes, schedule a reminder, or search for a dermatologist in Maps.

## What stays on your phone?

| Question | Answer |
| --- | --- |
| Where are my photos stored? | Saved photos stay in the app's private storage on your phone. Screening runs on the phone, too. |
| What if I sign in? | You can choose whether to move guest scans and reminders into your account. You choose whether to turn on sync. |
| What does optional sync share? | In Preview, **Profile → Privacy & Security** lets you sync results across devices. The first upload includes up to 10 recent eligible results. New signed-in saves sync after that. Photos, body locations, notes, and reminders stay on the original phone. |
| Why is a photo missing on a second phone? | The second phone shows a placeholder because only the result was transferred. |
| What happens when I turn sync off? | Varna requests deletion of the hosted results and keeps local copies. If you're offline, the request waits for a connection. Some account and deletion records remain on the service. |

You can export your records or delete app data from **Profile**. Deleting a synced scan also removes it from your other devices when they reconnect. [Read how deletion and recovery work](docs/preview-sync.md#what-deletion-and-recovery-cover).

## For developers

The downloadable APK predates the folder refactor in this repository. The refactored source passed 196 mobile tests and local Android bundle checks. Physical-device verification of this revision is pending. [Verification details](docs/current-status.md#verification-evidence) · [Roadmap](docs/roadmap.md)

<details>
<summary><strong>How the image screening works</strong></summary>

The app crops the image to the camera guide. OpenCV checks for skin and image quality before TensorFlow Lite runs the bundled model. The model scores eight categories. The app uses those scores and a confidence check to decide which screening result to display.

```mermaid
flowchart TD
    A[Camera or gallery] --> B[Crop and check image]
    B -->|Rejected| C[Prompt for another photo]
    B -->|Accepted| D[Run model on the phone]
    D --> E[Check confidence and estimate risk]
    E --> F[Show result]
    F -->|User chooses to save| G[Store photo and result locally]
```

The [model manifest](assets/models/model_manifest.json) defines the input format, label order, and mobile risk threshold of `0.575`. The threshold is a decision rule. See the [image validation policy](docs/ml/gatekeeper-specification.md) and [evaluation limits](docs/current-status.md#known-limitations-and-pending-verification).

</details>

<details>
<summary><strong>Technology and project structure</strong></summary>

| Area | Technology | Where to start |
| --- | --- | --- |
| Android app | React Native, TypeScript, Expo SDK 54, Expo Router | [Routes](app/) · [Feature screens and hooks](src/features/) |
| Interface | NativeWind, Tailwind CSS | [Shared components](src/components/) · [Theme](src/theme/) |
| Camera and screening | VisionCamera, OpenCV, TensorFlow Lite | [Scan feature](src/features/scan/) · [Image processing](src/ml/) · [Bundled model](assets/models/) |
| Accounts and storage | Clerk, SecureStore, SQLite, Expo FileSystem | [Authentication](src/auth/) · [Storage](src/storage/) |
| Reminders | Expo Notifications | [Notification scheduling](src/notifications/) |
| Optional sync | Express, MongoDB, Render | [Mobile sync](src/sync/) · [Server](server/) |
| Tests | Node.js test runner, SQLite | [Tests by feature](__tests__/) |

To trace a scan, follow the [Scan tab](app/%28tabs%29/scan/index.tsx) to [ScanScreen](src/features/scan/screens/ScanScreen.tsx). The [hooks](src/features/scan/hooks/) coordinate camera controls, assessment, and saving. The [workflow](src/features/scan/services/scanWorkflow.ts) manages temporary images and prevents duplicate saves.

[Architecture map](docs/architecture/README.md) · [Root configuration](docs/contributing.md#root-configuration) · [Documentation index](docs/README.md)

</details>

<details>
<summary><strong>Run the app and tests locally</strong></summary>

Install Node.js 20.19.4 or newer, npm, the Android Studio toolchain, and the `sqlite3` CLI for storage tests. Start an Android emulator or connect a phone with USB debugging enabled. The native camera and screening modules require a custom Expo development client.

1. Install dependencies with `npm ci`.
2. Create a local `.env` file in the repository root. Add your Clerk **publishable** key. The app reads it at startup, including in guest mode.

   ```dotenv
   EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY=your_publishable_key
   ```

3. Run `npm run android` to build and open the development client. For later JavaScript changes, run `npm start` and open the installed client.

Run the mobile checks from the repository root.

```bash
npm run typecheck
npm run lint
npm test
```

The test runner discovers `*.test.js` files throughout `__tests__/`. Camera behavior, notification delivery, and repeated scans also need [Android device checks](docs/testing/android-memory-test.md).

[Development guide](docs/contributing.md) · [Expo SDK 54 local setup](https://github.com/expo/expo/blob/sdk-54/docs/pages/guides/local-app-development.mdx)

</details>

<details>
<summary><strong>Build an internal Android preview</strong></summary>

Sign in with the EAS CLI and configure Android signing. In the EAS `preview` environment, set `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY`, `VARNA_API_URL` (the Render HTTPS origin), and `VARNA_SYNC_MODE=preview`.

```bash
eas build --platform android --profile preview --non-interactive --freeze-credentials --no-wait
```

The hosted Preview backend deploys separately from the `varna-render` branch. Development and Production keep scans local. See the [deployment guide](docs/preview-sync.md) for Preview and the separate synthetic Demo.

</details>

## Team

- [Vedant Kulkarni](https://github.com/VedantKulkarni05)
- [Aditi Gite](https://github.com/AditiS2005)
- Aniket Kothawade
- Yogesh Kumbhar

---

## Medical disclaimer

Project Varna is a demonstration of on-device image screening. It has no approval for clinical use. A low-risk result cannot rule out cancer, and a high-risk result cannot confirm it. Do not use the app to decide whether to delay care.

If a spot changes, itches, bleeds, or worries you, arrange an evaluation with a qualified dermatologist. [American Academy of Dermatology guidance](https://www.aad.org/public/diseases/a-z/what-is-skin-biopsy)
