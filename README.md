# DUYOG â€” Duyog sa Pagdayeg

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
- [x] Phase 24 room request review: room managers can identify pending join requests by the requesterâ€™s display name and instrument role.
- [x] Phase 25 join request status: invitees see approval or decline results automatically while the request page stays open.
- [x] Phase 26 pending room visibility: requesters can find pending rooms from their Rooms screen, which updates after the host responds.
- [x] Phase 27 Google sign-in: login supports Supabase Google OAuth and returns users to their requested destination.
- [x] Phase 28 room set key overrides: hosts can transpose a prepared song snapshot for a service without changing the songbook original.
- [x] Phase 29 song editor recovery: new song drafts autosave locally while typing and return when the editor is reopened on the same device; successful saves clear the local draft.
- [x] Phase 30 reliable room setup: room creation and initial host membership now use one authorized database operation, including organization permission checks.
- [x] Phase 31 team identity in rooms and live sessions: member profile photos and display names appear in room lists and the live session roster, with role initials when no photo is set.
- [x] Phase 32 organization lifecycle: organization owners can permanently delete an organization after reviewing what happens to its rooms, songs, members, and shared templates.
- [x] Phase 33 reliable organization setup: organization creation and the initial owner membership are committed atomically after authenticated permission checks.
- [x] Phase 34 printable song sheets: song details and section chord charts can be printed or saved as a clean PDF from the browser.
- [x] Phase 35 room library discovery: members can search rooms and filter by upcoming service or rooms without a scheduled date; pending access requests remain visible.
- [x] Phase 36 session history discovery: members can search session and room names and filter history by live, paused, or ended status.
- [x] Phase 37 room membership lifecycle: active members can leave a room after confirmation; if they are participating in its live session, they leave that session first.
- [x] Phase 38 room request control: members can cancel a pending request to join a room from their Rooms page.
- [x] Phase 39 organization membership lifecycle: non-owner members can leave an organization after confirmation without changing their separate room memberships.
- [x] Phase 40 service schedule visibility: room cards show their next service date so upcoming-room filters reveal the schedule immediately.
- [x] Phase 41 favorite song quick access: the workspace dashboard lists saved favorite songs and links directly to the filtered songbook.
- [x] Phase 42 service calendar export: users can download upcoming worship dates as a standard iCalendar file for their calendar app.
- [x] Phase 43 edit recovery: song edits autosave locally and restore on the same device until the database save succeeds.
- [x] Phase 44 session status freshness: open session history refreshes active session states so ended presentations stop appearing as rejoinable.
- [x] Phase 45 playlist recovery: room set edits autosave locally and restore on the same device until the database save succeeds.
- [x] Phase 46 named worship sessions: hosts can name each live service so the session history distinguishes gatherings in the same room.
- [x] Phase 47 room session freshness: room details refresh live and paused session state so the available host action stays current across devices.
- [x] Phase 48 native invitation sharing: room invites open the device share sheet when supported and fall back to copying the secure link.
- [x] Phase 49 pending request freshness: room managers see incoming member requests on the open member list without reloading.
- [x] Phase 50 live request approval: approving a room request also adds the new member to the active session and broadcasts the roster change.
- [x] Phase 51 direct live handoff: an approved invitee can jump straight into the roomâ€™s active session from the invitation page.
- [x] Phase 52 session set history: each new session keeps its own prepared playlist snapshot so later room edits do not change its review view.
- [x] Phase 53 session history review: ended sessions open their read-only presentation and saved set directly from the session history list.
- [x] Phase 54 printable session sets: ended sessions can print or save the captured worship set and chord sheets as a PDF.
- [x] Phase 55 service duration history: ended session cards show elapsed time from the stored start and end timestamps.
- [x] Phase 56 song recovery: a recently deleted view lets authorized owners restore songs and their existing lyric sections.
- [x] Phase 57 room member discovery: hosts can search the roster and filter active, pending, and declined room members.
- [x] Phase 58 organization member discovery: organization managers and members can search people and filter by organization role.
- [x] Phase 59 safe room removal: removing a member confirms the person and removes active session participation before revoking room access.
- [x] Phase 60 safe organization removal: organization member removal confirms the person and shows progress while shared access is revoked.
- [x] Phase 61 session set reuse: hosts can save an ended sessionâ€™s captured song set as a personal playlist template.

The authentication, song, room, invitation, session, organization, and platform administration screens use real Supabase calls and report setup errors when environment variables are missing. Apply all ordered migrations, deploy the invitation, platform admin, and account deactivation functions, and configure Supabase Auth redirect URLs before using them. Live end-to-end workflows, SQL policy review, private Realtime authorization, and multiple-device synchronization remain pending a configured Supabase project.

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. The local `.env` file is already configured with this projectâ€™s Supabase URL and publishable key. Keep it local; `.env` is ignored by Git. Do not use a service-role key in this app.
3. Install dependencies with `npm install`.
4. Start the development server with `npm run dev`.
5. Create a production build with `npm run build`.

DUYOG caches its static application shell for installability. Authentication, database reads and writes, invitation acceptance, and live synchronization still require an internet connection. Supabase responses are not cached by the service worker.

Use **Scan an invite** from the dashboard to scan a QR code with the rear camera or choose a QR image. Camera access requires HTTPS in deployment; localhost works during development.

## Supabase database

Follow the numbered copy-paste instructions in [`supabase/README.md`](supabase/README.md). Run each migration in order, one query at a time, in Supabase SQL Editor.

## Deployment

The repository includes `vercel.json` and `public/_redirects` for SPA route fallback on Vercel or Cloudflare Pages. For either provider, build with `npm run build` and publish the `dist` directory. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables. Then add the deployed origin and its `/**` redirect pattern in Supabase Authentication URL Configuration. Deploy the Edge Functions using the commands in [`supabase/README.md`](supabase/README.md).

- [x] Phase 62 ended session review: ended session set lists support read-only slide navigation and section selection without changing saved session state.

- [x] Phase 63 participant session review: members can browse the captured songs and sections after a session ends without changing the shared presentation state.

- [x] Phase 64 projector archive review: the projector screen can navigate an ended session’s saved songs and sections without broadcasting review position changes.

- [x] Phase 65 keyboard archive review: left and right arrow keys navigate ended session reviews outside text fields; navigation remains local to each screen.

- [x] Phase 66 service calendar: users can browse service dates by month across rooms they own or actively belong to, and open the matching room from a selected date.

- [x] Phase 67 calendar export: users can export all scheduled services in the currently viewed month as an iCalendar file.

- [x] Phase 68 calendar-to-room setup: a selected calendar date can prefill the service date when creating a room.

- [x] Phase 69 calendar rescheduling: hosts and authorized co-hosts can schedule an existing room on the selected calendar date with a server permission check.

- [x] Phase 70 service details: rooms can store an optional service time and location, shown in room, dashboard, calendar, and calendar exports.

- [x] Phase 71 invitation context: invitees see the room’s next service date, time, and location after accepting a room invitation.

- [x] Phase 72 live service context: active session views show the room’s scheduled date, time, and location for hosts, musicians, and the projector.

- [x] Phase 73 service context history: each new session preserves its room date, time, and location so archived presentation views show the original details.

- [x] Phase 74 resilient session start: the room action shows a clear loading label, recovers an active session after a lost start response, and session loading falls back when optional snapshot columns are not present.

- [x] Phase 75 mobile live session polish: the room start button has correct enabled styling and touch sizing, with responsive host controls, queue, and musician toolbar layouts.

- [x] Phase 76 session archive context: session history cards display the original service date, time, and location captured at session start, with fallback for sessions created before the snapshot migration.

- [x] Phase 77 room session history routing: room activity opens host controls or review for the session host, and the member display or recap for other room members.
