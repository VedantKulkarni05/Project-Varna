# Project Varna Development Guide

## Project overview

Project Varna is a React Native mobile application built with Expo SDK 54 and Expo Router. It provides on-device skin-lesion screening with a bundled TensorFlow Lite model, local SQLite scan history, and app-private photo storage. The app is a screening aid, not a diagnostic service.

The checked-in app uses a mobile clinical threshold of `0.575`, read from `assets/models/model_manifest.json`. This is an app configuration and may differ from thresholds used in Kaggle notebooks, training experiments, or model calibration. Do not change it as part of routine app polish.

## Current project scope

For the current semester, focus on improving, polishing, debugging, and verifying the existing mobile app. The currently integrated model and gatekeeper are considered adequate for this semester's app work; avoid model retraining/tuning and gatekeeper or inference policy changes unless a reproducible app integration defect requires a narrowly scoped correction.

The following are later-stage work and are out of scope for current-semester changes unless the user explicitly redirects the scope:

- Expanding the existing opt-in result sync API beyond the verified Preview scope.
- Appointment booking, production security and compliance work.
- Cloud photo backup.
- Doctor Mode and PDF reports.
- Model fine-tuning or architecture changes, fairness re-evaluation, gatekeeper improvement, and inference-pipeline redesign.

## Repository and build contents

Keep these boundaries when preparing the final handoff.

| Destination | Include |
|---|---|
| Main GitHub branch | Mobile source, Expo configuration, both package lockfiles, local vendor adapter, tests, docs, training source, full server source and the optional Render demo blueprint |
| Backend-only `varna-render` branch | Runtime service and shared types for the existing Render deployment. Publishing to main does not update this service. |
| EAS Android archive | App code and configuration, runtime assets, and local vendor dependency. |
| Local only | Environment files with credentials, private keys, generated certificates, database files, dumps, signing material, APKs and the screen recording |

Review configuration changes for embedded credentials before publishing. Never add test databases or real scan data.

The optional editor and AI-assistant files do not affect Android runtime. Keep `skills-lock.json` paired with its checked-in project skill. Review editor auto-approval and external tool settings before sharing. Ignore rules do not remove tracked files. Check `git status --short --untracked-files=all` and `git ls-files -ci --exclude-standard` before committing. Inspect an EAS archive with `eas build:inspect -p android -s archive -e preview -o /tmp/varna-archive` using a fresh destination.

## Architecture map

- `app/`: Expo Router entry points, startup routing and layouts.
- `src/features/<feature>/` holds screens and feature UI. Scan hooks manage camera controls, assessment and saving. The workflow service owns temporary photos.
- `src/components/` holds the shared tab bar, scan cards, saved images and risk badges.
- `src/theme/theme.ts` provides runtime colors and fonts.
- `src/auth/`: Shared authentication helpers and post-authentication coordination.
- `src/ml/`: Image framing, OpenCV gatekeeper, preprocessing, TFLite inference, risk assessment, and result helpers.
- `src/storage/`: SQLite migrations and repositories, SecureStore-backed local session state, and app-private photo lifecycle.
- `src/notifications/`: Local notification driver, copy, scheduling, and reminder persistence.
- `src/utils/`: Export, report formatting, caching, and ID helpers.
- `assets/models/`: Mobile TFLite artifact and its manifest/contract.
- `ml-training/`: Research and training implementation; it is not the runtime app pipeline.
- `__tests__/`: Node-based unit and integration tests.
- `docs/`: Current architecture, status, development rules, specifications, and archived plans/diagrams.

Clerk authenticates accounts. Production builds store results locally. Use the [hosted preview guide](preview-sync.md) for regular Android Preview and the separate synthetic demo.

## Root configuration

| Files | Role in this project |
|---|---|
| `app.json`, `app.config.js`, `eas.json` | Expo reads the base app settings from JSON. The JavaScript config applies hosted Preview or Demo settings. EAS defines Development, Preview and Production profiles. |
| `package.json`, `package-lock.json` | npm scripts, dependency requirements and the resolved versions used by `npm ci`. |
| `babel.config.js`, `metro.config.js` | Babel applies the Expo and NativeWind presets. Metro loads the CSS entry point and bundles `.tflite` model files. |
| `global.css`, `tailwind.config.js` | NativeWind processes the Tailwind directives and scans `app/` and `src/`. Keep shared tokens aligned with `src/theme/theme.ts`. |
| `tsconfig.json`, `global-d.d.ts`, `nativewind-env.d.ts` | TypeScript settings, the `@/` alias, image and model imports, and NativeWind component types. Expo generates `expo-env.d.ts` locally and Git ignores it. |
| `eslint.config.js` | Expo lint rules for development checks. |
| `postcss.config.mjs` | The web CSS configuration references `@tailwindcss/postcss`, which is absent from the locked dependencies. The Android app uses NativeWind with Tailwind CSS 3.4.19. |
| `render.yaml` | Optional [hosted Demo blueprint](preview-sync.md#deploy-a-separate-synthetic-service). The hosted Preview backend deploys from the separate `varna-render` branch. |

## Coding conventions and boundaries

- Use strict TypeScript and follow the nearby file's established conventions.
- Keep `app/` exclusively for routes and route layouts. Put feature UI in `src/features/` and reusable UI in `src/components/`. Expo Router treats non-route files inside `app/` as routes. Preserve the existing component/service boundaries and keep SQL in storage repositories where practical.
- Keep screens focused on UI state, navigation, and user feedback. Use existing service/repository boundaries for substantial workflows; Profile privacy actions belong in `src/storage/userData.ts`. Extract UI into the existing feature folders when it clarifies responsibility.
- Styling intentionally uses NativeWind and React Native inline styles together. Use NativeWind for static layout, spacing, typography, colors, and borders. Keep React Native styles for runtime-computed values, animation, platform-specific values, and component APIs that require them. Do not perform a project-wide migration just to remove existing inline styles; make focused styling changes alongside related UI work. See `docs/styling.md`.
- Maintain owner-ID scoping in repository operations. Guest data uses an empty owner ID; authenticated data uses the Clerk user ID.
- Store relative photo paths in SQLite and resolve them at display time through the photo-storage helpers.
- Keep native modules testable. Follow the existing lazy loading and injectable-driver patterns for Expo Notifications and SecureStore rather than introducing native imports into headless test paths.
- Avoid unrelated rewrites and dependency changes. Keep changes focused on the reported app issue.

## Model and clinical safety rules

- Treat the TFLite file, manifest labels/order, tensor shape/layout/dtype, normalization, and mobile threshold as a coupled runtime contract.
- The current mobile runtime threshold is `0.575` in `assets/models/model_manifest.json`. Some training documents may describe `0.2550`; preserve that distinction and clearly label which environment each value describes. Do not silently change the mobile threshold to match a notebook or stale app documentation.
- Do not describe predictions as diagnoses or histological findings. Preserve the screening limitation and professional-evaluation guidance.
- Do not upload lesion images, scan metadata, symptom notes, or other health data to external services. Any future sync or backup requires an explicit product decision and privacy/consent review.
- Never add real credentials, tokens, or secrets to source control or documentation. Do not inspect or print `.env` contents.

## Expo documentation rule

Before writing code, consult the exact SDK-versioned Expo documentation required by the existing instructions: <https://docs.expo.dev/versions/v54.0.0/>. Confirm the page is actually serving SDK 54; if it redirects to a newer SDK, do not treat that content as SDK 54 guidance. Check the installed package versions in `package.json`. When the hosted version redirects, use the official [Expo `sdk-54` documentation source](https://github.com/expo/expo/tree/sdk-54/docs/pages) and installed package types/source to verify the relevant API.

## Development and verification commands

- `npm start` — start Expo development server.
- `npm run android` — build/run the Android native app locally.
- `npm run ios` — build/run iOS where the native toolchain is available.
- `npm run web` — start the web target.
- `npm run typecheck` — TypeScript check.
- `npm run lint` — Expo ESLint check.
- `npm test` — discovers `*.test.js` recursively under `__tests__/`. Place tests in their domain folder. Storage tests require the `sqlite3` CLI.

Camera, OpenCV, TFLite, filesystem, and notification behavior also require a custom development client and device-level verification; a passing Node test suite does not establish native end-to-end behavior. Do not run tests or builds unless requested or needed to verify an explicitly authorized change.

## Change and review guidance

1. Read the relevant implementation and current project documentation before editing.
2. Distinguish app runtime behavior from Kaggle/training behavior and from planned future work.
3. Preserve architecture and existing behavior unless evidence shows a defect.
4. For behavior changes, update focused tests and the relevant documentation when authorized; report checks performed and any device-only verification still needed.
5. Keep project status claims tied to code, test output, or device evidence. Do not turn a planned feature into a claim of implementation.
6. Maintain the [documentation index](README.md) and [current status](current-status.md) when architecture or verification evidence changes. Keep historical audits in `docs/archive/`; update relative links and `.easignore` when moving documentation.

## Project references

- `README.md` — app overview, setup, and runtime architecture.
- `docs/roadmap.md` — current semester scope, priorities, and deferred work.
- `docs/ml/gatekeeper-specification.md` — mobile gatekeeper behavior and policy.
- `docs/archive/phase-1-audit.md` — historical implementation audit and verification boundaries.
- `docs/architecture/storage.md` and `docs/architecture/notifications.md` — subsystem conventions.
- `ml-training/README.md` — restored Run 3 source, checkpoint provenance and retained future research plans; distinguish these materials from mobile runtime behavior.
- `docs/testing/android-memory-test.md` — manual Android repeat-inference procedure.
