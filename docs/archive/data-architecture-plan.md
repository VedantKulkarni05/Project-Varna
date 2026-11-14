> Archived context. Findings, plans, paths, and verification claims below belong to the original review. Use [current status](../current-status.md) and [architecture](../architecture/README.md) for the implemented app. Original dates and historical claims are retained.

PROJECT VARNA: DATA ARCHITECTURE AND REMAINING PHASES PLAN

**Plan reviewed:** November 14, 2026. This document describes intended later-stage architecture, not services already implemented. The current semester is limited to app polish, debugging, and verification. The app currently has no MongoDB/API, metadata sync, or cloud photo backup; a Clerk publishable key is required at startup before the guest flow can be reached. MongoDB/API and optional metadata sync, cloud photo backup, Doctor Mode, and PDF reports remain future work. Model fine-tuning, gatekeeper improvement, and inference changes are deferred to the next stage/semester.

1.  SUMMARY OF DECISIONS


*   Phase 1 (on-device camera/gallery scan, gatekeeper, TFLite inference, risk result) is complete. Deterministic fixtures, model-contract validation, preprocessing-contract tests, and an Android repeat-inference procedure have been added; the physical-device memory run remains pending.

*   Local database: SQLite (expo-sqlite). This is the source of truth on the phone. MMKV is not used for scan data.

*   MMKV is not used for scan data. It may be used for tiny UI preferences only, or not at all.

*   Photos are stored as files in the app's private folder. The database stores only their relative paths.

*   Guest mode exists after the configured app reaches onboarding, so scanning and history can work without an account or internet. The current root layout still requires a Clerk publishable key at startup.

*   Accounts use Clerk. Cloud storage uses MongoDB Atlas, accessed only through your own backend API (Node.js + Express).

*   Cloud sync is optional and off unless the user chooses it. The cloud copy is a backup and restore option, not the primary copy.

*   Sync uploads scan metadata only, not photos. Photo backup is a possible later extra with its own separate consent.


1.  WHY THIS FITS THE PROJECT


Your project document promises a fully offline, privacy-preserving app that works without cloud infrastructure. This design keeps that promise. Every core feature (scan, save, history, dashboard, detail view, delete) works with no account and no network. The cloud is an add-on the user has to actively choose, so it does not weaken the offline claim. Your objectives also list longitudinal lesion tracking as future scope. Preparing the database for it now costs almost nothing, and it avoids a painful migration later.

1.  PHOTO STORAGE


Why files and not the database: a database row is small and fast to search, while a photo is several megabytes. Putting photos inside SQLite makes the database file huge and slows everything down. Instead, the photo goes in a folder and the database row records where it is.

Folder layout, inside the app's private documents directory:

*   A "scans" folder.

*   Inside it, one subfolder per scan, named with the scan's unique ID.

*   Inside each subfolder: the saved image and a small thumbnail.


Rules:

*   Save only on "Save to History." Until the user taps it, the captured photo stays in the temporary cache, which the phone may clear at any time. On save, copy the image into the permanent folder.

*   Store relative paths (for example `scans/<scan-id>/image.jpg`), never full paths. Full paths can change after app updates or restores.

*   Create a small thumbnail at save time and use it in the dashboard and history lists. Loading full photos into lists makes scrolling slow.

*   Shrink the saved image to a reasonable size. The model only uses 224x224, so full camera resolution is not needed, and 100+ scans could otherwise use hundreds of MB.

*   Deleting a scan removes the database row and that scan's whole folder. Leftover skin photos on the phone are a privacy problem.

*   Do not save images the gatekeeper rejected.


1.  LOCAL DATABASE DESIGN


Your ScanRecord from the roadmap is a good base. Add the following now, because they are cheap today and painful to add later.

Per scan:

*   A unique ID generated on the phone (UUID), so records never clash when uploaded.

*   createdAt and updatedAt, stored as timestamps rather than Date objects.

*   deletedAt, so deletions can be synced later.

*   syncState: local-only, pending, or synced.

*   ownerId: empty for guests, filled in when an account exists.

*   modelVersion, so old results stay interpretable after the model is updated.

*   Relative image path and relative thumbnail path.

*   Risk level, top class, malignant probability, and all probabilities (stored as JSON text in one column).

*   Optional bodySite and symptomNotes, empty for now, for the symptom checker in Phase 3.

*   Optional lesionId, so several scans of the same lesion can be grouped later (the future-scope tracking objective). No UI is needed for it yet.


A small settings table:

*   Sync on or off.

*   When the user consented.

*   Which version of the privacy text they agreed to.


Other rules:

*   All screens talk to one storage layer (repository), never to SQLite directly. This is what lets Phase 3 be added without rewriting screens.

*   Use schema versioning and migrations from day one.

*   Derived values such as total scans, last scan date, and consecutive-day streak are computed from the data and are not stored or synced.


1.  PHASE 2 PLAN (LOCAL APP)


Goal: a complete, usable app with local persistence. No account or network needed.

Step 1: Database setup is implemented with versioned SQLite migrations, repositories, scan records, and settings. Step 2: Photo handling is implemented with copy-on-save, resized images, thumbnails, relative paths, orphan cleanup, and deletion. Step 3: The Scan Result screen persists accepted results only after "Save to History," with rollback if database insertion fails. Step 4: Scan History is implemented with newest-first ordering, All / High Risk / Follow-up filters, search by date or class, and detail navigation. Step 5: Scan Detail is implemented with the full result, photo, notes, and individual deletion. Step 6: The Dashboard computes totals, last scan date, and a real consecutive-day streak from SQLite. Step 7: Privacy tools remain. Step 8: Navigation polish and loading states remain.

Definition of done: a guest with no internet can scan, save, browse, search, open, and delete scans, and can delete everything. Force-closing and reopening the app loses nothing.

1.  PHASE 3 PLAN (REORDERED TO REDUCE RISK)


Order: accounts and consent, then secondary features, then cloud sync last. Sync is the riskiest piece. If time runs short, you still finish with a complete, polished app.

Phase 3A: Accounts and consent

*   Clerk is already integrated. Finish login and register screens, and keep the guest option.

*   Consent screen at signup, as its own choice, not pre-selected: "Do you want to sync your data to the cloud?" Yes or No. Creating an account must not depend on the answer.

*   The same setting is available later in Settings.

*   Record the choice, timestamp, and privacy text version locally and on the user's cloud record.

*   Guest to account: existing guest scans are kept and attached to the new account by filling in ownerId.

*   Signing in to an existing account from a phone with guest scans: ask "Add the scans on this phone to your account?" Yes merges them.

*   Sign-out returns to guest state. Scans show only for their owner, so the next person signing in on the same phone does not see previous scans.


Phase 3B: Secondary features

*   Learn screen (lesion guide), Profile screen, Urgent Result screen, Symptom Checker, Dermatologist finder, and visual polish. These are visible in demos and low risk.


Phase 3C: Cloud sync (last)

Backend (Node.js + Express + MongoDB Atlas):

*   Verify the Clerk token on every request.

*   Take the user's identity from the token only, never from the request body.

*   Use Clerk webhooks for user created and user deleted events.

*   MongoDB connection details live only on the server, never in the app.


MongoDB data:

*   A users collection: Clerk ID, sync on or off, consent time, consent version.

*   A scans collection: user ID, the scan's unique ID, result fields, updatedAt, and deletedAt. A unique index on user ID plus scan ID prevents duplicates.


API actions needed:

*   Upload a batch of scans (safe to repeat).

*   Download scans changed since a given time (for restore).

*   Update the sync consent setting.

*   Delete all of my cloud scans.

*   Delete my account (removes cloud data and the Clerk user).


How sync works (keep it one-directional and simple):

*   When sync is on, scans marked pending are uploaded in batches, then marked synced.

*   Triggers: after saving a scan, when the app opens with internet, and a manual "Sync now" button. Skip fancy background sync.

*   Scans never change after creation. Only notes and deletion can change, so conflicts are rare. Use "latest update wins."

*   Deletions are sent as markers (deletedAt) and then cleaned up.

*   Restore on a new phone downloads history and creates local records. Photos are not restored, so show a placeholder image.

*   Tell users plainly at opt-in: history is backed up, photos stay on this phone only.


1.  WHAT HAPPENS WHEN THE USER CHANGES THEIR MIND


*   Yes to No: stop uploading immediately. Local data is untouched. Ask whether to also delete cloud data, with two clear options (delete now, or keep it there until they delete it). Explain what each means.

*   No to Yes: ask whether to upload existing history too, or only new scans from now on. Upload in the background with visible progress.

*   Sign out: local data stays, cloud connection stops, and scans stay visible only to their owner.

*   Delete account: remove cloud data and the account itself. Both Clerk and MongoDB hold data, so both must be cleaned up.

*   Offline when switching: the choice is saved locally right away, and any cloud deletion waits and retries once the phone is online.

*   General rule: the user's choice takes effect immediately on the phone, and the cloud catches up afterward.


1.  PRIVACY AND SECURITY CHECKLIST


*   Cloud is off until the user actively enables it, and it can be turned off any time.

*   Consent is recorded with a timestamp and privacy text version.

*   Photos never leave the phone in the default design.

*   Deleting a scan deletes its photo file. Deleting the account deletes cloud data.

*   Do not log file paths, raw outputs, or probabilities in production builds.

*   HTTPS everywhere, and a token check on every backend request.

*   A user can only ever read or change their own records.

*   Optional hardening if time allows: encrypt the local database. Since you already use a custom dev client, this is possible.

*   Phone-level cloud backups (iCloud or Google) may copy app data. Decide deliberately whether to exclude the scans folder.

*   India's DPDP Act 2023 covers consent and the right to erasure for personal data. Confirm with your guide how far your project should align.

*   Present results as risk screening and decision support, not diagnosis, matching your expected outcomes.


1.  RISKS AND HOW TO HANDLE THEM


*   Half-finished sync: sync is last in the order. If unfinished, cut it down to upload and delete only, and skip restore.

*   Interrupted uploads: use unique IDs and repeat-safe uploads, so retrying never creates duplicates.

*   Orphan photos or rows: always delete database row and folder together, and add a small cleanup check on app start.

*   Schema changes on real devices: keep the schema small, change it rarely, and always use migrations.

*   Data loss on uninstall (local-only users): offer export, and say clearly in the app that local data lives only on the phone.

*   Storage growth: shrink saved images and use thumbnails for lists.

*   Model version drift: always store the model version with each scan.


1.  TESTS WORTH DOING


*   Guest with no internet: scan, save, browse, delete, force-close, reopen.

*   Delete a scan and confirm the photo folder is gone.

*   Guest creates an account and the scans attach correctly.

*   Sign in to an existing account from a phone that has guest scans, and test both merge answers.

*   Switch sync Yes to No to Yes, with and without internet.

*   Kill the app mid-upload, reopen, and confirm no duplicates.

*   Delete a scan locally and confirm the cloud copy is removed after the next sync.

*   Delete account and confirm both Clerk and MongoDB are empty.

*   Two different accounts on one phone cannot see each other's scans.


1.  THINGS TO CUT IF TIME RUNS SHORT (IN THIS ORDER)

2.  Photo backup to the cloud (already not planned).

3.  Restore on a new device.

4.  Background and automatic sync (keep only a "Sync now" button).

5.  Database encryption.

6.  Some Phase 3B extras such as the Dermatologist finder map.


Keep no matter what: Phase 2 completely, guest mode, delete-all, consent screen, and opt-in upload with delete-my-cloud-data.

1.  DOCUMENTATION CLEANUP (BECAUSE THESE WILL BE READ BY REVIEWERS)


*   Roadmap: change "SQLite or MMKV, decide in Phase 2" to "SQLite decided." Also add the reordered Phase 3 (accounts, secondary features, sync last), and note that sync uploads metadata only.

*   Project document, tech stack table: SQLite is now the source of truth for scan history; MMKV is not used for scan records and may be used only for small UI preferences if needed.

*   Project document, tech stack table: the TensorFlow Lite row currently says "Image preprocessing and data augmentation during training," which looks like a copy-paste error. It should describe on-device model inference.

*   README and Technical Handover: the audit found claims about storage that was not built at the time. SQLite scan persistence, photo lifecycle, history, detail, and dashboard flows are now implemented; privacy export/delete-all and native persistence verification remain.

*   Add one sentence to the project document explaining that cloud sync is optional and opt-in, so it does not conflict with the "fully offline" claim.
