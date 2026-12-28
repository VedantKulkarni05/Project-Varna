# Stage II closeout review

**December 24, 2026 · Android Preview build 5**

The owner reports that all seven sync flows work. Stage II is complete for the academic demonstration. Production security and compliance are deferred. Keep release approval separate until the privacy, security and handoff decisions below are recorded. This review covers the mobile workspace, Express implementation, deployment configuration, tests, dependency trees and repository automation. It does not certify clinical performance, reproduce model training, inspect private account settings or exercise live health records.

## Evidence

| Check | Evidence |
|---|---|
| Authenticated upload | Owner saw a result under the expected Atlas collection. The example matched the allowed result fields. |
| Cross-device download and offline synchronization | Owner reported both working. Local tests also exercised two SQLite clients, lost replies and recovery. |
| Single deletion, disable with cloud erasure, Delete All My Data | Owner reported all three working. Automated checks cover stale uploads, offline wipes, restore filtering and re-enabling. Physical backup expiry and OS-level cleanup were not independently observed. |
| Account isolation | Owner reported success. Tests cover separate owners, mismatched sessions and guest eligibility. |
| Automated checks | 187 mobile tests and 5 server tests passed. The latter used local MongoDB and synthetic sessions. Both TypeScript checks, mobile unused-symbol checks, Expo lint and Android Hermes export passed. |
| Deployment | The [regular Preview](preview-sync.md) uses Clerk, Render Singapore and Atlas. The separate local staging and demo configurations use synthetic results. Production has sync disabled. |

### Confirmed behavior and cleanup

The owner confirmed that an offline delete must prevail even if another device disables and re-enables sync and uploads the same scan ID again. Both local API modes passed this scenario with a lost deletion response, a duplicate request and a subsequent snapshot restore. The unrelated result remained on both clients. A second test reopened SQLite, checked owner-specific consent and confirmed that moving a guest scan did not queue it for upload.

The Preview Hermes bytecode matched the pre-cleanup local export byte for byte. SHA-256 was `2933523a458485ed949aa0b8bb9c22ae9a23c49b11e64a9d6e7b5ca2118d78e0`. This compares local exports only. No replacement APK or Render deployment is required.

## Open findings for handoff and any future public release

1. **High · Repository automation, deferred at owner request.** [Discord workflow](../.github/workflows/discord.yml) inserts event text, including PR titles and commit messages, into shell scripts with a webhook in the job environment. GitHub treats these fields as untrusted. Before accepting further contributions, pass event text as data, serialize JSON with a proper encoder, minimize job permissions and restrict secret-bearing jobs to trusted contexts. Review both triggers. No workflow was executed or changed in this audit. [GitHub guidance](https://docs.github.com/en/actions/concepts/security/script-injections)
2. **High · Privacy and retention.** [The server](../server/src/store.ts) erases result rows but retains account control state, operation receipts and deletion IDs. The app checks signed-in account state even when sync is off. Decide how long identifiers should persist and how to handle account closure without allowing stale devices to restore data. Make the scope of “Delete All My Data” clear, including the separate Clerk account and user exports. Record the responsible contact, access list, hosting regions, log retention and consent decision before further real-data use. Verify the deployed Atlas role and network ranges privately. No credentials or individual scan records belong in this document.
3. **Medium · Backups.** [Snapshot code](../server/src/backup.ts) is a local drill. The hosted branch has no scheduled application snapshot job. Confirm actual provider retention and document what can be recovered. If backups exist, verify physical expiry against the planned seven-day maximum and restore filtering. A passing restore test alone cannot demonstrate timed expiry. Do not expire deletion markers independently of the restore and offline-device policy.
4. **Medium · Reproducibility.** The working tree includes uncommitted mobile changes and untracked sync modules, tests and configuration. The independent [Render branch](https://github.com/VedantKulkarni05/Project-Varna/tree/varna-render) at `793a2a1` contains the backend subset. Preserve a reviewed source revision for the APK, excluding local artifacts and secrets. Compare the deployed contract and server files before subsequent releases. The repository workflow currently sends notifications and does not run these test suites.
5. **Medium · Dependency triage.** The mobile lockfile returned 37 npm audit entries (14 high, 23 moderate), or 29 with development dependencies omitted (13 high, 16 moderate). The full server audit returned zero. None of those 13 high package names appeared in the fresh Android Preview JavaScript source map. Paths include Expo tooling, Clerk dependencies and SVG processing. The map does not cover native binaries, build-time exposure or prove the exact installed APK is unaffected. Review compatible upgrades separately and rerun native tests. Six moderate entries matched installed paths in the export map (`@expo/cli`, `expo`, `expo-router`, `react-native-svg`, `react-native-worklets` and Reanimated’s nested `semver`). Presence does not establish reachability of affected behavior. npm suggested major version changes for these paths, including downgrades. Keep SDK 54 pinned for this release. Evaluate compatible patches separately, then retest navigation, SVG rendering, animations, authentication and the signed Android build. No dependency changes were made.

## Cases to verify separately

- **Consent updates.** The server stores the consent version but its control response omits it. The client infers the current local version from a timestamp. Before changing the policy, verify that old consent cannot silently acquire a newer version.
- **Scale and recovery.** The [provider](../src/sync/SyncProvider.tsx) polls while active and reports network, authentication and validation errors with the same retry message. The [engine](../src/sync/engine.ts) sends queued results individually. Test a large backlog, an invalid queued item and a sleeping host. Confirm later work can recover and users can distinguish a pending deletion from completed erasure.
- **Mobile acceptance.** The [roadmap](roadmap.md) still lists visual accessibility, camera framing, exports, notification delivery and repeated inference checks. [Risk policy tests](../__tests__/ml/ml-policy.test.js) use a training threshold. The new manifest test verifies the inclusive `0.575` boundary using the pure risk policy. Existing comments in the risk assessment wrapper refer to older thresholds. The wrapper reads the manifest through getClinicalThreshold(). No inference code changed. These are distinct from the seven sync checks.

## Stale code inventory

| Candidate | Evidence and disposition |
|---|---|
| [Legacy settings repository](../src/storage/repositories/settingsRepository.ts) and ScanSettings | Test callers only. Absent from the fresh Android map. Preserve migration history and per-owner consent. |
| [deleteScan and deleteAllScans](../src/storage/repositories/scanRepository.ts) | Direct callers found only in tests. They bypass the active sync and retryable cleanup paths. Review test migration before retiring them. |
| Removed `components/reminders/index.ts` and [timer label](../src/features/reminders/components/TriggerPreviewCard.tsx) | The removed re-export file had no consumers in code or tests and was absent from the Android map. The card remains imported. The current modal passes a constant false for the timer label. The separate five-second presentation buttons remain intentional. |
| [Server manifest](../server/package.json) | Staging package name also serves Preview. The deployment subset omits the local test and snapshot files. Use the full workspace for those commands. |
| [Synthetic mode](../src/sync/syncMode.ts), previous SQLite migrations and type-only modules | Retain. Variant guards, upgrades and TypeScript references explain their absence from some runtime paths. |

## Repository handoff checks

A local EAS archive inspection found 125 files. It included the model, manifest, fonts, application source, vendor adapter and the staging config plugin. It excluded the server, Render blueprint, staging infrastructure, environment files, signing material, training workspace, tests and screen recording. Git ignore checks found no tracked files matching the updated exclusions. Commit the staging source and server alongside the mobile source during the final handoff. Keep the existing backend deployment branch separate.

## Review tools

The project pins [Addy Osmani’s code-review-and-quality](https://skills.sh/addyosmani/agent-skills/code-review-and-quality). The requested [Sentry security-review](https://skills.sh/getsentry/skills/security-review) skill was installed at user scope only. The installer reported Socket Critical and Snyk High warnings. The installed files were Markdown and a license. Review was limited to text guidance and independent project checks. No skill scripts were executed. These warnings concern the optional reviewer tooling and are separate from application dependency advisories.
