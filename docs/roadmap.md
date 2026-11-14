# Project Varna — App Roadmap

**Updated:** November 14, 2026. Current-semester scope is improving, polishing, debugging, and verifying the existing mobile app.

## Completed in the current app work

- [x] Add scroll clearance above the floating tab bar.
- [x] Align the scan layout with the Skin Scan PDF using a scrollable page and contained camera preview.
- [x] Move result presentation and shared auth helpers out of the route directory.
- [x] Extract Profile export/deletion workflows into the storage layer and fix owner-scoped photo deletion.
- [x] Group scan-specific cards and badges under `components/scan/`.
- [x] Consolidate app documentation with current guidance, an archive, and short agent entry points.

Implementation and automated checks are recorded in [current status](current-status.md). Completed code work is not a claim of physical-device acceptance.

## Remaining app work

- [ ] Verify the scan screen and tab-bar clearance on small screens and with larger system fonts.
- [ ] Exercise camera/gallery capture, torch, camera switching, zoom, rejected images, retry, and save on target Android hardware.
- [ ] Confirm the visual scan guide against the centered-square crop on a device.
- [ ] Verify native export directory selection, cancellation, write-failure fallback, sharing, and temporary-file cleanup.
- [ ] Verify local notification permission handling, delivery, pause/resume, cancellation, and navigation from a notification tap.
- [ ] Check guest/account transitions, account isolation, interrupted authentication, and relaunch persistence on a device.
- [ ] Run the [repeated-inference memory procedure](testing/android-memory-test.md).
- [ ] Review result terminology, loading/error/empty states, accessibility labels, contrast, and text scaling.
- [ ] Verify a release APK install and the presentation flow on physical hardware.

## Planned dermatologist finder

The [feature roadmap](features/find-dermatologist/README.md) now targets a Supabase Edge Function and PostgreSQL operational tables for basic clinic listings, an administrator-controlled OFF-by-default switch, and a shared **630-attempt monthly cap**. Follow the [Supabase setup guide](features/find-dermatologist/supabase-setup.md) for account configuration, credentials, and deployment responsibilities.

This is planning work only. The app still uses the existing external Maps/directory handoff; Supabase services, integrated listings, native maps/location, and the shared counter are not implemented. The signed-in/guest access rule remains open. This scoped finder plan does not include health-data synchronization or photo backup.

## Deferred to later stages

- MongoDB/API and optional metadata synchronization.
- Cloud photo backup.
- Doctor Mode and PDF reports.
- Model fine-tuning, fairness re-evaluation, gatekeeper improvement, and inference-pipeline changes, except a narrowly scoped fix for a proven app integration regression.
- Booking integrations and additional cloud-dependent product features beyond the basic finder plan above.

Preserve the mobile threshold `0.575`. Kaggle/training calibration values do not override the deployed app manifest.

The [previous completion roadmap](archive/mobile-completion-roadmap.md) retains earlier phases, dated test counts, and audit checklists for historical context.
