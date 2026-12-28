# Standalone Android sync preview

## Current regular Preview APK

[Build 5](https://expo.dev/accounts/vedant-kulkarni/projects/Project-Varna/builds/3fa0d891-a012-497c-8457-d0de0164d5d4) uses the existing Android application ID `com.vedantkulkarni.projectvarna`. It can update a compatible signed installation. It does not include a synthetic scan button. The EAS preview environment has `VARNA_SYNC_MODE=preview` and `VARNA_API_URL=https://varna-sync.onrender.com`.

[Render](https://dashboard.render.com/web/srv-dcmct1avcj2c7392k6o0) runs on the free Singapore plan from the [backend-only branch](https://github.com/VedantKulkarni05/Project-Varna/tree/varna-render). Automatic deploys are off. The independent branch contains the API and shared types. Changes on main must be explicitly copied to that branch and manually deployed.

**Live preview, December 24, 2026.** Render deployed commit `793a2a1` with `VARNA_STANDBY=0`. The API completed MongoDB index initialization. [Health](https://varna-sync.onrender.com/health) returned preview mode. Unauthenticated control and results reads and an empty results write returned HTTP 401. The owner subsequently confirmed all seven sync scenarios. See the [Stage II review](stage-ii-review.md) for outstanding release decisions. Use clean test accounts with fabricated inputs only until privacy review is complete.

To pause sync, set `VARNA_STANDBY=1` and redeploy. Standby returns HTTP 503 for sync routes. Pending device actions can resume on activation.

### Configuration reference for redeployment

1. Keep Atlas on the free tier. Create an application user with readWrite on only `varna_control` and `varna_results`. Add the Render service's Connect → Outbound ranges to the Atlas IP access list.
2. In Render → Environment enter `MONGO_URI`, `CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` privately. Use the development Clerk instance matching Expo. Keep standby enabled until ready to test.
3. For controlled testing with fabricated records, set `VARNA_STANDBY=0`, leave `VARNA_SYNC_MODE=preview` and deploy. Check that health reports preview and that an unauthenticated GET to `/v1/preview/control?after=0` returns 401. No new APK is needed for this change.
4. With two clean test devices and fabricated inputs, verify consent, owner isolation, initial transfer of up to 10 eligible saves, a new save, single deletion, turning sync off and an offline wipe. Inspect `varna_results.preview_results`. Complete the privacy review below before using real results.

## What deletion and recovery cover

Turning sync off erases hosted results and keeps device copies. A confirmed single deletion still applies if the phone reconnects after another phone re-enabled sync. An account wipe clears that owner’s app-managed records when devices receive the wipe, including earlier offline saves. It leaves the Clerk account and independently exported files in place. Account state, deletion markers and operation receipts survive result erasure. No automatic expiry is configured for these identifiers.

The local snapshot drill checks restoration rules with synthetic records. It provides no recovery service for the hosted database. No application backup schedule runs on the deployed branch. Provider retention, physical purge timing and the proposed seven-day backup limit remain unverified. Keep deletion markers available while stale devices or retained copies could reintroduce a result.

## Alternative synthetic demo

The free demo uses synthetic results in a separate Varna Demo installation. Keep the existing Varna app installed. Use dedicated test accounts. The demo can delete its own local history, including any camera scans saved in it.

### Deploy a separate synthetic service

1. In Atlas keep your free cluster. Under Database Access create a dedicated password user with readWrite on varna_control and varna_results only. Leave admin credentials out of Render. Under Connect → Drivers → Node.js copy the SRV URI and substitute the new username and URL-encoded password privately.
2. For a separate demo deployment, use a branch containing `render.yaml`, `server/` and `src/` at the repository root. Keep the existing `varna-render` service configured for Preview.
3. In Render use New → Blueprint and connect that repository. Confirm the Free plan. The [blueprint](../render.yaml) runs npm ci --prefix server and npm --prefix server start from the root. Leave VARNA_SYNC_MODE set to demo. Enter MONGO_URI and the CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY from the same Clerk development instance as the app. Never paste the URI or secret key into Expo, source code or chat.
4. In the Render service open Connect → Outbound. Copy each outbound range to Atlas Network Access → IP Access List. Avoid 0.0.0.0/0. Allow time for activation and manually redeploy if startup failed. Open the service URL with /health appended. Expect ok true and mode synthetic. The /v1/sync/control?after=0 route should return 401 without credentials. A free service may take a minute to wake up.
5. For a separate demo build, use a separate Expo environment and profile. In that profile's `env` block in `eas.json`, set `VARNA_PREVIEW=1`, `VARNA_API_URL` to the demo Render HTTPS origin without a trailing slash, and `VARNA_SYNC_MODE=demo`. The profile values take precedence over hosted variables during configuration. Set `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` in the matching Expo environment. Check free Android build quota before launching.

The regular Preview command below builds the current app. For a separate demo, substitute the dedicated demo profile.

```sh
EXPO_NO_DOTENV=1 npx eas-cli@latest build --platform android --profile preview
```

Use the existing Expo project. If prompted for the new demo package, use EAS-managed signing. Download the APK from the finished build page and install the same file on both phones. No Metro server is needed.

### Verify the synthetic demo before presenting

- Sign in to a fresh test account on both phones. On A open Profile → Privacy & Security. Save 12 synthetic scans. Cancel the consent dialog once and verify B stays empty. Enable sync on A and tap Sync now on B. Expect 10 entries without photos. Save another synthetic scan and expect 11.
- Inspect varna_results.demo_results. Confirm the records contain only account and sequencing metadata plus the allowed result fields. Check a second account cannot see them.
- Delete a synced scan on B. Reconnect A and check the scan, attached photo, note and reminder disappear. Turn sync off on A. Wait for both devices to report off and check the account's cloud results disappear while local records remain.
- Enable again and let B sync. Take B offline, choose Delete All My Data on A, save another synthetic scan offline on B, then reconnect B. Check both histories are empty and sync stays off. Account and deletion identifiers remain in varna_control. Exported copies outside the app and the Clerk login remain.

## Privacy review for real results

**Privacy sign-off pending.** The demo only accepts synthetic records. Production has no sync. The separate preview mode uses the regular app package, /v1/preview routes and preview_ collections. The current APK and server already use matching preview settings. Limit testing to fabricated data while this review is open. Never use real participant data for the demo.

- Verify the optional prompt explains the purpose, account-wide access, Clerk account ID, Render processing and Atlas storage. The server records the consent version and time. Before consent the signed-in app checks account state and deletion notices. No scan results should be uploaded until consent.
- Initial upload covers up to ten eligible signed-in saves from the enabling phone. Legacy records with unknown guest origin, guest transfers and older saves on other devices stay local. New signed-in saves sync after that device learns consent is active. Only scan ID, date, model version, risk, predicted class and probabilities may sync. Photos, paths, body sites, notes and reminders stay local.
- Verify the two-device checklist with fabricated inputs, including native file and notification cleanup. Check who can access Atlas, the server and logs. Record the hosting regions, project contact, deletion process, provider retention and how long control identifiers remain. The current code has no automatic expiry for control identifiers. Review this before collecting real data.
- No hosted backup job is configured. Verify provider retention and the project's seven-day backup ceiling if backups exist. Verify deleted results cannot be restored. Document the project owner's decision before using real results. This technical checklist does not certify legal compliance.

[Render free service limits](https://render.com/docs/free) · [Outbound addresses](https://render.com/docs/outbound-ip-addresses) · [Expo build variables](https://docs.expo.dev/eas/environment-variables/usage/) · [Android APK builds](https://docs.expo.dev/build-reference/apk/)
