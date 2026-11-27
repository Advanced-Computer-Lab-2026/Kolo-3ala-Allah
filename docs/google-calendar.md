# Google Calendar — REQ-116

Normal Students and Advising Students can connect Google Calendar from **Registered schedule** (`/schedule`), then choose **Sync schedule**. Sync reads their own current schedule through the existing processed-export service, including release and blocking-validation checks. Drafts and review-ready schedules cannot be synchronized. The Sync button is disabled until the weekly schedule API reports a processed schedule without blocking issues. Disabled idle calendar actions use an unavailable cursor; the wait cursor is reserved for a pending operation. A connected student sees an explanation that ready for student review is not final. The backend independently rechecks this condition and returns a Google Calendar sync message, even if a stale browser enables the button. Schedule processing is unchanged.

## Demo account

Run `pnpm demo:init` in your demo environment, then sign in as **Omar Ahmed**
(`chronos.normal-student@student.guc.edu.eg`) with your configured
`SEED_USER_PASSWORD`. Open **Registered schedule** and connect your own Google
test account after configuring OAuth below. The fresh seed includes a processed
timetable with 14 sessions.

On an existing demo database, rerunning initialization can refresh stale
offering revisions for Omar's own seeded schedule if the same slots still
validate and the template is exclusive to Omar. If initialization reports that
it skipped the repair, use the Coordinator's standard-group assignment workflow
to assign Omar to a compatible published template. An existing Google
connection stays associated with Omar.

## Google Cloud setup

1. Create/select a Google Cloud project and enable **Google Calendar API**.
2. Configure the Google Auth Platform consent screen (branding, support contact, audience, data access). For an External application in Testing, add each manual tester as a test user. Google may require verification before wider publication. Testing-mode refresh-token lifetime is subject to Google's policy; reconnect when Google expires/revokes access.
3. Create an OAuth client of type **Web application**. Register the exact backend redirect URI: `http://localhost:4000/api/calendar/google/callback` locally, or `https://<api-host>/api/calendar/google/callback` for deployment. Configure each environment separately. A frontend URI is not the callback. Use HTTPS for deployed API and web origins.
4. Set the following in the API environment (see [example](../apps/api/.env.example)); restart the API. Keep these values out of source control and browser environment variables.

| Variable                      | Value                                                                            |
| ----------------------------- | -------------------------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID`            | Web OAuth client ID                                                              |
| `GOOGLE_CLIENT_SECRET`        | Web OAuth client secret                                                          |
| `GOOGLE_REDIRECT_URI`         | Exact authorized callback URI                                                    |
| `GOOGLE_TOKEN_ENCRYPTION_KEY` | Independent random 32-byte key, encoded as 64 hex characters                     |
| `WEB_ORIGIN`                  | Exact frontend origin; callback return destination and mutation-origin allowlist |
| `BETTER_AUTH_URL`             | Actual API origin, also used by existing Chronos authentication                  |

Generate the encryption key locally with `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Store it in the deployment secret manager and back it up separately from MongoDB. Changing it makes existing encrypted tokens unreadable; restore the original key or arrange explicit token removal/reconnection. Missing configuration disables connection controls. Do not use `BETTER_AUTH_SECRET` as this key.

The requested scopes are `openid` and `email` (Google requires `email` or `profile` alongside `openid`; Chronos uses the verified stable `sub` identity and does not persist the email claim) and `https://www.googleapis.com/auth/calendar.app.created` (create secondary calendars and manage events in app-created calendars). Chronos never requests a Google password, stores access/ID tokens, or exposes refresh tokens to the frontend. The official `googleapis` OAuth client exchanges codes on the server and refreshes short-lived access tokens as needed. Refresh tokens and temporary PKCE verifiers use AES-256-GCM with owner-bound authenticated encryption. OAuth state is random, hashed at rest, bound to the initiating account and authenticated Chronos session ID, valid for ten minutes and consumed atomically before exchange. A new attempt replaces the previous attempt. OAuth requires the original authenticated browser session; sign in again and restart Connect if that session expires.

## Synchronization and recovery

- First sync creates a dedicated **Chronos** calendar in `Africa/Cairo` and persists its ID. Subsequent syncs reuse it; reconnecting the same verified Google identity preserves that calendar. Connecting a different Google identity uses a new calendar.
- Each actual scheduled session becomes a weekly recurring event with course code/name, component, group, local start/end, room and instructor when available. First occurrences are on/after the stored teaching-start instant; recurrence stops at the teaching-end instant. No dates or schedule rows are supplied by the browser. Cairo wall times stay stable across DST.
- IDs derive from student, term and slot identity. Existing series are updated, new series inserted, and obsolete Chronos-managed series removed after successful upserts and a schedule-revision recheck. A paginated query selects only events tagged `managedBy=chronos`; unrelated user events are preserved. Sync updates the whole series, including past occurrences; manual edits to managed series may be overwritten. Sync is explicit, not automatic.
- Each student has an atomic database lease shared by connect, callback, sync and disconnect. Contending calls receive 409. A crashed operation's lease expires after ten minutes; it is renewed between provider operations. Provider calendar requests have bounded timeouts.
- On partial failures, some provider changes may already exist. Retry **Sync schedule**: stable event IDs and conflict recovery prevent duplicate series, and already removed events are tolerated. The last-success timestamp changes only after all steps finish. Revoked/expired authorization clears the stored token and asks the student to reconnect. A missing/inaccessible calendar clears its saved ID; the next sync creates a replacement.
- **Disconnect** revokes access at Google and removes the encrypted token and pending authorization state. Existing Google calendars/events remain; the UI says so. Temporary revocation errors retain the token for retry. Google API failures are sanitized and are not logged with OAuth payloads.
- Google calendar creation has no client-supplied idempotency key. If Google creates a calendar but its response or the subsequent database save is lost, a later retry can leave an empty orphan calendar. Remove that empty calendar manually in Google. This boundary does not duplicate event IDs in the persisted destination calendar. No cross-system transaction is claimed. A schedule can also change after the revision recheck; sync again after changes.

## API references

All endpoints require an active Chronos student session. Staff receive 403; unauthenticated/inactive users receive 401. POST requests require a trusted `Origin`. Errors return `{ message }`; callbacks redirect with a fixed success/error marker plus an allowlisted failure reason and no tokens. Contracts are generated from [Zod and route declarations](../apps/api/src/domains/calendar/contract.ts) into [OpenAPI](../apps/api/openapi.json).

| Method | Route                             | Behavior                                                                                                                                                                 |
| ------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/api/calendar/google/status`     | Configuration, connection and last successful sync timestamp; no secrets                                                                                                 |
| POST   | `/api/calendar/google/connect`    | Server-generated authorization URL with offline access, consent, PKCE and state                                                                                          |
| GET    | `/api/calendar/google/callback`   | Validates/consumes state and code, stores encrypted refresh token; 303 to `/schedule?google=connected` or `google=error&reason=<allowlisted-reason>`; see recovery below |
| POST   | `/api/calendar/google/sync`       | Own validated processed schedule only; created/updated/removed counts and UTC success timestamp; 409 for unavailable schedule or contention, 502 for provider failure    |
| POST   | `/api/calendar/google/disconnect` | Revoke and remove credentials; retryable 502 when revocation fails                                                                                                       |

## Manual acceptance checklist

Use isolated fictional data, a local replica set and separately configured Google test accounts. Never use real student records for screenshots. Run each case for **both student roles**; automated mocks do not establish real OAuth success.

1. Set up Google as above. Open `/schedule`, choose Connect, inspect the requested scopes, consent and return. Verify connected status. Cancel consent, deny access and expire/replay a callback; verify useful recovery and no credential disclosure in URLs, API responses or logs.
2. With a processed, validated schedule, sync and inspect the dedicated calendar in Google. Compare every course, repeated lecture/tutorial/lab meeting, room and instructor with Chronos. Check first/last occurrences against actual teaching instants, including Cairo DST. Sync twice and count series: unchanged schedule creates no additional series.
3. Use existing authorized schedule workflows to change time/room, replace/remove a session and change term. Sync and inspect updates/removals. Keep an unrelated user event in the calendar and verify preservation. Reopen or unprocess an advising schedule and verify sync is rejected.
4. Disconnect, verify access is revoked and the stored token is absent, and verify existing events remain. Reconnect the same account and sync; then test a different Google account. Revoke access from Google and verify reconnect recovery. Delete the dedicated calendar and verify replacement on retry.
5. Simulate a provider outage/429/timeout during upsert/deletion, retry, and check no duplicate series and an accurate last-success timestamp. Start simultaneous sync/disconnect requests and verify contention. Test inactive sessions, all staff roles and cross-origin POST attempts.
6. Review mobile/desktop loading, configured/unconfigured, connected/disconnected, success and failure states with keyboard, reduced motion and 200% zoom. Record browser/device limits honestly.

## Automated evidence

- [Service tests](../apps/api/src/domains/calendar/service.test.ts): encrypted tokens, Cairo DST and teaching boundaries, both roles, repeated sync, changes/removal, partial failures, revoked access, contention, state expiry/cancellation/replay and PKCE.
- [HTTP tests](../apps/api/src/domains/calendar/routes.test.ts): student-only permission boundary, session ownership, trusted origins, sanitized redirects.
- [Adapter tests](../apps/api/src/integrations/google-calendar.test.ts): pagination, lost-insert-response conflict recovery, unrelated-event protection and deletion retries.
- [Persistence tests](../apps/api/src/domains/calendar/persistence.integration.test.ts): actual MongoDB lease contention, expired lease recovery and atomic state consumption. Require `MONGODB_TEST_URI`, otherwise skipped.
- [UI tests](../apps/web/src/pages/schedules/components/GoogleCalendarPanel.test.tsx): configuration, connection, pending, sync counts, failure/retry, immediate reconnect after revoked access and disconnect controls.

Run `pnpm check`; for database coverage set `MONGODB_TEST_URI` to an isolated-test-capable local replica-set URI as described in the root README. Provider calls in automated tests are mocked. Real Google credentials, production consent verification and the manual checklist remain required.

## Sources and licenses

Implementation consulted Google's official [server OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server), [Calendar scopes](https://developers.google.com/workspace/calendar/api/auth), [recurring events guide](https://developers.google.com/workspace/calendar/api/guides/recurringevents) and [events list reference](https://developers.google.com/workspace/calendar/api/v3/reference/events/list), [event resource](https://developers.google.com/workspace/calendar/api/v3/reference/events) and [API error guide](https://developers.google.com/workspace/calendar/api/guides/errors) and [OpenID Connect guidance](https://developers.google.com/identity/openid-connect/openid-connect). The `googleapis` Node.js client is Apache-2.0. No tutorial code or new visual assets were copied. These dependency terms do not select a license for Chronos itself.

## Browser evidence — 8 November 2026

Headless Chromium on Linux inspected the actual `/schedule` page against an isolated fictional demo database at 320 × 568, 390 × 844, 768 × 1024 and 1440 × 900. No page-level horizontal overflow was observed. The same check resized through widths 1000, 1024 and 1100, exercised expanded/compact sidebar states and rapid toggling, and emulated reduced motion. A 720 × 450 CSS viewport approximated the available layout space at 200% on a 1440 × 900 display; this is not a native browser-zoom test. Keyboard Enter activated sync; mocked Google status/action responses exercised pending-disabled, success counts, failure recovery and disconnect at 320 px. Full-application screenshots in the README show actual unconfigured API responses; the supplemental review-ready component captures use mocked Google status, as labeled. Real OAuth/provider UI, real devices, other browsers, native 200% zoom, screen readers and OS-level accessibility settings remain pending.

Final local verification on 8 November 2026 (Linux, Node.js 24.21.0, pnpm 11.21.0): `pnpm check` passed all checks and both builds, with 1,211 API tests and 376 web tests passing and 131 database tests skipped. A separate focused calendar run with `MONGODB_TEST_URI` passed 26 tests in four files, including the two actual persistence tests; the existing processed-export file passed 12 tests. An attempted full replica-set run exhausted the development container's open-file limit; that container was restored and its development user records checked. A subsequent full run on a high-limit disposable container was interrupted. Full replica-set suite verification remains incomplete; no real Google call was tested.

Review-ready correction (8 November 2026): a read-only local check confirmed the connected advising account was available at `review-ready`, with no blocking issues, rather than `processed`. No academic records were changed. A new regression test checks the sync-specific 409 message; the panel disables Sync while keeping Disconnect available. Browser review of this additional connected state used an isolated Vite component harness and mocked Google status, at all four required sizes, with keyboard and emulated reduced motion. This is separate from the full-application screenshots and does not establish real Google synchronization.

Resumed correction verification (8 November 2026): after the editor crash interrupted the earlier check, `VITEST_MAX_WORKERS=1 pnpm check` completed successfully on Linux, Node.js 24.21.0 and pnpm 11.21.0. It passed formatting, lint, contract generation, all type checks, 1,212 API tests, 377 web tests and both builds. There were 131 database-test skips without `MONGODB_TEST_URI`. One worker limited test concurrency; no conclusion about the cause of the VS Code crash is inferred. Documentation links were checked, and the temporary review ports were no longer listening. The connected student's review-ready schedule was left unchanged, so real Google event synchronization remains unverified.

Cursor verification (8 November 2026): headless Chromium checked actual computed cursor styles in a temporary component harness using mocked Google responses. At the four required viewport sizes, a connected but unprocessed schedule's disabled Sync button used `not-allowed`; an intentionally pending synchronization used `wait`. Five panel tests and `VITEST_MAX_WORKERS=1 pnpm check` passed (1,226 API tests, 395 web tests, both builds; 131 database-test skips). The temporary server and harness were removed.

## First-connection error recovery

OAuth state is bound to the verified Chronos session, not the entire browser Cookie header. Cookie ordering, unrelated cookie updates and other applications on localhost therefore do not invalidate authorization. A different Chronos sign-in session, expired state or replay still fails. Attempts started before this correction must be restarted with Connect.

The callback redirects to `/schedule?google=error&reason=<code>` using only a fixed allowlist registered in the generated API schema. Google payloads, tokens, authorization codes and raw errors are never forwarded or logged. The panel removes these callback markers after displaying the result, preserving other query parameters and the hash. Unknown/old error markers use the generic recovery message.

| Failure reason                                  | Recovery                                                                                                                                                                                  |
| ----------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `invalid-state`, `code-expired`                 | Start Connect again in the signed-in tab; do not reload an old callback.                                                                                                                  |
| `cancelled`                                     | Connect again when ready.                                                                                                                                                                 |
| `missing-permission`                            | On Google's first consent screen, explicitly select the permission to create/manage Chronos calendars, then continue. Basic Google identity consent alone does not grant Calendar access. |
| `offline-access`                                | Approve offline consent again. If repeated, remove the existing Chronos grant in Google Account settings and reconnect.                                                                   |
| `configuration`                                 | Administrator checks client ID/secret and exact registered redirect URI.                                                                                                                  |
| `identity-verification`, `provider-unavailable` | Retry; administrator checks server connectivity and time settings if it repeats.                                                                                                          |
| `in-progress`                                   | Wait for the other calendar operation, then connect again.                                                                                                                                |

The previous generic failure did not record which branch failed, so its historical cause is unknown. Regression tests cover changed unrelated cookies with the same verified session, rejection without a verified session identity, state/session mismatch, missing permission and refresh/identity tokens, sanitized exchange failures and stale-message cleanup. Manual Google consent is still needed to verify the user's retry. Browser recovery checks passed at all four required viewport sizes using a fictional component harness, with keyboard, emulated reduced motion, no horizontal overflow and no stale error after reload. Sources remain Google's official OAuth server and OpenID Connect guidance; see the existing source credits.

First-exchange grant verification: Google access-token info is queried server-side with the ephemeral access token. Its audience must match the configured client and its granted scopes must include Calendar app-created access. A missing `scope` field in the token response is not treated as denied consent; OAuth 2.0 permits omission when the granted scope matches the request. Identity-only/declined Calendar grants still fail, as do token-info failures and wrong audiences. Access tokens are never persisted or sent to the browser. Authorization requests set `include_granted_scopes=true` alongside offline consent and PKCE. The signed-out/first-connection panel explains selecting Calendar access before continuing. Tests cover one-exchange success despite omitted response scope and reject a wrong audience. The user's reported success on a second attempt does not establish the revised first-attempt flow; that manual check remains pending. Reference: D. Hardt / IETF, [RFC 6749 §5.1](https://www.rfc-editor.org/rfc/rfc6749#section-5.1); Google's existing server OAuth guide and the installed official library's token-info implementation were consulted. No reference code was copied.

OAuth recovery verification (8 November 2026): `VITEST_MAX_WORKERS=1 pnpm check` passed formatting, lint, generated contracts, all types, 1,237 API tests, 401 web tests and both builds, with 131 database-test skips. A separate calendar run against a disposable MongoMemoryReplSet passed 38 tests including both persistence tests. Its initial synchronous launcher timed out; the asynchronous launcher serviced MongoDB's output and completed successfully. No development database was used for that run. The user's successful second connection was reported manually; revised first-attempt real Google consent and event synchronization still need manual confirmation.

Connection status uses green text for Connected and red text for Not connected, retaining readable labels. Loading/unavailable status and the last-sync timestamp stay neutral.

Status-color verification (8 November 2026): the connected and disconnected text colors were visually inspected and their rendered styles checked in headless Chromium at all four required viewport sizes, with mocked Google status and no horizontal overflow. Eleven panel tests passed. The final `VITEST_MAX_WORKERS=1 pnpm check` passed all checks, 1,237 API tests, 401 web tests and both builds; 131 database tests were skipped. Temporary harness files/server were removed. Real first-attempt Google consent and event synchronization remain manual-verification limits.

First-authorization request correction (8 November 2026): the Google-hosted `400 invalid_request` screenshot occurs before the callback. Inspection found the OIDC request omitted both `email` and `profile`. The request now includes `email` alongside `openid` and the app-created Calendar scope, as required by Google’s [OIDC authorization parameter reference](https://developers.google.com/identity/openid-connect/reference#authorization-endpoint). A regression assertion checks the complete scope set, offline consent, incremental grants and PKCE. This corrects a documented request mismatch; it does not prove the screenshot’s cause or a successful fresh consent flow. At that stage real consent was pending; see the final connection verification below.

Latest manual retry returned `missing-permission` to Chronos rather than establishing a connection. This means the token-info response did not include Calendar app-created access; it does not identify why that scope was absent. Google’s [granular-permission guidance](https://developers.google.com/identity/protocols/oauth2/resources/granular-permissions) explains that combined identity and Calendar consent allows the Calendar permission to be declined independently. The user confirmed clicking Continue without selecting the Calendar checkbox, explaining this missing-permission result. A retry with the checkbox selected is pending. No permission check has been bypassed, and publication remained pending the subsequent successful retry recorded below.

OIDC scope correction verification (8 November 2026): `VITEST_MAX_WORKERS=1 pnpm check` passed formatting, lint, generated contracts, types, 1,237 API tests, 401 web tests and both builds, with 131 database tests skipped. The first sandboxed attempt could not create the API generator’s IPC socket (`EPERM`); the permitted rerun completed successfully. No new full replica-set or browser test is claimed for this scope-only correction.

Final connection verification (8 November 2026): after the scope correction, the user confirmed that leaving Calendar’s consent checkbox unchecked caused the missing-permission response. Selecting that checkbox and continuing successfully returned to green Connected. This supersedes the pending connection-retry notes above; it does not establish the initial Google-hosted error’s exact cause, a completely revoked first-grant scenario, or live event synchronization/idempotency. Those provider-event checks remain manual. Automated checks passed as recorded above.
