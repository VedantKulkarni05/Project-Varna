# Stage II cloud sync

**Status, December 24, 2026.** Local staging is implemented for synthetic results. The [hosted preview](../preview-sync.md) uses regular Preview mode. Production keeps all scan data local. The owner reported all seven sync flows working. See the [release review](../stage-ii-review.md). See the [roadmap](../roadmap.md) and [current storage architecture](storage.md).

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

## Staging runbook

Staging is a separate copy of Varna for testing with made-up scans. Expo builds the Android app. Your computer runs both the test API and Metro, which delivers the JavaScript to the phones.

### Start the local server

Use Node 24+, Docker Compose, a dedicated Clerk development instance, and two phones on the same Wi-Fi as the computer. Use the same test account on both phones for sync checks. Use a second account to verify isolation. Run `ip -4 addr` on Linux and choose the active Wi-Fi interface's address. Both devices need to reach TCP ports 8443 and 8081.

In a Bash terminal at the repository root, replace the example IP and public key. Enter the Clerk test secret at the hidden prompt. Keep this secret in the server terminal.

```bash
export VARNA_HOST=192.168.1.20
export VARNA_CLERK_PUBLISHABLE_KEY=pk_test_REPLACE_ME
read -rsp "Clerk staging secret key " VARNA_CLERK_SECRET_KEY
export VARNA_CLERK_SECRET_KEY
docker compose --env-file /dev/null -f staging/compose.yaml up -d --build
docker compose --env-file /dev/null -f staging/compose.yaml cp https:/data/caddy/pki/authorities/local/root.crt staging/root.pem
```

Check that the server responds with HTTP 401 to a request without a session. This confirms the TLS certificate and the authentication requirement.

```sh
curl -i --cacert staging/root.pem "https://$VARNA_HOST:8443/v1/sync/control?after=0"
```

### Build and test through Expo EAS

The `staging` profile extends the Android development profile with a separate application ID. The regular `development` profile runs the mobile app with local-only storage. In the linked Expo project's **Environment variables** settings, add these values to **development**. [Expo environment variables](https://docs.expo.dev/eas/environment-variables/) · [Build variants](https://docs.expo.dev/build-reference/variants/)

| Variable | Type | Value |
| --- | --- | --- |
| `VARNA_HOST` | Plain text | The computer's Wi-Fi IPv4 address without a port |
| `VARNA_CLERK_PUBLISHABLE_KEY` | Plain text | The test publishable key used above |
| `VARNA_CA_FILE` | File | Upload the public certificate at `staging/root.pem` |

Open a fresh terminal at the project root. Use the same host and public key. The EAS profile sets the staging flag during the build. Metro needs that flag locally as well.

```sh
export EXPO_NO_DOTENV=1
export VARNA_HOST=192.168.1.20
export VARNA_CLERK_PUBLISHABLE_KEY=pk_test_REPLACE_ME
npm ci
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile staging
```

Install the APK from the completed build link on both phones. Start Metro from that second terminal and open its QR code in **Varna Staging** on each phone. Leave Metro and Docker running. [Expo development builds](https://docs.expo.dev/develop/development-builds/use-development-builds/)

```sh
VARNA_STAGING=1 npx expo start --dev-client --lan
```

1. Sign in on both devices. On phone A, open **Profile → Privacy & Security**. Use **Save synthetic scan** 12 times, then **Enable sync**. On phone B tap **Sync now**. A fresh account should show the newest 10 results on B with image placeholders.
2. Save another synthetic scan on A. Tap **Sync now** on B and check for 11 results. Delete that result on B and confirm that A removes the matching scan on refresh.
3. With the app already loaded on B, disconnect it and save another fixture. Turn sync off on A, reconnect B and verify local history survives while cloud results are erased.
4. On the disposable account only, repeat the offline save and choose **Delete All My Data** on A. Reconnect B. Verify the other phone clears this account's history, including the offline fixture, and leaves sync off.

If the staging controls are missing, check the installed app name and Metro flag. If sync fails, verify the IP address, firewall, Docker services, and that both ends use the same Clerk test instance. If Caddy generates a new root certificate, replace the EAS file and rebuild the APK.

### Local Android build alternative

In a separate mobile shell set the same host and test publishable key. Use a fresh native project directory for staging. Expo prebuild generates the staging package and puts the Caddy public CA in debug resources. Rebuild after changing the CA. Run the Android command for each device and use the same Metro server.

```sh
export EXPO_NO_DOTENV=1 VARNA_STAGING=1
npm ci
npx expo prebuild --platform android
npx expo run:android --device
```

The staging package is `com.vedantkulkarni.projectvarna.staging`. The native ID, development mode and staging flag must all match. Create synthetic scans in **Profile → Privacy & Security → Save synthetic scan**. The app uses the bundled icon as a local photo. Camera and gallery assessments stay local. Tap **Sync now** for deterministic checks. The worker also runs on launch, reconnect, foreground, and every 30 seconds in the foreground. A device that has signed out applies pending commands when the same owner returns.

### Protocol and restore

The Express service under `/v1/sync` uses a Clerk session bearer token and a matching `X-Varna-Session` header. `GET /control` supplies the account state, generation, wipe version and paged deletion IDs. `GET /results` reads a generation with a sequence cursor. `POST /enable` submits consent and the frozen seed. `POST /results`, `/delete-scan`, `/disable` and `/wipe` use operation IDs for retries. The shared [contract](../../src/sync/contract.ts) validates synthetic output at both ends.

MongoDB keeps revocations, operation receipts, erasure status and deletion markers in `varna_control`. Only `varna_results` is included in application snapshots. Restore merges rows whose generation remains active and whose ID has no deletion marker. The snapshots share the staging MongoDB instance and serve as a restore drill. They expire for restore at six days with a TTL index for physical cleanup. Verify actual physical retention against the seven-day ceiling before any real-data rollout.

```sh
docker compose --env-file /dev/null -f staging/compose.yaml exec api npm run snapshot -- save drill
# Delete records or turn off sync, then wait for erasure to complete.
docker compose --env-file /dev/null -f staging/compose.yaml exec api npm run snapshot -- restore drill
```

Run the integration suite with a disposable replica set. The default test URL is `mongodb://127.0.0.1:27184/?directConnection=true&replicaSet=rs0`. Override it with `TEST_MONGO_URI` for another isolated test replica set. Tests generate signed synthetic sessions locally, use two independent SQLite databases and drop only their random test databases.

```sh
npm ci --prefix server
npm --prefix server run typecheck
npm --prefix server test
```

## Acceptance

1. **Backend first.** Use synthetic data in staging to verify ownership checks, the field allowlist, duplicate retries, concurrent requests, and account erasure. Keep result data and tokens out of logs. Monitor failed syncs and unfinished deletion jobs.
2. **Mobile integration behind a release flag.** Test accounts with 0, fewer than 10, and more than 10 local results. Check that later saves sync, restored results work without photos, and sign-out and account switching isolate local queues and records.
3. **Two-device verification.** Turn sync off while one device is offline and another has writes queued. Verify live erasure, rejection of stale uploads, and preservation of local records. Re-enable and verify the fresh 10-result limit. Run a backup-restore drill to confirm erased results stay erased.
