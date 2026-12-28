# Project Varna — App Roadmap

**Updated:** December 24, 2026. Stage II feature development is complete for the academic demonstration. Keep Android Preview build 5 as the baseline.

## Completed in the current app work

- [x] Add scroll clearance above the floating tab bar.
- [x] Align the scan layout with the Skin Scan PDF using a scrollable page and contained camera preview.
- [x] Move result presentation and shared auth helpers out of the route directory.
- [x] Extract Profile export/deletion workflows into the storage layer and fix owner-scoped photo deletion.
- [x] Group scan-specific cards and badges under `src/components/scan/`.
- [x] Consolidate app documentation with current guidance, an archive, and short agent entry points.

Implementation and automated checks are recorded in [current status](current-status.md). Completed code work is not a claim of physical-device acceptance.

## Additional device checks and presentation rehearsal

- [ ] Verify the scan screen and tab-bar clearance on small screens and with larger system fonts.
- [ ] Exercise camera/gallery capture, torch, camera switching, zoom, rejected images, retry, and save on target Android hardware.
- [ ] Confirm the visual scan guide against the centered-square crop on a device.
- [ ] Verify native export directory selection, cancellation, write-failure fallback, sharing, and temporary-file cleanup.
- [ ] Verify local notification permission handling, delivery, pause/resume, cancellation, and navigation from a notification tap.
- [ ] Check guest/account transitions, account isolation, interrupted authentication, and relaunch persistence on a device.
- [ ] Run the [repeated-inference memory procedure](testing/android-memory-test.md).
- [ ] Review result terminology, loading/error/empty states, accessibility labels, contrast, and text scaling.
- [ ] Rehearse the full presentation on physical hardware. The owner has installed Preview build 5.

## Stage II cloud sync and handoff

- [x] Deploy the [Preview API](preview-sync.md) on Render with Atlas and deliver the standalone APK.
- [x] Verify upload, cross-device download, offline sync, single deletion, erasure on disable, account wipe and account isolation. The owner reports all seven passed.
- [x] Verify delayed deletion across re-enablement, duplicate delivery and local snapshot restore in both API modes.
- [x] Audit dependencies, remove the unused reminder re-export and compare the Android exports. Build 5 remains current.
- [x] Document retention limits, recovery constraints and [review findings](stage-ii-review.md). Privacy approval for real-world use remains open.
- [ ] Preserve the reviewed source revision as the final handoff step.

## Deferred beyond the academic milestone

- Cloud photo backup.
- PDF medical reports.
- Doctor Mode.
- Appointment booking and clinic integrations.
- Model improvements, fairness evaluation, gatekeeper changes and inference redesign.
- Production-grade security and compliance, including formal privacy approval, hosted recovery verification and resolution of outstanding security findings before public release.

Preserve the mobile threshold `0.575`. Kaggle/training calibration values do not override the deployed app manifest.

The [previous completion roadmap](archive/mobile-completion-roadmap.md) retains earlier phases, dated test counts, and audit checklists for historical context.
