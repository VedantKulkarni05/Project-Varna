# Stage II cloud sync

**Status.** Use the separate hosted Demo for synthetic results. The [hosted preview](../preview-sync.md) uses regular Preview mode. Production keeps all scan data local. The owner reported all seven sync flows working. See the [release review](../stage-ii-review.md). See the [roadmap](../roadmap.md) and [current storage architecture](storage.md).

## Product behavior

- **Opt-in from Profile.** Cloud sync is off by default for each signed-in account. Users can enable it under **Profile → Privacy & Security**. The setting applies across their signed-in devices. Guest scans stay local, including scans later moved to an account. Each signed-in sync client checks for deletion notices even while result sync is off.
- **First upload.** Sync up to 10 of the account's newest eligible results from the device where the user enables sync. Older results stay on that device. Other phones retain their older results locally. Once a client learns sync is enabled, its new signed-in saves queue for upload, including offline saves. Cloud history can grow beyond 10.
- **Delete a synced scan.** After confirmation, remove the result everywhere, including photos, notes and reminders on each receiving device. Deletion of a local-only scan only affects that device. A confirmed deletion of a synced scan survives a disable and re-enable cycle for the same account and scan ID. A full account wipe supersedes the old queue.
- **Delete All My Data.** Wipe all Varna-managed data for that account on this phone, erase cloud results, and instruct every other phone to wipe that owner's history when it next connects under that account. This includes local-only scans and scans saved offline before receiving the wipe. Leave sync off until fresh consent. The Clerk account survives. Guests clear their local history only.
- **Result data only.** Sync the scan ID, saved timestamp, model version, risk level, predicted class, aggregate malignant probability and ordered class probabilities. Keep photos, thumbnails, file paths, body location, symptom notes, and reminders local. A restored result without a local image shows a placeholder.
- **Turn off and erase.** Turning sync off stops uploads and downloads immediately on that device and requests deletion of the account's cloud results. Local results and photos stay on their devices. If offline, show **Cloud deletion pending** and retry when the same account reconnects. Other devices stop syncing once the server accepts the request. After the live cloud data is erased, enabling sync again starts a fresh upload of up to 10 results.

## Architecture

| Layer | Responsibility |
|---|---|
| Expo and SQLite | Keep local screens and screening working offline. Store consent, the sync cursor, and a durable queue per account. Save a result and enqueue its upload in one transaction. Retry on reconnect, launch, or foreground. Pause on sign-out and resume work only for the same account. Migrate existing installs with sync off and preserve local records. |
| Node.js and Express | Provide a versioned API for sync status, enabling sync, uploading and downloading changes, and disabling sync with deletion status. Verify the Clerk session token on every request. Derive the owner ID from that token and validate payloads against the result field allowlist. |
| MongoDB | Use shared collections for account sync state, results, and deletion jobs. Index results by owner and scan ID. Page changes in bounded batches using a server-issued sequence. Use stable scan IDs and idempotent writes so retries cannot duplicate results. Retain deletion markers while sync is enabled so stale uploads cannot restore individual deleted scans. |

[Clerk Express middleware](https://clerk.com/docs/reference/express/clerk-middleware) · [MongoDB multi-tenant architecture](https://www.mongodb.com/docs/atlas/build-multi-tenant-arch/)

### Cloud erasure and backups

When the server accepts a disable request, block cloud reads and writes for that sync generation before deleting its results. Control metadata survives result erasure. An old device or retried request must be unable to upload into a later generation. Delete in resumable batches and report live erasure only when the job finishes. Allow re-enabling only after live erasure completes.

Disclose live erasure and backup expiry separately. Use a **seven-day maximum backup retention** as the planned launch default and verify that the chosen configuration enforces it. Keep a minimal record of account revocations outside the database restore boundary. Apply those revocations before a restored database can serve requests so erased results cannot return. [MongoDB Atlas backup policies](https://www.mongodb.com/docs/atlas/backup/cloud-backup/configure-backup-policy/)

## Integration tests

Run the integration suite with a disposable replica set. The default test URL is `mongodb://127.0.0.1:27184/?directConnection=true&replicaSet=rs0`. Override it with `TEST_MONGO_URI` for another isolated test replica set. Tests generate signed synthetic sessions locally, use two independent SQLite databases and drop only their random test databases.

```sh
npm ci --prefix server
npm --prefix server run typecheck
npm --prefix server test
```

## Acceptance

1. **Backend first.** Use synthetic data in isolated tests to verify ownership checks, the field allowlist, duplicate retries, concurrent requests, and account erasure. Keep result data and tokens out of logs. Monitor failed syncs and unfinished deletion jobs.
2. **Mobile integration behind a release flag.** Test accounts with 0, fewer than 10, and more than 10 local results. Check that later saves sync, restored results work without photos, and sign-out and account switching isolate local queues and records.
3. **Two-device verification.** Turn sync off while one device is offline and another has writes queued. Verify live erasure, rejection of stale uploads, and preservation of local records. Re-enable and verify the fresh 10-result limit. Run a backup-restore drill to confirm erased results stay erased.
