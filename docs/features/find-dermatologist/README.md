# Find a Dermatologist — Feature and Implementation Roadmap

**Updated:** November 14, 2026.

**Status:** Planning only. Supabase is the planned backend target. The integrated finder, Edge Function, remote switch, and shared quota are not implemented or provisioned. This document records the discussed scope and eight-phase roadmap; open access decisions remain labeled separately. Follow the [Supabase setup guide](supabase-setup.md) for dashboard responsibilities and implementation steps.

## Current implementation

The [existing screen](../../../app/find-dermatologist.tsx) opens an external maps search and medical directory links, and provides appointment preparation guidance. It does not request device location, fetch Places listings, display an embedded map, or book appointments. On Android it first attempts a native `geo:` link; its web fallback uses Google Maps. The current iOS native link opens Apple Maps.

The app has no application backend today. Its health assessment, scan records, and lesion photos remain on the device. See [current status](../../current-status.md) and [architecture](../../architecture/README.md).

The [Find a Dermatologist design PDF](<../../../assets/SC/Find a Dermatologist.pdf>) supplies the visual reference. Its doctor portraits, ratings, availability labels, and booking buttons are design examples, not a claim that those capabilities exist.

## Agreed feature scope

- Search only after an explicit Search or Use Current Location action; typing and opening the screen must not perform a Places search.
- One search makes one Google Places request returning up to ten listings. Ten results are a maximum, not a guarantee.
- Request basic listing information: name, address, coordinates, Maps link, and the identifiers/attribution needed to display results correctly.
- Use the same response for clinic cards and map markers. Browsing cards or moving the map does not perform additional searches.
- Keep the current response in screen memory while the user browses.
- Open the selected listing in Google Maps for further information and directions, without a Place Details request from Varna.
- Leave ratings, photos, phone numbers, opening hours, and booking outside this first version.
- Provide an administrator-controlled backend ON/OFF switch, with integrated search OFF by default. Keep the existing external Maps handoff available when integrated search is disabled or unavailable.
- Enforce a shared maximum of **630 Google-bound search attempts per calendar month across all users**, including live development/demo requests. This is not a per-user allowance or a daily limit.
- Send no lesion images, symptoms, scan results, notes, or other health records through this feature.

## Backend direction and open decisions

| Decision | Proposed approach | Status |
|---|---|---|
| Backend host | Supabase Edge Function plus PostgreSQL operational tables | Planned target; not provisioned or implemented |
| Search access | Existing Clerk sign-in for integrated search; guests retain external Maps search | Recommended; not approved |
| First native target | Android first; preserve a usable web fallback | Proposed implementation order |
| Monthly reset timezone | Calendar month in `Asia/Kolkata`, determined by the server clock | Proposed; document the final choice before coding |
| Initial search geography | Validate queries in the intended demonstration cities; confirm region handling | Not finalized |

Resolve these open choices during Phase 1 before implementing their dependent work.

## Why a small backend is proposed

The required flow is:

**Varna app → Supabase Edge Function → Google Places → function → clinic cards and markers.**

The backend checks whether searches are enabled, verifies access, reserves one of the shared 630 search slots, and calls Google using a private server credential. A phone-local counter cannot enforce one allowance across different users, devices, and installations. The shared allowance needs a trusted server-side authority.

The roadmap now targets Supabase. One Edge Function handles requests, while PostgreSQL holds the protected switch and shared monthly usage. The earlier Cloudflare option is superseded for this plan.

### Supabase terms in plain language

- **Edge Function:** a small server function that receives a search, applies checks, calls Google, and returns the required fields.
- **PostgreSQL tables:** the shared settings and counter keeper. For example, they remember that 412 of this month's 630 search slots have been used. Persistent storage survives function restarts.
- **Database function:** one protected operation that checks the switch and reserves a search slot atomically, preventing two requests from both taking the last available slot.
- **Migration:** a versioned SQL file recording the tables, permissions, and database function so another developer can reproduce the setup.

The Supabase Free plan provides database and function allowances, subject to its own limits. Free projects pause after one week of inactivity, so confirm project availability before a presentation. Google API billing is separate. See [Supabase pricing](https://supabase.com/pricing).

Server-side application state is limited to quota bookkeeping and operational configuration. The phone's existing SQLite and photo storage continue to hold health data locally; this feature does not introduce health tables or photo buckets in Supabase.

### Clerk's role

Clerk already handles Varna account authentication. Under the proposed signed-in access rule, the app sends its existing session token and the Edge Function verifies it before allowing a search. A locally supplied owner ID or a Supabase publishable key is not proof of user authentication. Configure and test function authentication for Clerk tokens; do not assume the default gateway configuration is sufficient. See [Supabase's Clerk integration](https://supabase.com/docs/guides/auth/third-party/clerk).

Authentication helps control access; it does not replace the shared cap or burst limits. Requiring sign-in for integrated listings is a proposal, not a Google requirement to use Clerk specifically. Google recommends authenticated access to a proxy. If integrated listings must support guests, agree on an appropriate guest-access mechanism before coding. See [Google's security guidance](https://developers.google.com/maps/api-security-best-practices).

## Proposed architecture

| Location | Responsibility |
|---|---|
| `app/find-dermatologist.tsx` | Existing route; navigation and screen coordination |
| `components/dermatologist/` | Search controls, clinic cards, map, and state presentation |
| `src/dermatologist/` | API client, types, search coordination, location adapter, and Maps-link helpers |
| `supabase/functions/dermatologist-finder/` | Edge Function: request handling, access checks, quota reservation, and Places integration |
| `supabase/migrations/` | PostgreSQL settings/usage tables, permissions, and the atomic reservation operation |
| `supabase/tests/` | Function and database verification, separate from the mobile test runtime |
| This README | Scope, proposals, phased roadmap, and acceptance criteria |
| [Supabase setup guide](supabase-setup.md) | Dashboard setup, deployment workflow, secret handling, switch, and usage inspection |

Keep the Supabase/Deno runtime and dependencies separate from the mobile runtime. During implementation, exclude `supabase/` from mobile TypeScript/ESLint checks and EAS upload, and provide separate backend checks. Keep private local environment files and generated Supabase state out of Git. This does not require a monorepo build framework.

### Proposed folder structure

Only `app/find-dermatologist.tsx` and the documentation below exist today; the feature folders shown here are planned.

```text
app/
  find-dermatologist.tsx
components/dermatologist/
  SearchControls.tsx
  ClinicCard.tsx
  ClinicMap.native.tsx
  ClinicMap.web.tsx
src/dermatologist/
  types.ts
  api.ts
  useDermatologistFinder.ts
  locationDriver.ts
  mapsLinks.ts
supabase/
  config.toml
  migrations/
    <timestamp>_finder.sql
  functions/dermatologist-finder/
    index.ts
    auth.ts
    places.ts
    deno.json
  tests/
__tests__/
  dermatologist.test.js
docs/features/find-dermatologist/
  README.md
  supabase-setup.md
```

### Planned operational tables

| Table | Contents | Who can change it |
|---|---|---|
| `finder_settings` | One shared row containing `enabled`, initially `false` | Administrator through the Supabase dashboard |
| `finder_monthly_usage` | One row per calendar month, with `month` and `requests_used` | Protected backend reservation operation |

The backend and database enforce the fixed 630-attempt allowance. The app calls the Edge Function and has no direct write access to these tables or execute access to the reservation operation. Use restricted grants and Row Level Security; a privileged database credential stays inside the backend. Do not expose the reservation operation to ordinary authenticated users, who could otherwise consume quota directly.

Use NativeWind for static styling. Retain React Native styles for dynamic values, animations, and native component APIs, following the [styling guide](../../styling.md). Keep native functionality behind testable adapters where useful.

## Phase 1 — Finalize boundaries and contracts

**Goal:** Finalize the Supabase implementation contract and resolve the remaining product choices.

### Tasks

1. Record Supabase as the planned backend and review the access rule, first platform, reset timezone, and demonstration geography.
2. Confirm the basic user flow: open finder, select location input, explicitly search, browse listings, open Google Maps.
3. Adapt the PDF to real data. Use neutral wording such as "Nearby dermatologists and clinics" and a "View in Google Maps" action. Do not imply verified credentials, medical rankings, availability, or booking.
4. Define request inputs, response types, and error codes for disabled service, invalid input, unauthorized access, burst limits, exhausted monthly budget, and provider failure.
5. Confirm the folder boundaries above and preserve existing entry points from Profile and scan results.
6. Record that all Google-bound live requests use one shared allowance, including testing. Keep automated tests independent of Google.

**Complete when:** The open decisions and API contract have been reviewed and recorded.

## Phase 2 — Configure services and credentials

**Goal:** Prepare the selected infrastructure while integrated searches remain disabled.

### Tasks

1. Select or create the Google Cloud project and configure billing.
2. Enable Places API (New) and Maps SDK for Android.
3. Create separate credentials: a private server credential restricted to Places, and an Android SDK key restricted to the app package and appropriate signing certificate fingerprints.
4. Confirm the package name from the active app configuration; currently it is `com.vedantkulkarni.projectvarna`.
5. Create the Supabase Free-plan project and configure Edge Function secrets following the [setup guide](supabase-setup.md). Keep integrated search disabled.
6. Plan build-time injection of the Android key. Keep the Places server credential out of the mobile bundle, public environment variables, logs, source control, and documentation.
7. Configure usage monitoring and billing alerts. Alerts supplement the backend cap; they do not enforce it.
8. Use a standard native Google map without a Map ID for this first version. Native maps using a Map ID trigger the Dynamic Maps SKU; see [Google map billing triggers](https://developers.google.com/maps/billing-and-pricing/sku-details/maps).

**Complete when:** Service configuration and credential restrictions are verified, with no live search enabled. No services have been provisioned as part of this documentation task.

## Phase 3 — Implement the switch and shared quota

**Goal:** Establish cost controls before adding live Google calls.

### Proposed endpoints

Use one `dermatologist-finder` Edge Function, with these paths relative to `/functions/v1/dermatologist-finder`:

| Endpoint | Behavior |
|---|---|
| `GET /status` | Reports availability and a user-safe reason when unavailable; never calls Places |
| `POST /search` | Checks access/input, applies limits, and dispatches at most one Places request |

### Tasks

1. Add the versioned SQL migration for `finder_settings`, `finder_monthly_usage`, restricted permissions, and the reservation operation. Seed the shared switch OFF; missing configuration disables searches.
2. Check the switch on every search, even if the app previously received an enabled status.
3. Verify authentication according to the approved access rule; reject invalid input and apply short burst limits before reserving quota.
4. Implement the shared monthly counter in PostgreSQL using the agreed timezone and trusted server time. A new month gets a new usage row; routine operation must not depend on manually resetting the previous row.
5. Check the switch and reserve a slot in one protected database transaction before each Google-bound attempt. Separate reads and writes from the Edge Function are not sufficient. Requests 1 through 630 may proceed; request 631 must stop before Google is contacted.
6. Keep reservations when an upstream error, timeout, or interruption makes dispatch status uncertain. This is a conservative ceiling on attempts, not a promise of 630 successful result sets.
7. Disable automatic upstream retries. An explicit retry needs another slot.
8. Preserve counts through OFF/ON changes, cold starts, process restarts, and redeployments. Reuse the same quota identity across all live environments sharing this allowance.
9. Reject searches when quota state is unavailable. Do not fall back to an uncounted provider call.
10. Let an administrator change `finder_settings.enabled` in Supabase Table Editor without rebuilding the mobile app. Editing the switch does not change usage. Previously dispatched requests may finish after a switch change.

**Complete when:** Mock-based tests establish the boundary, persistence, month rollover, disabled state, and concurrent-request behavior before live integration is enabled.

## Phase 4 — Integrate one Places search

**Goal:** Return basic clinic listings using one protected provider request.

### Tasks

1. Use Text Search (New) with server-controlled `pageSize: 10`.
2. For manual entry, construct a specialty search containing the supplied city/postcode. For current location, guide the specialty search using coordinates. Do not rely on the backend server's IP location.
3. Fix the field mask on the backend to `places.id`, `places.displayName`, `places.formattedAddress`, `places.location`, `places.googleMapsUri`, and `places.attributions`.
4. Confirm the resulting Text Search Pro SKU and field mask against the current [Text Search documentation](https://developers.google.com/maps/documentation/places/web-service/text-search).
5. Validate and normalize results; safely handle missing names, coordinates, addresses, or Maps links. Return only what the app needs.
6. Prevent clients from selecting arbitrary Google endpoints, fields, page sizes, or pagination tokens.
7. Perform no automatic pagination, separate request for each specialty, autocomplete, geocoding lookup, or card-detail request in this first version.
8. Return actionable app error codes without exposing upstream credentials or sensitive error content.
9. Validate relevance with a small number of counted searches in the intended demonstration locations. A location bias is not a guarantee that every result is within a fixed radius.

**Complete when:** One accepted live search returns up to ten usable listings and consumes one reserved attempt. Selecting a result requires no Places detail call.

## Phase 5 — Add native location and map support

**Goal:** Verify native compatibility before assembling the full screen.

### Tasks

1. Consult the exact Expo SDK 54 documentation and select compatible `expo-location` and `react-native-maps` versions; do not select versions from newer SDK guidance.
2. Configure Google Maps for Android and foreground-only location access.
3. Request permission only after Use Current Location is tapped, then obtain one location reading for that action.
4. Handle denied permission, approximate location, disabled location services, and timeouts. Keep manual entry usable in each case.
5. Render a Google map with markers using the existing search response. Do not search when the map pans, zooms, or recenters.
6. Preserve provider attribution and provide a platform-safe web fallback for the native map.
7. Build a new custom development client and test on physical Android hardware. Adding native packages/configuration requires a rebuild; changing the backend switch does not.

**Complete when:** The rebuilt app displays the map, handles location states, and can still search manually without location permission.

## Phase 6 — Build the finder interface

**Goal:** Implement the reference layout using real data and complete state handling.

### Tasks

1. Compose a header, city/postcode input, Search action, Use Current Location action, embedded map, and clinic cards. Preserve useful appointment guidance below the main results.
2. Show clinic names and addresses with a View in Google Maps action. Leave unavailable reference-design fields out of the UI.
3. Synchronize marker selection and card highlighting using the same in-memory result set.
4. Open the selected listing's Google Maps URL, with an appropriate browser fallback. Avoid adding a Place Details call for navigation.
5. Prevent duplicate submissions while searching and ignore responses superseded by a newer search or navigation away.
6. Keep editing separate from submitting. Do not relabel old results as matches for text the user has not submitted.
7. Handle every state in the following table and reserve appropriate safe-area/keyboard/scroll clearance.
8. Clear transient search state when appropriate; do not persist a clinic directory or search/location history in the health database.

| State | Expected presentation |
|---|---|
| Initial | Location choices and concise search instructions |
| Searching | Progress feedback and duplicate submission prevention |
| Results | Matching clinic cards and markers |
| Empty | Clear explanation and option to change location |
| Location unavailable | Manual entry remains available |
| Feature OFF | Existing external Maps handoff |
| Monthly allowance exhausted | Temporary-unavailability explanation and external Maps action |
| Network/provider failure | Clear message and explicit retry action |
| Map rendering failure | Usable listings and external Maps links where available |

Display Google/third-party attribution as required and review the [Places policies](https://developers.google.com/maps/documentation/places/web-service/policies), including map provider, storage, privacy-policy, and terms requirements. Reusing an active screen's result set must not become background prefetching or a persistent directory.

**Complete when:** The screen matches the agreed design adaptation, all states are usable, and result browsing makes no further Places requests.

## Phase 7 — Verify behavior, privacy, and regressions

**Goal:** Establish automated evidence and physical-device acceptance.

### Automated verification

- OFF, unauthorized, and invalid requests produce no Google search call; rejected input/access requests consume no search slots.
- At 629 used slots, two concurrent searches permit only one upstream dispatch. At 630, further requests are blocked.
- Usage survives restart, redeployment, and OFF/ON changes. Month and year rollover use trusted server time and the agreed timezone.
- Quota-storage failure blocks provider calls. Provider errors, timeouts, and client cancellation do not trigger hidden retries or unsafe refunds.
- The field mask and page size remain fixed. One response supplies all cards and markers; opening Maps makes no Place Details request.
- Stale responses cannot replace newer results; editing, rendering, and map movement do not submit searches.
- Native adapters remain testable without importing native modules into headless test paths.

Run the existing mobile `npm run typecheck`, `npm run lint`, and `npm test` checks, plus separate Supabase function and database checks once defined. Verify that the mobile publishable key and ordinary user tokens cannot modify either operational table or invoke the reservation operation directly. Test counter boundaries with simulated state and clocks, not hundreds of real Google requests.

### Physical-device verification

- Test map keys with the relevant development and release signatures.
- Exercise manual/current-location search, permission denial, disabled location services, approximate location, and slow/error responses.
- Check small displays, larger system fonts, keyboard behavior, scrolling, card/marker selection, and back navigation.
- Exercise Google Maps installed/unavailable cases and browser fallback.
- Verify existing entry points from Profile and scan results and ensure finder failures do not disrupt local scanning or history.

### Privacy verification

Inspect outgoing payloads and logging behavior. Permit only approved search/location inputs and required authentication. Do not send or log lesion images, symptoms, scan results, notes, or health records. Do not log authentication tokens. Avoid retaining precise user location or search history in operational logs.

**Complete when:** Relevant automated checks pass and the agreed target-device scenarios are recorded with evidence and remaining limitations.

## Phase 8 — Document operations and prepare the demonstration

**Goal:** Make the feature understandable and controllable across future sessions.

### Tasks

1. Update this README with approved decisions and phase evidence, keeping plans distinct from implemented behavior.
2. Maintain the [Supabase setup guide](supabase-setup.md) with verified deployment, protected configuration, usage inspection, enable/disable actions, reset rules, credential restrictions, and recovery steps. Include no secret values.
3. Update [architecture](../../architecture/README.md), [current status](../../current-status.md), [roadmap](../../roadmap.md), and the [documentation index](../../README.md) when implementation changes justify it.
4. Provide the required user-facing location/data disclosure and accessible privacy/terms links before rollout.
5. Record native rebuild requirements and the platform/device combinations actually verified.

### Demonstration procedure

1. Confirm that the Supabase project is active and inspect the remaining allowance in `finder_monthly_usage`.
2. In Supabase Table Editor, set the shared `finder_settings.enabled` value to `true`.
3. Run a small, counted smoke test.
4. Demonstrate location search, result browsing, and selected-clinic handoff.
5. Set `finder_settings.enabled` back to `false` afterward; leave the usage row intact.
6. Confirm that new integrated searches stop and the existing external Maps handoff remains available.

**Complete when:** The verified feature has current documentation and a repeatable enable/demo/disable procedure.

## Cost and privacy boundaries

The 630 cap limits this integration's dispatched Places search attempts, with conservative reservations retained when the outcome is uncertain. It is not a cap on all Google Cloud billing, native map usage, or hosting requests. Status requests do not consume Places slots but still use the backend host. Opening an external Maps link does not dispatch a Places API search through Varna.

Keep the chosen Google fields, Supabase plan, and native map configuration within their intended pricing categories. Recheck provider pricing before provisioning or implementation; this document does not promise that unrelated usage is free. See [Google pricing](https://developers.google.com/maps/billing-and-pricing/pricing) and [Supabase pricing](https://supabase.com/pricing).

This scoped finder backend does not implement MongoDB health-data synchronization, photo backup, Doctor Mode, or PDF reports. Preserve the existing mobile ML contract and threshold `0.575`; model/gatekeeper/inference work remains deferred.

## Project references

- [Supabase setup guide](supabase-setup.md)
- [Documentation index](../../README.md)
- [Development guide](../../contributing.md)
- [Current status](../../current-status.md)
- [Application architecture](../../architecture/README.md)
- [App roadmap](../../roadmap.md)
- [Styling rules](../../styling.md)
- [Expo SDK 54 maps source documentation](https://github.com/expo/expo/blob/sdk-54/docs/pages/versions/v54.0.0/sdk/map-view.mdx)
- [Expo SDK 54 location source documentation](https://github.com/expo/expo/blob/sdk-54/docs/pages/versions/v54.0.0/sdk/location.mdx)
