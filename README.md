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

Varna answers three questions in order. **Can the app use this photo? Is the model confident enough to show a result? Which risk label applies?** All three decisions happen on the phone. The model sees the cropped image only. Notes, body location, and previous scans do not influence the score.

#### From photo to result

```mermaid
flowchart TD
    Camera[Camera] --> Crop
    Gallery[Gallery] --> Crop
    Crop["Check dimensions and crop the center square"] --> Check{"Skin coverage and detail pass?"}
    Check -->|No| Retry["Explain rejection and offer a retry"]
    Check -->|Yes| RGB["Resize to 224 × 224 and normalize RGB"]
    RGB --> Model["ProjectVarnaNet · TensorFlow Lite"]
    Model --> Scores["Validate eight outputs and apply softmax"]
    Scores --> Confidence{"Confidence checks pass?"}
    Confidence -->|No| Retry
    Confidence -->|Yes| Risk["Apply risk rules"]
    Risk --> Result["Show low, high, or uncertain"]
    Result -->|Retake| Discard["Discard temporary crop"]
    Result -->|Save to History| Local["Save photo, thumbnail, and local record"]
    Local -.->|Eligible Preview saves with sync enabled| Sync["Sync result data only"]
```

#### 1. Check the photo before running the model

The [scan workflow](src/features/scan/services/scanWorkflow.ts) sends camera and gallery images through the same [framing step](src/ml/scanImage.ts). Both sides must be at least 96 pixels long, and the longer side can be at most three times the shorter side. Varna takes the largest centered square. A spot near the edge can fall outside that crop.

The [image checks](src/ml/gatekeeper.ts) use a **512 × 512** copy of the crop. The image must pass all three checks below.

| Check | What the app looks for | Passing rule |
| --- | --- | --- |
| Skin coverage | Two color detectors, YCrCb and HSV, independently mark pixels that resemble skin. | Both detectors mark the same 15% or more of the image, or either detector marks at least 22%. |
| Overall detail | Variation in brightness and the fraction of pixels on edges detected by OpenCV Canny. | Grayscale variance ≥ 120 and edge density from 0.03% through 25%. |
| Center detail | A difference between the center and the surrounding ring, or enough variation within the center itself. | Focal contrast ≥ 3.5 or center variance ≥ 60. |

These checks can reject a uniform image or a busy background. Passing them does not establish that a lesion is present. [Validation rules and thresholds](src/ml/gatekeeperPolicy.ts)

#### 2. Convert the crop into eight scores

The app returns to the original square crop for [model preprocessing](src/ml/preprocessing.ts). It resizes the crop to **224 × 224**, converts the pixels to RGB, scales each channel to 0–1, and applies [ImageNet normalization](src/ml/preprocessingPolicy.ts). The result is one `float32` tensor with shape `[1, 224, 224, 3]` in batch, height, width, channel order.

The [inference engine](src/ml/inference.ts) loads the bundled model once and reuses it. TensorFlow Lite returns eight raw scores called *logits*. The app [checks their shape and values](src/ml/modelContract.ts), then applies *softmax* to produce eight scores that add up to 100%. A processing error or invalid output stops the assessment.

The result screen uses two different numbers from that same set of scores.

| Displayed value | Calculation |
| --- | --- |
| **Confidence level** | The largest individual score across all eight categories. Its category supplies the displayed prediction. |
| **Malignant probability** | The sum of the scores for melanoma, basal cell carcinoma, squamous cell carcinoma, and actinic keratosis, as grouped by the [mobile manifest](assets/models/model_manifest.json). |

The other four categories are melanocytic nevi, benign keratosis, dermatofibroma, and vascular lesion. The grouping is specific to this model. The displayed percentage cannot establish an individual's chance of having cancer.

#### 3. Decide whether to display a result

The [screening pipeline](src/ml/index.ts) checks whether one category stands out and how widely the scores are spread. **Normalized entropy** measures that spread. It approaches 1 when all eight scores are similar. The app applies the following rules in order, using the scores before rounding them for display.

| First matching condition | Outcome |
| --- | --- |
| Top score below 35% **or** normalized entropy above 0.94 | **Rejected.** The app asks for a clearer photo and produces no risk label. |
| Top score below 45% after passing the first check | **Uncertain.** The app displays a result and suggests a retake. It also recommends consultation if the combined score reaches 57.5%. |
| Top score at least 45% and combined score at least 57.5% | **High risk.** |
| Top score at least 45% and combined score below 57.5% | **Low risk.** |

**Example with fictional scores.** Suppose the four categories in the combined score receive 46%, 7%, 4%, and 3%. The other four receive 15%, 10%, 9%, and 6%. The highest individual score is **46%**, while the combined score is **60%**. The confidence checks pass, so the app displays **high risk**. The 57.5% threshold applies to the sum. [Risk decision code](src/ml/riskLogic.ts) · [Evaluation limits](docs/current-status.md#known-limitations-and-pending-verification)

#### 4. Save or discard the scan

The [scan screen](src/features/scan/screens/ScanScreen.tsx) keeps a successful crop temporarily so the user can review it. Retaking the photo discards the crop. Choosing **Save to History** creates a private image and thumbnail, then writes the scores, model version, file paths, timestamp, and optional notes and body location to the current user's SQLite record.

If the write fails, the [save routine](src/storage/saveScanResultCore.ts) attempts to remove partial files. The current user can retry while the screen is open. The workflow ignores late results after an account change and waits for an active save to finish before cleaning up its crop. [Optional Preview sync](docs/architecture/cloud-sync.md) runs separately and excludes the photo, thumbnail, body location, and notes.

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

Sign in with the EAS CLI and configure Android signing. Set `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the EAS `preview` environment. The [Preview profile](eas.json) supplies the public sync mode and Render URL so Expo can resolve the app configuration before EAS loads hosted variables.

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
