# Tack — security and requirements audit

Audit date: 2026-08-10  
Remediation status: all findings in this report were addressed on 2026-08-10.

## Executive summary

The core architecture is sound: durable notes use Postgres/TanStack Query, ephemeral cursor/drag/presence data uses private Supabase Realtime channels and Zustand, domain and channel RLS are versioned in migrations, runtime input is validated, and the service-role key is absent from the browser bundle.

No Critical or High findings were identified. The two Medium findings and three Low findings described below are retained as the original audit record; each section now includes its implemented remediation. The project now satisfies the audited assignment requirements.

## Critical findings

None.

## High findings

None.

## Medium findings

### SEC-001 — Cross-board note identifiers leak through DELETE events

Status: Resolved. Note deletion is now a board-filterable soft-delete UPDATE, authenticated clients cannot hard-delete notes, and the Realtime publication emits INSERT/UPDATE only.

- Rule ID: SUPABASE-REALTIME-DELETE-001
- Severity: Medium
- Location: `src/client/features/board-realtime/use-board-realtime.ts:197-200`; `supabase/migrations/202608100007_enable_notes_postgres_changes.sql:15`
- Evidence: INSERT and UPDATE subscriptions are filtered by `board_id`, but DELETE subscribes to every delete on `public.notes`. `REPLICA IDENTITY FULL` is enabled, while Supabase documents that DELETE events cannot be filtered, RLS is not applied to them, and only primary keys are exposed when RLS is enabled.
- Impact: every authenticated board subscriber can observe UUIDs of notes deleted from unrelated boards. The client does not corrupt its cache because it removes only a matching local ID, but board isolation still leaks identifiers.
- Fix: use a private per-board Broadcast emitted by a database trigger for delete notifications, or model deletion as a filtered durable tombstone/UPDATE and clean it asynchronously. If the assignment must use Postgres Changes for DELETE exactly as written, document this platform limitation and explicitly accept the UUID disclosure.
- Mitigation: keep UUIDs random and never treat a note UUID as authorization; retain RLS on every subsequent data access.
- False-positive notes: this is limited to primary-key disclosure, not note text, position, color, or author. It is nevertheless cross-board metadata disclosure.

### SEC-002 — Realtime sender identity is client-asserted and spoofable by another member

Status: Resolved. Broadcast and Presence use `board:{boardId}:member:{userId}` topics; Realtime INSERT RLS binds the sender topic to `auth.uid()`, and receivers derive identity from the authorized topic rather than payload fields.

- Rule ID: REALTIME-IDENTITY-001
- Severity: Medium
- Location: `src/contracts/realtime.schema.ts:10-31`; `src/client/features/board-realtime/use-board-realtime.ts:129-167`; `src/client/entities/realtime/model/realtime.reducer.ts:74-84`; `src/client/entities/realtime/model/realtime.store.ts:89-117`
- Evidence: Zod validates that `userId`/`byUserId` is a UUID, but the value comes from the Broadcast payload. A member can submit another present member's UUID. Receivers then associate the cursor/drag with that identity and accept `note_drag_end` for it.
- Impact: a malicious editor can impersonate another participant's cursor, display misleading drag previews, or clear another user's preview. Durable note writes remain protected by Postgres RLS and optimistic version checks.
- Fix: do not treat display identity in a peer-supplied Broadcast payload as authenticated. Use a trusted sender/session identifier supplied by the Realtime/backend layer, or route identity-sensitive events through a trusted server/database broadcast. At minimum, separate each connection with an unpredictable presence session ID and document that editor-originated ephemeral UI is not authenticated.
- Mitigation: clear all ephemeral state on Presence leave and retain the current rule that Broadcast never commits durable note state.
- False-positive notes: this may be acceptable if all board editors are explicitly trusted; it is not safe against a malicious board member.

## Low findings

### SEC-003 — Production responses lack baseline browser security headers

Status: Resolved. Proxy responses now include a nonce-based CSP, `nosniff`, frame denial, referrer policy, and permissions policy.

- Rule ID: NEXT-HEADERS-001 / NEXT-CSP-001 / REACT-HEADERS-001
- Severity: Low
- Location: `next.config.ts:3-5`; verified on live production responses for `/login` and `/api/health`
- Evidence: only `poweredByHeader: false` is configured. Runtime responses did not include CSP, `X-Content-Type-Options`, clickjacking protection, `Referrer-Policy`, or `Permissions-Policy`.
- Impact: reduced defense in depth against future XSS, clickjacking, content sniffing, and referrer leakage.
- Fix: configure centralized response headers. Build a Supabase-compatible CSP with explicit `connect-src` entries for HTTPS/WSS endpoints; add `frame-ancestors 'none'` (or `X-Frame-Options: DENY`), `nosniff`, a restrictive referrer policy, and an appropriate permissions policy.
- Mitigation: React currently renders note text through escaped JSX and the audit found no raw HTML or dynamic-code sinks.
- False-positive notes: headers could be added by a deployment edge/CDN, but none are visible in the repository or local production runtime.

### SEC-004 — Board creation and invitation have no application-level abuse controls

Status: Resolved. Both RPCs enforce an atomic database-backed per-user fixed-window limit, and unknown invite emails no longer produce a distinguishable response.

- Rule ID: NEXT-DOS-001
- Severity: Low
- Location: `src/app/api/boards/route.ts:3-5`; `src/app/api/boards/[boardId]/invite/route.ts:7-10`
- Evidence: both endpoints authenticate, authorize, validate input, and enforce same-origin requests, but have no per-user/IP rate limit or quota.
- Impact: an authenticated user can create large numbers of boards or repeatedly probe/invite registered email addresses, producing database load and account-enumeration signals.
- Fix: add per-user/IP throttles and a reasonable board quota; normalize invite responses if email enumeration is a concern.
- Mitigation: owner authorization and database constraints limit the affected scope; Supabase Auth itself has configured sign-in/sign-up limits.
- False-positive notes: an external edge/WAF may provide rate limiting; it is not visible in this repository.

### SEC-005 — Required outsider broadcast-send behavior is not asserted by E2E

Status: Resolved. Live E2E now asserts outsider non-delivery and proves that a member cannot send from another member's identity-bound topic.

- Rule ID: TEST-AUTHZ-001
- Severity: Low
- Location: `tests/e2e/realtime.spec.ts:356-361`; contradictory claim at `README.md:112-119`
- Evidence: the test proves that an outsider cannot subscribe and that the channel is not joined, but never calls `send()`/`httpSend()` and never asserts non-delivery. The README says both subscription and send are tested.
- Impact: a regression in Realtime INSERT authorization or client fallback behavior could pass CI unnoticed.
- Fix: add an outsider send attempt with `broadcast.ack: true` (or explicit `httpSend`) and assert denial/non-delivery to an authorized member. Supabase documents that with `ack: false`, private-channel RLS write failures are silently dropped, so `send()` returning `ok` alone is not a valid authorization assertion.
- Mitigation: the application checks `channel.state === "joined"` before sending, and a local audit attempt from a denied outsider was not delivered to the authorized subscriber.
- False-positive notes: current policies correctly contain an authenticated membership-gated INSERT policy; this finding concerns missing regression assurance, not a demonstrated unauthorized delivery.

## Requirements compliance

| DoD | Result | Evidence / caveat |
| --- | --- | --- |
| 1. Cursor Broadcast, no DB persistence | Pass | Live E2E received cursor and note-row count did not change. |
| 2. Presence roster and cleanup | Pass | Live disconnect test plus unit reducers for cursor/drag cleanup. |
| 3. Durable notes through Changes and reload | Pass | Live INSERT/UPDATE/soft-delete UPDATE and reload hydration. |
| 4. Aborted drag does not alter truth | Pass | Live drag preview/disconnect retained committed DB coordinates. |
| 5. Private channel authorization | Pass | Sender-bound topic RLS, outsider non-delivery, and cross-member impersonation denial are covered by live E2E. |
| 6. Domain RLS isolation | Pass | Table reads/writes are protected; soft-delete UPDATEs remain board-filtered and hard DELETE is not published. |
| 7. State separation and selected tool/color | Pass | Zustand owns ephemeral tool/color state and the board toolbar creates the selected color on canvas click. |
| 8. LWW version conflict handling | Pass | DB trigger enforces `+1`; live concurrent edit produced one winner; stale mutations refetch. |
| 9. Auth and validation | Pass | Supabase Auth, RHF/Zod, database CHECK constraints, and RLS are present. |
| 10. Local startup/migrations/no client service key | Pass | Nine migrations applied, DB lint clean, production build passed, bundle scan found no service-role key. Hosted Realtime still requires private-only configuration as documented. |

## Code quality and React performance observations

1. Resolved: Zustand owns selected tool/color and the board exposes an accessible toolbar with click-to-create notes.
2. Resolved: channel lifecycle/incoming reconciliation moved to `use-board-realtime-channel.ts`; throttled outbound behavior remains in the smaller orchestration hook.
3. Resolved: the cursor list now follows the stable Presence roster while each cursor component subscribes only to its own position.
4. Resolved: `npm run typecheck` runs `next typegen` before `tsc --noEmit`.
5. Resolved during production smoke testing: same-origin validation now compares the browser Origin with the public Host/protocol headers instead of Next.js's normalized internal request URL; cross-site and missing origins remain denied.

## Verification performed

- `npm test`: 6 files, 27 tests passed, including same-origin regression coverage.
- `npm run lint`: passed.
- `npm run typecheck`: passed; the script generates current Next route types before TypeScript validation.
- `npm run build`: production build passed; all routes generated successfully.
- `npm audit --omit=dev` and `npm audit`: 0 known vulnerabilities.
- Supabase migration list: all nine local migrations applied.
- `npm run supabase:lint`: no schema errors.
- `npm run test:e2e:realtime`: 1 live suite passed.
- Production HTTP smoke test: `/login` returned HTTP 200 with nonce CSP and all configured security headers; CSP intentionally omits `upgrade-insecure-requests` so local HTTP Supabase remains reachable.
- Browser smoke test: registration, board creation, Realtime connection, tool/color selection, and pink-note creation passed with no console warnings or errors; temporary test data was removed.
- Browser bundle secret scan: service-role key not found in `.next/static`.

## Overall verdict

Approved after remediation. All required builds, automated checks, database checks, and runtime smoke tests passed.
