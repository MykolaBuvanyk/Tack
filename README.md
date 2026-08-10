# Tack

Tack is a collaborative sticky-note board built with Next.js, Supabase,
TanStack Query, Zustand, React Hook Form, and Zod.

## Realtime model

The application deliberately uses three different Supabase Realtime modes:

- **Broadcast** carries cursor positions and in-progress note drag previews.
  These events are ephemeral and are never written to Postgres.
- **Presence** tracks the online roster. When a participant leaves, their
  cursor and unfinished drag previews are removed.
- **Postgres Changes** synchronizes committed note inserts, edits, final drop
  positions, and deletes. Postgres remains the source of truth after reloads or
  dropped WebSocket messages.

Durable board and note data lives in TanStack Query. Zustand contains only the
ephemeral channel status, Presence roster, cursors, drag state, and the selected
board tool/color.

## Security and consistency

- Domain RLS restricts boards, membership, and notes to board members.
- Private `board:{boardId}:member:{userId}` channels use `realtime.messages`
  RLS. Every member may receive a board member's Broadcast/Presence events, but
  only the authenticated `userId` encoded in the topic may send or track on it.
- `npm run supabase:start` configures the local Realtime tenant in private-only
  mode. Configure the hosted project's Realtime setting to disallow public
  channels as well.
- The browser explicitly supplies its access token through
  `supabase.realtime.setAuth` before subscribing.
- Only note authors can edit content or delete; every member can commit a note
  position.
- Note updates use `WHERE version = expectedVersion` and increment `version`
  exactly once. A stale client refetches instead of restoring old content.
- `notes` belongs to the `supabase_realtime` publication. INSERT and UPDATE
  subscriptions are filtered by `board_id`. User-facing deletion is a
  version-checked soft-delete UPDATE, because Supabase cannot filter DELETE
  events or apply RLS to them. The publication emits only INSERT/UPDATE.
- Board creation and invitation RPCs use a database-backed per-user rate limit;
  unknown invitation emails intentionally return the same success response.
- The Next.js Proxy applies a nonce-based CSP and baseline browser security
  headers to application responses.
- The service-role key is server-only and must never use a `NEXT_PUBLIC_`
  prefix.

## Project boundaries

```text
src/
├── app/        # Next.js routes and composition
├── client/     # UI, features, TanStack Query, Zustand, Realtime adapters
├── server/     # Trusted auth, services, repositories, Supabase admin access
├── contracts/  # Shared Zod transport contracts
└── config/     # Environment and domain constants

supabase/
└── migrations/ # Schema, constraints, RLS, RPCs, Realtime authorization

tests/
├── unit/       # Schemas and deterministic cache/ephemeral reducers
└── e2e/        # Live Supabase Broadcast/Presence/Changes scenarios
```

## Local setup

Requirements: Node.js, Docker Desktop, and the Supabase CLI available through
the project scripts.

1. Install dependencies:

   ```sh
   npm ci
   ```

2. Start local Supabase:

   ```sh
   npm run supabase:start
   ```

3. Copy `.env.example` to `.env.local` and replace its placeholders with the
   local API URL, anon key, and service-role key printed by Supabase.

4. Apply all migrations and seed data:

   ```sh
   npm run supabase:reset
   ```

5. Start Next.js:

   ```sh
   npm run dev
   ```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The database health route
is `GET /api/health`.

## Verification

```sh
npm run lint
npm run typecheck
npm test
npm run supabase:lint
```

The Realtime E2E suite requires the running local Supabase stack and a valid
`.env.local`. It creates isolated temporary users and a board, then removes
them in teardown:

```sh
npm run test:e2e:realtime
```

The suite verifies:

- cursor Broadcast without database writes;
- Presence join and disconnect;
- drag preview without a committed drop;
- note INSERT, UPDATE, DELETE, and reload hydration;
- rejection of a non-member private-channel subscription and send, plus denial
  when one member tries to send from another member's identity-bound topic;
- last-write-wins behavior for concurrent edits.
