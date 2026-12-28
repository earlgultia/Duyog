# DUYOG — Duyog sa Pagdayeg

DUYOG is a worship-team songbook and synchronized presentation workspace. This repository is being built in the phases described by the project specification.

## Phase checklist

- [x] Phase 1 foundation: React + TypeScript, Vite, Tailwind CSS, shadcn/ui configuration, route skeleton, responsive design system, Supabase client setup, and environment template.
- [x] Phase 2 authentication implementation: Supabase registration, login, email confirmation, password recovery, persistent sessions, protected routes, invitation return-path preservation, and account deactivation.
- [x] Phase 3 database foundation: ordered schema and RLS SQL in `supabase/migrations/` (must still be applied to your Supabase project).
- [x] Phase 4 song library: song metadata and section CRUD, atomic save RPC, ChordPro preview/validation, title and artist search, key and genre filters, favorites, and soft deletion.
- [x] Phase 5 rooms and playlists: room creation and service dates, host membership, member approvals and roles, playlist ordering, reusable personal and organization templates, and immutable song snapshots.
- [x] Phase 6 QR invitations: cryptographic tokens, hashed database storage, expiry and revocation, authenticated join flow, QR display, and camera/image scanning.
- [x] Phase 7 live presentation: atomic session start, host navigation/pause/end, private Realtime change broadcasts, revision checks, and member display resynchronization.
- [x] Phase 8 personal settings: stored display size, chord visibility, transposition, theme, auto-scroll, instrument role, screen wake requests, orientation preference, and private room-song notes.
- [x] Phase 9 organizations: organization creation, membership, roles, shared songs, organization rooms, and shared playlist templates.
- [x] Phase 10 PWA foundation: install manifest, app icon, service worker, cached app shell, offline status, and responsive layouts.
- [x] Phase 11 deployment preparation: Vercel and Cloudflare Pages SPA routing plus hosting and Supabase configuration notes.
- [x] Phase 12 presentation extension: authenticated projector display with private Realtime synchronization and full-screen mode.
- [x] Phase 13 room permissions: host-configured co-host capabilities enforced by Supabase policies and session RPCs.
- [x] Phase 14 playlist reuse: selected personal or organization templates can be duplicated into independent personal sets.
- [x] Phase 15 room lifecycle: rooms can be archived and restored without deleting playlists or session history.
- [x] Phase 16 room activity: room details show a recent session history with links to each presentation.
- [x] Phase 17 room settings: authorized room managers can update room details, organization visibility, and member approval behavior.
- [x] Phase 18 host presentation: the controller previews the next section or song in playlist order.
- [x] Phase 19 member session flow: participants can leave a live session, and the host sees participant counts refresh in real time.
- [x] Phase 20 participant management: authorized room managers can remove a member from a live session without removing them from the room.
- [x] Phase 21 invitation defaults: rooms store a preferred QR invitation lifetime used to prefill each new invite.
- [x] Phase 22 session re-entry: members who left voluntarily can rejoin an active session while manager-removed participants remain blocked pending host help.
- [x] Phase 23 participant restoration: authorized room managers can restore active room members they removed from a live session.
- [x] Phase 24 room request review: room managers can identify pending join requests by the requester’s display name and instrument role.
- [x] Phase 25 join request status: invitees see approval or decline results automatically while the request page stays open.
- [x] Phase 26 pending room visibility: requesters can find pending rooms from their Rooms screen, which updates after the host responds.
- [x] Phase 27 Google sign-in: login supports Supabase Google OAuth and returns users to their requested destination.
- [x] Phase 28 room set key overrides: hosts can transpose a prepared song snapshot for a service without changing the songbook original.
- [x] Phase 29 song editor recovery: new song drafts autosave locally while typing and return when the editor is reopened on the same device; successful saves clear the local draft.
- [x] Phase 30 reliable room setup: room creation and initial host membership now use one authorized database operation, including organization permission checks.
- [x] Phase 31 team identity in rooms and live sessions: member profile photos and display names appear in room lists and the live session roster, with role initials when no photo is set.

The authentication, song, room, invitation, session, organization, and platform administration screens use real Supabase calls and report setup errors when environment variables are missing. Apply all ordered migrations, deploy the invitation, platform admin, and account deactivation functions, and configure Supabase Auth redirect URLs before using them. Live end-to-end workflows, SQL policy review, private Realtime authorization, and multiple-device synchronization remain pending a configured Supabase project.

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. The local `.env` file is already configured with this project’s Supabase URL and publishable key. Keep it local; `.env` is ignored by Git. Do not use a service-role key in this app.
3. Install dependencies with `npm install`.
4. Start the development server with `npm run dev`.
5. Create a production build with `npm run build`.

DUYOG caches its static application shell for installability. Authentication, database reads and writes, invitation acceptance, and live synchronization still require an internet connection. Supabase responses are not cached by the service worker.

Use **Scan an invite** from the dashboard to scan a QR code with the rear camera or choose a QR image. Camera access requires HTTPS in deployment; localhost works during development.

## Supabase database

Follow the numbered copy-paste instructions in [`supabase/README.md`](supabase/README.md). Run each migration in order, one query at a time, in Supabase SQL Editor.

## Deployment

The repository includes `vercel.json` and `public/_redirects` for SPA route fallback on Vercel or Cloudflare Pages. For either provider, build with `npm run build` and publish the `dist` directory. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables. Then add the deployed origin and its `/**` redirect pattern in Supabase Authentication URL Configuration. Deploy the Edge Functions using the commands in [`supabase/README.md`](supabase/README.md).
