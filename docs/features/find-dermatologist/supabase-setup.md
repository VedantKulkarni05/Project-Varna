# Dermatologist Finder — Supabase Setup Guide

**Updated:** November 14, 2026.

**Status:** Planned setup. The Supabase project, function, tables, and mobile integration have not been provisioned or implemented as part of this documentation work. The [feature README](README.md) owns the agreed scope, proposed folder structure, eight implementation phases, and acceptance criteria.

## Responsibilities

| Area | Account/dashboard work | Implementation work |
|---|---|---|
| Supabase | Create the Free-plan project and manage project access | Keep configuration, migrations, function code, and tests under `supabase/` |
| Google Cloud | Configure billing, enable Places and Maps, restrict credentials | Use only approved fields and one Places request per explicit search |
| Secrets | Enter real values into provider secret/configuration tools | Read secrets only in the backend; inject the restricted native map key during app builds |
| Database | Apply the reviewed migration or use the deployment workflow; inspect settings and usage | Create protected tables and an atomic reservation operation |
| Authentication | Configure the chosen Clerk integration when the access rule is settled | Verify caller identity before reserving quota or calling Google |
| Demonstration | Check project availability, enable the switch, inspect usage, disable afterward | Handle all availability/error states and retain the external Maps fallback |

The app continues to use local SQLite and app-private files for health data. Supabase stores only operational settings and usage for this feature; no lesion-photo bucket, health-data migration, or additional login system is required by this plan.

## Step 1 — Create the Supabase project

In the [Supabase dashboard](https://supabase.com/dashboard), create a Free-plan project such as `varna-clinic-finder`, select a suitable available region, and keep the database password in secure credential storage. Confirm that the project is ready before applying migrations or deploying a function.

Free projects pause after one week of inactivity. Check the project's state and restore it if needed before a presentation; the finder must offer the existing Maps handoff if the backend is unavailable. Supabase and Google have separate usage allowances and billing rules. See [Supabase pricing](https://supabase.com/pricing).

## Step 2 — Prepare Google Maps Platform

1. Select or create the Google Cloud project and configure billing.
2. Enable **Places API (New)** and **Maps SDK for Android**.
3. Create a server credential restricted to Places API for the Edge Function.
4. Create a separate Android SDK key restricted to Maps SDK for Android, the app package, and the relevant signing certificate fingerprints. Confirm the active package before setup; currently it is `com.vedantkulkarni.projectvarna`.
5. Configure usage monitoring and billing alerts. The backend's 630-attempt cap is the search enforcement mechanism; alerts alone do not stop requests.

The native map key is a restricted client credential bundled with the app. The Places server credential remains private to the backend. Do not apply an Android application restriction to the server credential or expose a privileged Supabase credential in the app. See [Google's security guidance](https://developers.google.com/maps/api-security-best-practices).

## Step 3 — Prepare the repository configuration

During implementation, initialize the Supabase project configuration at `supabase/config.toml` and add the function, migration, and tests using the [folder structure](README.md#proposed-folder-structure). Link local tooling to the intended remote project before applying migrations or deploying.

Keep the Deno/Edge Function runtime separate from the Expo app. Exclude `supabase/` from mobile TypeScript/ESLint checks and add it to `.easignore` so EAS does not upload the backend source. Run backend checks separately. Ignore private local environment files and generated Supabase state in Git. Keep source configuration and SQL migrations versioned.

Use the CLI deployment workflow for reproducible source-controlled updates. Supabase's [dashboard editor](https://supabase.com/docs/guides/functions/quickstart-dashboard) can create and test functions, but edits made only there are not a replacement for the repository's source history. See the [CLI quickstart](https://supabase.com/docs/guides/functions/quickstart).

## Step 4 — Apply the operational database migration

Prepare and review one migration under `supabase/migrations/` containing:

| Item | Purpose |
|---|---|
| `finder_settings` | One shared row with `enabled = false` initially |
| `finder_monthly_usage` | One row per calendar month with `month` and `requests_used` |
| Protected reservation operation | Check the switch and increment usage atomically, with a hard ceiling of 630 |
| Permissions and Row Level Security | Prevent app clients from changing settings/usage or directly invoking the reservation operation |

Apply the versioned migration through the project's SQL Editor or CLI workflow. Confirm the target project and keep the repository migration as the source of truth; avoid unrelated manual schema changes.

Only the backend's privileged database context may reserve quota. Revoke direct access and database-function execution from ordinary `anon`, `authenticated`, and public roles as applicable. Enabling Row Level Security alone does not restrict who may execute a database function; both grants and function privileges matter. See [database-function security](https://supabase.com/docs/guides/database/functions) and [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security).

The reservation operation must use trusted server time and the agreed calendar-month timezone. `Asia/Kolkata` remains the proposed timezone until finalized. A new month creates a new usage row; switching OFF and ON must leave existing usage untouched. Separate read-then-write requests from application code are insufficient for concurrent quota enforcement.

## Step 5 — Add backend secrets

Open **Edge Functions → Secrets** and add the private Places credential, using a name such as `GOOGLE_PLACES_API_KEY`. Configure the Clerk issuer/verification inputs required by the approved access design. Use Supabase's supported backend credential environment for privileged database work; keep those credentials inside the function.

The mobile app may hold its function URL and any required publishable client configuration. It must never receive the Places server key, privileged Supabase secret/service-role key, database password, or Clerk secret key. Do not put real values in source, public Expo environment variables, examples, screenshots, or logs. See [Edge Function secrets](https://supabase.com/docs/guides/functions/secrets).

## Step 6 — Configure access and implement the function

The proposed access rule remains **existing Clerk sign-in for integrated searches, with external Maps search for guests**. Resolve that product choice before implementing dependent access behavior. If integrated guest listings are required, define a protected guest-access mechanism rather than simply making the search endpoint public.

For signed-in access, send the existing Clerk session token and verify it server-side. Supabase supports a [Clerk third-party integration](https://supabase.com/docs/guides/auth/third-party/clerk); configure function authentication for the chosen approach and test it explicitly. A publishable key identifies client configuration and is not proof of a signed-in user. Do not disable gateway checks to resolve a 401 unless the function implements equivalent verification itself. See [function authorization](https://supabase.com/docs/guides/functions/auth-headers).

Implement one function named `dermatologist-finder` with:

| Path relative to `/functions/v1/dermatologist-finder` | Behavior |
|---|---|
| `GET /status` | Return availability and a user-safe reason; no Places request |
| `POST /search` | Verify access/input, limit bursts, reserve quota, then dispatch at most one Places request |

Use this order for each search:

1. Verify caller access and validate search/location input.
2. Apply the short burst limit.
3. Check the switch and reserve one of the monthly 630 attempts in the protected database operation.
4. If allowed, make one Text Search (New) request with `pageSize: 10` and the fixed field mask in the [roadmap](README.md#phase-4--integrate-one-places-search).
5. Return only normalized listing fields and necessary attribution.

If settings or quota storage cannot be read, reject the search. Preserve reservations after upstream failure or uncertain dispatch; do not refund automatically or retry without another reservation. Never accept arbitrary Google endpoints, field masks, or page sizes from clients.

Test the disabled and quota-boundary behavior against mocks before enabling live Google requests. Deploy the reviewed function from the repository to the linked Supabase project while the shared switch is still OFF. Dashboard logs and function testing can help verify the deployed behavior without exposing secrets.

## Step 7 — Connect and verify the mobile app

Connect `src/dermatologist/api.ts` to the function and implement the screen's search state, map/cards, explicit location action, and selected-clinic Google Maps handoff. Keep the same result set in screen memory; map movement and card browsing must not submit searches or fetch details.

Adding `expo-location`, `react-native-maps`, and their native configuration requires an SDK 54-compatible custom development build. Backend code/configuration and the dashboard switch are deployed separately from the mobile binary.

Verify the [Phase 7 scenarios](README.md#phase-7--verify-behavior-privacy-and-regressions), including:

- Disabled, invalid, and unauthorized searches make no provider call.
- Two simultaneous requests with 629 slots already used allow only one further provider call; request 631 is blocked.
- Ordinary app credentials cannot edit the tables or invoke quota reservation directly.
- Usage survives redeployment and switch changes; month rollover uses server time.
- Location denial, offline/provider failure, and project unavailability leave a usable Maps fallback.
- Only approved search/location information and required authentication leave the device. No health data or authentication tokens appear in logs.

Use isolated fixtures or a local test database for quota simulations. Do not reset the shared live counter to test boundaries or send hundreds of live Google requests. All live tests consume the same shared allowance.

## Step 8 — Operate the demonstration from the dashboard

Once implementation and verification are complete:

1. Confirm that the Supabase project is active.
2. Open **Table Editor → `finder_monthly_usage`** and inspect the current month's usage.
3. Open **Table Editor → `finder_settings`** and set the shared `enabled` value to `true`.
4. Perform a small counted smoke test, then demonstrate the feature.
5. Set `enabled` back to `false` afterward, leaving the usage row intact.
6. Verify that new integrated searches stop and the existing external Maps handoff remains available.

The switch is managed through your protected dashboard account, not a public setting in the app. Every search checks it on the backend; no app rebuild is needed to toggle it. Requests already dispatched may finish. The switch does not reset the monthly allowance.

The 630-attempt ceiling covers this integration's Places searches. Status calls still use Supabase resources, native map loads have their own SKU, and unrelated provider usage has separate limits. Check current provider terms/pricing before deployment rather than treating the allowance as a cap on the whole billing account.
