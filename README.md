# Praisely

PRAISELY is a worship-team songbook and synchronized presentation workspace. This repository is being built in the phases described by the project specification.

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
- [x] Phase 51 direct live handoff: an approved invitee can jump straight into the room’s active session from the invitation page.
- [x] Phase 52 session set history: each new session keeps its own prepared playlist snapshot so later room edits do not change its review view.
- [x] Phase 53 session history review: ended sessions open their read-only presentation and saved set directly from the session history list.
- [x] Phase 54 printable session sets: ended sessions can print or save the captured worship set and chord sheets as a PDF.
- [x] Phase 55 service duration history: ended session cards show elapsed time from the stored start and end timestamps.
- [x] Phase 56 song recovery: a recently deleted view lets authorized owners restore songs and their existing lyric sections.
- [x] Phase 57 room member discovery: hosts can search the roster and filter active, pending, and declined room members.
- [x] Phase 58 organization member discovery: organization managers and members can search people and filter by organization role.
- [x] Phase 59 safe room removal: removing a member confirms the person and removes active session participation before revoking room access.
- [x] Phase 60 safe organization removal: organization member removal confirms the person and shows progress while shared access is revoked.
- [x] Phase 61 session set reuse: hosts can save an ended session’s captured song set as a personal playlist template.

The authentication, song, room, invitation, session, organization, and platform administration screens use real Supabase calls and report setup errors when environment variables are missing. Apply all ordered migrations, deploy the invitation, platform admin, and account deactivation functions, and configure Supabase Auth redirect URLs before using them. Live end-to-end workflows, SQL policy review, private Realtime authorization, and multiple-device synchronization remain pending a configured Supabase project.

## Run locally

1. Install Node.js 20.19+ or 22.12+.
2. The local `.env` file is already configured with this project’s Supabase URL and publishable key. Keep it local; `.env` is ignored by Git. Do not use a service-role key in this app.
3. Install dependencies with `npm install`.
4. Start the development server with `npm run dev`.
5. Create a production build with `npm run build`.

PRAISELY caches its static application shell for installability. Authentication, database reads and writes, invitation acceptance, and live synchronization still require an internet connection. Supabase responses are not cached by the service worker.

Use **Scan an invite** from the dashboard to scan a QR code with the rear camera or choose a QR image. Camera access requires HTTPS in deployment; localhost works during development.

## Supabase database

Follow the numbered copy-paste instructions in [`supabase/README.md`](supabase/README.md). Run each migration in order, one query at a time, in Supabase SQL Editor.

## Deployment

The repository includes `vercel.json` and `public/_redirects` for SPA route fallback on Vercel or Cloudflare Pages. For either provider, build with `npm run build` and publish the `dist` directory. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build environment variables. Then add the deployed origin and its `/**` redirect pattern in Supabase Authentication URL Configuration. Deploy the Edge Functions using the commands in [`supabase/README.md`](supabase/README.md).

- [x] Phase 62 ended session review: ended session set lists support read-only slide navigation and section selection without changing saved session state.

- [x] Phase 63 participant session review: members can browse the captured songs and sections after a session ends without changing the shared presentation state.

- [x] Phase 64 projector archive review: the projector screen can navigate an ended session�s saved songs and sections without broadcasting review position changes.

- [x] Phase 65 keyboard archive review: left and right arrow keys navigate ended session reviews outside text fields; navigation remains local to each screen.

- [x] Phase 66 service calendar: users can browse service dates by month across rooms they own or actively belong to, and open the matching room from a selected date.

- [x] Phase 67 calendar export: users can export all scheduled services in the currently viewed month as an iCalendar file.

- [x] Phase 68 calendar-to-room setup: a selected calendar date can prefill the service date when creating a room.

- [x] Phase 69 calendar rescheduling: hosts and authorized co-hosts can schedule an existing room on the selected calendar date with a server permission check.

- [x] Phase 70 service details: rooms can store an optional service time and location, shown in room, dashboard, calendar, and calendar exports.

- [x] Phase 71 invitation context: invitees see the room�s next service date, time, and location after accepting a room invitation.

- [x] Phase 72 live service context: active session views show the room�s scheduled date, time, and location for hosts, musicians, and the projector.

- [x] Phase 73 service context history: each new session preserves its room date, time, and location so archived presentation views show the original details.

- [x] Phase 74 resilient session start: the room action shows a clear loading label, recovers an active session after a lost start response, and session loading falls back when optional snapshot columns are not present.

- [x] Phase 75 mobile live session polish: the room start button has correct enabled styling and touch sizing, with responsive host controls, queue, and musician toolbar layouts.

- [x] Phase 76 session archive context: session history cards display the original service date, time, and location captured at session start, with fallback for sessions created before the snapshot migration.

- [x] Phase 77 room session history routing: room activity opens host controls or review for the session host, and the member display or recap for other room members.

- [x] Phase 78 live display preview: personal settings render the selected chord visibility, transposition, text size, and theme before saving.

- [x] Phase 79 host keyboard controls: live session hosts and authorized co-hosts can move between slides with the left and right arrow keys; focused controls and text fields keep their normal behavior.

- [x] Phase 80 concurrent live control recovery: when another authorized controller changes the presentation first, the host syncs the latest revision and retries the requested slide change once.

- [x] Phase 81 live reconnect fallback: live screens poll only presentation state every 2.5 seconds while realtime is connecting or reconnecting, then stop polling after the channel reconnects.

- [x] Phase 82 offline session handling: live screens show offline status, stop periodic network checks, and disable host presentation controls until connectivity returns.

- [x] Phase 83 session participant departure updates: the next Supabase migration broadcasts live-session departures so member screens and host participant lists refresh immediately.

- [x] Phase 84 configurable live auto-scroll: members can save a scroll speed from 10 to 80 pixels per second and see it applied in live displays.

- [x] Phase 85 in-session scroll tuning: musicians can adjust saved auto-scroll speed from the live display controls on desktop and in the expanded mobile toolbar.

- [x] Phase 86 system theme updates: live musician displays follow operating-system light and dark appearance changes while the session remains open.

- [x] Phase 87 live preference save ordering: fast repeated display adjustments serialize their database writes to preserve the latest setting and only roll back the current change on failure.

- [x] Phase 88 orientation feedback: live displays report unsupported or denied screen-orientation locks and safely handle browsers without the orientation API.

- [x] Phase 89 staged auto-scroll migration compatibility: settings and live displays keep loading existing preferences when migration 033 has not been applied, using the default scroll speed.

- [x] Phase 90 migration-aware speed controls: older Supabase schemas keep saving supported settings while auto-scroll speed controls stay disabled until migration 033 is applied.

- [x] Phase 91 mobile playlist template naming: saving or renaming reusable sets uses an inline validated form instead of a browser prompt, keeping the room preparation flow inside the app.

- [x] Phase 92 playlist save feedback: the room set editor distinguishes locally saved drafts, unsaved changes, active database saves, and a playlist confirmed in the room.

- [x] Phase 93 room set transposition: every key override recalculates chords from the original song snapshot, changing keys repeatedly no longer compounds semitone shifts, and returning to the original key restores the exact saved chord text. Songs without an original key show a disabled selector until the source key is set.

- [x] Phase 94 room session status sync: room pages subscribe to live session changes so other hosts and members see session starts and ends immediately, with a five-second polling fallback while realtime is unavailable.

- [x] Phase 95 mobile session review templates: saving a completed set uses an inline, validated template name field instead of a browser prompt, with clear save and error feedback.

- [x] Phase 96 session history sync: the session list refreshes immediately for new sessions and status changes, with request ordering to prevent older responses replacing newer history and polling as a realtime fallback.

- [x] Phase 97 co-host session return: co-hosts reopening sessions from history return to the permission-aware session controller, while regular members still open the musician display.

- [x] Phase 98 landing page details: the public home page explains the prepare-invite-lead flow, songbook and room features, organizations, live and projector presentation, mobile use, and common first-visit questions, with mobile-responsive sections and clear registration calls to action.

- [x] Phase 99 room session history sync: room activity refreshes on session changes with a polling fallback, and room hosts or session-controlling co-hosts reopen the permission-aware controller.

- [x] Phase 100 first workspace setup: new accounts see a responsive guided checklist for adding a song, creating a room, and inviting musicians, with completed steps reflected from workspace data.

- [x] Phase 101 dashboard session handoff: recent session activity opens its own live view or ended-session recap, and co-hosts return to the permission-aware controller.

- [x] Phase 102 invitation session handoff: accepted invitations detect new live sessions through Realtime with a polling fallback, and all active-room lookups consistently select the newest live or paused session.

- [x] Phase 103 invitation session role handoff: accepted room invitations open the active session controller for room hosts and session-controlling co-hosts, while other members join the musician display.

- [x] Phase 104 signup email recovery: the account-created screen can resend the confirmation email and shows pending, success, and provider error feedback while preserving the requested return path.

- [x] Phase 105 sign-in confirmation recovery: login identifies unconfirmed email accounts and offers a fresh confirmation email without losing the requested destination.

- [x] Phase 106 room membership updates: room invitation requests, room member management, and the room list refresh from membership changes through Realtime, with five-second polling when the channel is unavailable.

- [x] Phase 107 live session member management: the host sidebar refreshes join requests and participant roles immediately from room membership changes, retaining periodic refresh when Realtime cannot connect.

- [x] Phase 108 organization membership freshness: organization lists, detail summaries, and member management refresh immediately when organization access or roles change, with polling fallback.

- [x] Phase 109 organization content freshness: organization pages refresh their shared songs, rooms, playlist templates, and organization details from Realtime events.

- [x] Phase 110 song library freshness: open song libraries receive song metadata, soft-delete, restore, and favorite changes through Realtime, with polling fallback.

- [x] Phase 111 song detail freshness: open song details refresh metadata, lyric and chord sections, and favorite state through Realtime with polling fallback.

- [x] Phase 112 service calendar freshness: schedule and room membership changes refresh the open calendar and agenda through Realtime without resetting the selected month, with polling fallback.

- [x] Phase 113 calendar export details: dashboard and monthly calendar exports preserve service times as timed events, include service locations in a dedicated calendar field, and keep services without a time as all-day events.

- [x] Phase 114 room request decisions: hosts and member managers can approve or decline pending room access requests, with per-row saving feedback and immediate member-list refresh.

- [x] Phase 115 room request retry: members can resubmit a declined room access request from the Rooms page, where it returns to pending and still requires host or manager approval.

- [x] Phase 116 end-to-end workspace checklist: setup progress follows song creation, room creation, saved room sets, joined musicians, and live sessions, with direct links to the next step and background loading after the dashboard opens.

- [x] Phase 117 invitation-page retry: requesters can resend a declined room request directly from the open invitation page, with pending state returning to the same live approval updates.

- [x] Phase 118 invitation error recovery: QR invitation creation displays Edge Function response details and resets its progress state after HTTP or network failures; the function now returns actionable permission and database errors.

- [x] Phase 119 permission-aware room controls: room owners, hosts, and co-hosts only see actions matching their assigned invitations, playlist, member, and schedule permissions; direct playlist routes show a clear read-only access message.

- [x] Phase 120 direct room route guards: invitation and playlist pages check the matching room capability before rendering edit controls and show a clear return path when the signed-in member lacks access.

- [x] Phase 121 organization room directory: organization pages list their rooms with service details and each member's active, pending, declined, or invitation-required access state; the Rooms page separates organization rooms from rooms the user can open.

- [x] Phase 122 QR invitation acceptance recovery: the join page now surfaces Edge Function response details and explains when the accept-room-invitation endpoint is unreachable.

- [x] Phase 123 idempotent room approvals: approving a request that was already activated succeeds safely, the member list refreshes when an old request card is stale, and migration 041 preserves live-session joining.

- [x] Phase 124 room membership identity preservation: profile details no longer overwrite the room membership row ID, so approval, decline, role changes, and removal target the correct database row.

- [x] Phase 125 live-session loading recovery: session bundle requests now catch failures, stop the spinner after a 15-second deadline, invalidate late responses, and expose retry actions in host, member, and projector views.

- [x] Phase 126 session startup responsiveness: live-session pages avoid a duplicate first Realtime refresh, keep loaded lyrics visible during later refreshes, and hydrate names and images in the background so optional profile data cannot block the session.

- [x] Phase 127 mobile live-slide alignment: host, member, and projector use inline chord/lyric pairs, preserve lyric spacing, and cap phone font sizes so long lines wrap together without horizontal clipping on Android or iOS.

- [x] Phase 128 next-slide preview fit: compact mobile next-slide cards stack the title and ChordPro preview and release the old height clip, preventing chords and lyrics from overlapping.

- [x] Phase 129 compact login card: remove the large welcome heading, place the app icon and PRAISELY wordmark in that heading position, and reduce the login card width and padding.

- [x] Phase 130 installed login routing: browser sign-in keeps the Home link, while standalone PWA sign-in hides it using display-mode and iOS standalone detection.

- [x] Phase 131 installed app entry: the PWA manifest opens at /login and standalone visits to / redirect there; browser visits to / continue to show the landing page.

- [x] Phase 132 set preparation printout: room playlist editors can print or save the currently prepared, transposed set as a clean musician-ready PDF before a live session.

- [x] Phase 133 room readiness handoff: room overviews show actionable service preparation progress for a set, team access, and schedule, with direct links to the next setup action.

- [x] Phase 134 room overview freshness: room members update from Realtime with polling fallback and room playlist changes refresh every five seconds, keeping pre-service readiness and controls current.

- [x] Phase 135 single-service calendar handoff: musicians can add an individual scheduled room service to a device calendar from its room overview, using the same timed or all-day iCalendar format as calendar exports.

- [x] Phase 136 session review recap: ended session controllers show the prepared song count and number of participants alongside the saved set and review tools.

- [x] Phase 137 session attendance export: ended session recaps can download the people who joined with their room roles and instrument or ministry roles as a CSV file.

- [x] Phase 138 canonical Google OAuth return: production sign-ins always return to praiselyweb.vercel.app while localhost development returns to its local origin.

- [x] Phase 139 attendance status detail: session attendance CSV exports distinguish members present at session end, early departures, and people removed during the session.

- [x] Phase 140 session duration recap: ended-session summaries include the recorded elapsed time alongside set and team participation details.

- [x] Phase 141 session recap sharing: hosts can share or copy a concise post-session recap with service details, set list, participant count, and duration.

- [x] Phase 142 device-specific PWA install help: Android shows Install and uses its native prompt, iOS shows Add to Home Screen, and Messenger in-app links explain how to continue in Chrome or Safari.

- [x] Phase 143 install dialog layering: installation instructions render in a body portal above animated landing content, fit within mobile safe areas, and lock background scrolling while open.

- [x] Phase 144 installed PWA recognition: Android Chrome checks the declared related web app before showing install steps and reports when Praisely is already installed.

- [x] Phase 145 protected organization deletion: the danger zone is at the bottom of organization details, with a yes/no confirmation followed by current account password verification before deletion.

- [x] Phase 146 protected account deactivation: the profile action uses a yes/no confirmation and current password verification before calling the authenticated Supabase function, then signs the user out.

- [x] Phase 147 Super Admin note posts: platform administrators can publish and delete persistent notes, while signed-in regular users receive a dismissible note popup on each login until the admin deletes it.

- [x] Phase 148 Super Admin audit history: successful account suspensions, restorations, and platform note changes are recorded in a service-role-only audit table and shown in the admin console.

- [x] Phase 149 audit review tools: Super Admins can search and filter recent audit events by account or note activity and export the currently loaded results as CSV.

- [x] Phase 150 paginated audit history: Super Admins can page through the complete audit record set, with 50 events per request and CSV export scoped to the current filtered page.

- [x] Phase 151 account access filters: Super Admins can filter the currently loaded account page by active or suspended status, alongside email search.

- [x] Phase 152 account directory sorting: Super Admins can sort the loaded page by newest account, last sign-in, or email, and status counts are labeled as page-scoped.

- [x] Phase 153 organization song sharing: organization managers can search their unshared personal songs, choose one to add, and share it with its existing lyrics and chords through the permission-checked song save RPC.

- [x] Phase 154 organization content scope: room playlist choices and reusable templates include personal/public songs or songs from their matching organization; the database enforces that scope when saved.

- [x] Phase 155 member song sharing: any organization member can select and share a personal song they own; the song remains attributed to its creator and the server validates membership and ownership.

- [x] Phase 156 organization song unsharing: song owners and organization managers can remove a song from the shared library with confirmation; the song remains in its owner’s personal library.

- [x] Phase 157 shared song attribution: organization song listings show the contributing member’s display name and profile image so teams can identify song ownership at a glance.

- [x] Phase 158 organization song search: shared libraries can be searched by title, artist, key, and contributor, with a result count and a clear-search action for larger catalogs.

- [x] Phase 159 organization membership confirmations: leaving an organization or removing a member uses a mobile-friendly confirmation modal that explains organization access and preserves separate room membership.

- [x] Phase 160 organization room access handoff: organization members can request a room with host approval or join immediately when its room setting allows it; declined requests still require manager approval when retried.

- [x] Phase 161 organization room action consistency: the Organization detail page now offers the same request, join, pending, retry, and open-room states as the Rooms page.

- [x] Phase 162 organization request cancellation: members can cancel a pending organization-room access request directly from the Organization page; the room returns to the request or join state.

- [x] Phase 163 organization room access freshness: the Organization page refreshes a member’s room status immediately when their request is created, canceled, approved, or declined through Realtime.

- [x] Phase 164 organization room retry consistency: retrying a declined organization-room request from the Rooms page now goes through the same membership-checked RPC as the Organization page, and open-to-members rooms become active immediately if their access setting changed.

- [x] Phase 165 room request cancellation confirmation: pending room requests can be canceled through a Praisely-styled, mobile-safe confirmation dialog, and the UI reports if the request changed before cancellation completed.

- [x] Phase 166 room member removal confirmation: hosts and authorized co-hosts see a mobile-safe confirmation before removing a room member; confirming removes an active session participant first, then clears room membership.

- [x] Phase 167 room lifecycle confirmations: archiving, leaving, and permanently deleting a room now use the same mobile-safe in-app confirmation flow, show action errors inside the dialog, and preserve playlist/session cleanup behavior.

- [x] Phase 168 playlist template deletion confirmation: deleting a reusable set now uses a mobile-safe confirmation dialog that explains saved room playlists keep their song snapshots; database errors remain visible in the dialog for retry.

- [x] Phase 169 organization room request cancellation confirmation: canceling a pending request from an Organization page now matches the Rooms page dialog and verifies the pending row was actually removed before showing success.

- [x] Phase 170 invitation retry consistency: a declined organization-room request retried from its original invitation page now uses the membership-checked organization access RPC, while private-room retries keep their invitation flow.

- [x] Phase 171 room invitation revocation confirmation: hosts confirm before revoking an active QR/link invitation; the app verifies the link was still active and explains that existing room members keep access.

- [x] Phase 172 shared playlist ownership and cleanup: organization template listings identify the contributing member and profile image; template owners and organization managers can remove a shared template with a confirmation that preserves room playlist snapshots.

- [x] Phase 173 shared template room handoff: organization members can choose an accessible organization room from a shared template and open its playlist editor with that template selected for review and loading.

- [x] Phase 174 playlist template replacement safety: loading a reusable set over an existing playlist draft asks for confirmation, explains that only the editor draft changes until saved, and keeps the confirmation open if loading fails.

- [x] Phase 175 live session confirmations: ending a session, removing or restoring a participant, and leaving a session use Praisely-styled mobile confirmations with clear effects and visible action errors.

- [x] Phase 176 live session request decline safety: declining a pending room join request requires confirmation and checks that the request remains pending; network and stale-request errors remain visible for the host.

- [x] Phase 177 song removal confirmation: moving a song out of the active library requires confirmation, explains it can be restored from Recently Deleted, and verifies the song was still active before moving it.

- [x] Phase 178 song-library sorting: active and recently deleted songs can be sorted by most recently updated, title, or artist while search, favorite, key, and genre filters remain in place.

- [x] Phase 179 song section removal safety: deleting a lyric section asks for confirmation, names the section, explains the draft/save behavior, and uses a mobile-safe Praisely dialog.

- [x] Phase 180 song library scope: members can separate personal songs from organization-shared songs while retaining search, key, genre, favorite, and sorting controls.

- [x] Phase 181 room playlist removal safety: removing a song from a prepared set asks for confirmation, clarifies that the original library song stays untouched, and notes that the saved room set changes only after the draft is saved.

- [x] Phase 182 room playlist add feedback: library song adds show per-song loading, prevent repeat taps during snapshot retrieval, report successful additions, and surface thrown request failures.

- [x] Phase 183 reliable room playlist saving: network exceptions clear save progress, and edits made while a database save is in flight remain as a local recovery draft instead of being cleared with the saved snapshot.

- [x] Phase 184 create songs from playlist preparation: a room playlist can open the song editor with room and organization context, then return to the saved song filtered in the library for explicit addition to the prepared set.

- [x] Phase 185 playlist duplicate awareness: library choices show how many times a song is already in the prepared set while keeping repeated songs available for intentional set programming.

- [x] Phase 186 unsaved room playlist exit safety: Done and back links ask before leaving a changed playlist, explain that sessions use the last room-saved set, and keep the local draft before returning to the room.

- [x] Phase 187 live-session handoff clarity: room members who cannot lead see why the host must start the session, and a host without a saved playlist sees what to do before the start action becomes available.

- [x] Phase 188 room readiness Realtime: saved playlist updates refresh the room overview immediately when Realtime is connected, with five-second polling retained only as a connection fallback.

- [x] Phase 189 room playlist Realtime publication: migration `202612270048_broadcast_room_playlist_updates.sql` adds `room_songs` to the Supabase Realtime publication so room overview playlist updates can arrive immediately.

- [x] Phase 190 live-session private note recovery: private song cue loads and saves report request failures, and a thrown save request always clears its loading state while preserving the user's text for retry.

- [x] Phase 191 live presentation control recovery: thrown slide-change and end-session requests clear the pending state, roll back optimistic slide display on failure, and show an actionable error instead of leaving controls stuck.

- [x] Phase 192 session template save recovery: saving a finished live set as a personal template catches thrown requests, keeps the set in the session, and always restores the save button after failure.

- [x] Phase 193 room setup recovery: room creation, service details, archive/restore, and room settings now catch thrown database requests and clear their pending state while keeping failed edits available for retry.

- [x] Phase 194 invitation page recovery: room invitation permissions and history requests report thrown failures and always clear page loading, including the refresh after creating or revoking a link.

- [x] Phase 195 invitation recipient recovery: recipients can retry a temporarily failed invitation check without reloading, and optional service schedule lookups no longer turn a successful join into an error screen.

- [x] Phase 196 compact room management: Room Settings and Room Activity are collapsed by default into accessible expandable cards, keeping room details and session history available on demand.

- [x] Phase 197 compact organization overview: Shared song library and Organization members are collapsed into expandable cards with current item counts, while organization rooms and existing actions remain accessible.

- [x] Phase 198 saved-song transposition: each saved song detail view can transpose every section to a selected major or minor key with sharp/flat-aware chord spelling, while preserving the original saved key and chord chart.

- [x] Phase 199 plain chord-row support: chord-only lines above lyrics (including spaced chord positions) are recognized and transposed alongside inline ChordPro tags across saved-song, editor, playlist, and live previews.

- [x] Phase 200 saved per-user song transpositions: members can save a preferred key for each song without changing the shared chart, and adding that song to a room playlist applies the saved key to its snapshot automatically. Migration `202612270049_user_song_transpositions.sql` creates the private preference table and RLS policies.

- [x] Phase 201 lyrics-only projector: projector audience view hides chord symbols, while the host session and normal member displays retain their chord visibility settings.

- [x] Phase 202 projector responsive canvas: projector slides use viewport-aware typography and spacing across wide, short, landscape, portrait, and fullscreen screens, with long lyric slides contained in a scrollable stage.

- [x] Phase 203 room key confirmation: the room playlist library displays each song's saved personal target key before adding it, so hosts can verify the key that will be applied to the room snapshot.

- [x] Phase 204 set-key visibility: room playlist previews show the prepared key even when an artist is listed, and live member displays call the room snapshot key the set key so saved transpositions are labeled accurately.

- [x] Phase 205 playlist key context: each prepared playlist item displays its source chart key and the current set key beside the key selector, so hosts can confirm how far the arrangement has moved.


- [x] Phase 206 saved-key library visibility: each song row shows its saved personal target key beside its original chart key, and transposition preference changes refresh the library in real time. Apply migration 202612270050_broadcast_song_transposition_updates.sql after migration 049 to enable cross-tab/device broadcasts.

- [x] Phase 207 save key from playlist: a playlist item can save its selected set key as the user's preference for future sets; returning an item to its source key clears that saved preference.

- [x] Phase 208 compact phone controls: playlist key and save controls wrap into two tidy rows on narrow phones, preserving reachable touch targets without squeezing song names off-screen.

- [x] Phase 209 live room key preferences: an open playlist refreshes saved personal keys from Supabase broadcasts without reloading or overwriting its unsaved set draft.

- [x] Phase 210 host next-slide key preview: the host's upcoming slide card shows the prepared set key without repeating artist details; member and projector lyrics layouts keep their existing key presentation.

- [x] Phase 211 live set-list keys: the host's full session queue labels the prepared key for each song, keeping all upcoming song keys visible while advancing through the set.

- [x] Phase 212 missing-key guidance: room and playlist previews identify songs without an original key and explain that setting one is required for transposition; sessions remain usable for songs that do not need transposition.

- [x] Phase 213 playlist key repair loop: hosts can open a missing-key song directly from the set editor, preserve their local playlist draft, and return to a refreshed snapshot with its current sections and key.

- [x] Phase 214 live missing-key alerts: host current/next slide cards and the full set list show an amber key-not-set marker when a prepared song has no original key, without exposing key details on the audience projector.

- [x] Phase 215 permission-aware key repair: missing-key playlist rows offer direct song editing only to the song owner or authorized organization editors; other playlist managers are directed to ask the song owner.

- [x] Phase 216 saved-key filtering: Song Library key options include personal saved target keys, and selecting one finds songs whose original chart key or saved preference matches it.

- [x] Phase 217 live song-detail preferences: an open song detail refreshes saved key preferences across tabs/devices while keeping a locally previewed unsaved key selection intact.

- [x] Phase 218 Supabase migration guide: supabase/README.md gives the ordered SQL Editor steps for migrations 049 and 050 and avoids re-running the non-idempotent table creation.

- [x] Phase 219 account recovery resilience: password-reset email and password-update requests now recover from network exceptions, show a retryable error, and always clear their loading state.

- [x] Phase 220 landing page product guidance: a host/musician/projector comparison and practical FAQs explain key preferences, projection behavior, installation steps, room sharing, and internet requirements.

- [x] Phase 221 landing metadata: the public page now has a descriptive title, canonical Praisely URL, app icon links, and Open Graph/Twitter metadata for consistent shared-link previews.

- [x] Phase 222 expired reset recovery: expired or missing password-reset sessions now include a direct link to request another email, preserving any safe next destination.

- [x] Phase 223 email-confirmation resilience: Gmail confirmation links now turn unexpected network exceptions into a readable confirmation error instead of leaving the page stuck on its loading state.

- [x] Phase 224 registration resilience: account creation and confirmation-email resend now handle network exceptions and always clear their pending state so users can retry.

- [x] Phase 225 login resilience: email sign-in, confirmation resend, and Google OAuth surface unexpected network failures and clear pending states; successful email sign-in retains its full portal animation before navigation.

- [x] Phase 226 first-run dashboard guide: new accounts with no songs or owned rooms see a three-step path to add a song, prepare a room, and invite the team, with phone-friendly cards.

- [x] Phase 227 adaptive setup checklist: dashboard onboarding tracks songbook, room, playlist, and team invitation separately, stays visible until all four are ready, and routes each step to the next relevant screen.

- [x] Phase 228 checklist destination accuracy: the prepared-set step opens a room that already has a playlist when one exists, while the invite step can still target the room needing setup.

- [x] Phase 229 active-session home access: the dashboard surfaces live and paused sessions with direct host/member links so the current presentation is easy to rejoin.

- [x] Phase 230 live dashboard refresh: Home reacts to session state and the signed-in user's join/leave updates, with a five-second fallback poll when realtime cannot connect. Migration 051 publishes session membership changes.

- [x] Phase 231 steady dashboard refresh: session broadcasts no longer clear the existing setup checklist or active-session cards while refreshed workspace data is loading.

- [x] Phase 232 live-session card spacing: title, live status, room detail, and arrow use explicit grid positions so they do not collide on narrow dashboard cards.

- [x] Phase 233 invitation continuity after email confirmation: login links from success, expired/error, and instruction states preserve the validated invitation destination through the signup handoff.

- [x] Phase 234 public search discovery: added a Praisely sitemap for the landing, terms, and privacy pages, plus crawler rules excluding private workspaces, auth, invitation, and scan routes.

- [x] Phase 235 PWA manifest polish: the installed app now uses the Praisely casing, a workflow-focused description, music/productivity categories, and launcher shortcuts to Songs, Rooms, and Sessions.

- [x] Phase 236 Android maskable app icon: the PWA manifest now uses a dedicated full-bleed 512px PNG launcher icon for Android masks, while the standard rounded PNG and iOS touch icon remain unchanged.

- [x] Phase 237 dashboard checklist rendering: removed a literal newline escape left between the live-session card and first-run setup guide so it no longer appears as stray dashboard text.

- [x] Phase 238 setup checklist room routing: the playlist preparation step now opens the room selected for that step, even when the invite step targets a different room.

- [x] Phase 239 Your Worship Flow playlist routing: reopening a completed playlist step now takes the user to a room with a saved set; an incomplete step still opens a room that needs preparation.

- [x] Phase 240 setup guide completion copy: the completed room step now reads “Room ready” instead of asking users to create another room.

- [x] Phase 241 worship-flow dialog accessibility: keyboard focus is contained while the modal is open, Escape closes it, and closing returns focus to its launcher.

- [x] Phase 242 playlist key fallback messaging: adding a song reports the missing transposition migration only for missing-table errors; connection and permission failures now show their actual cause.

- [x] Phase 243 song editor save recovery: thrown save requests now show a retryable error and always clear the saving state, preserving the local draft on failure.

- [x] Phase 244 song editor load recovery: thrown song or section requests now clear the loading state and show the connection error; organization membership lookup errors are surfaced instead of being misreported as missing edit access.

- [x] Phase 245 song library resilience: thrown library refreshes and restore requests now recover cleanly, stale refresh responses are ignored, and saved-key lookup problems no longer hide the song list.

- [x] Phase 246 song detail resilience: song details now recover from thrown requests, preserve the displayed preferred key during transient lookup errors, and favorite/duplicate actions always clear their pending state.

- [x] Phase 247 room playlist loading resilience: playlist loading ignores stale responses, clears its spinner after thrown requests, and offers an in-page retry for connection failures without discarding local set drafts.

- [x] Phase 248 playlist exit draft flush: room playlist edits are synchronously written to the local recovery draft when the browser hides or unloads the page, covering Back navigation and mobile app suspension before the debounce completes.

- [x] Phase 249 session history recovery: session history now catches thrown requests, ignores stale responses, clears loading reliably, and provides an in-page retry when session links cannot be loaded.

- [x] Phase 250 live-session approval race recovery: if another host approves or declines a join request first, the session panel refreshes the member list and reports that the request was already handled.

- [x] Phase 251 room invitation continuity: late responses from an old invitation no longer overwrite the currently opened invite, and declined-request retries now reconcile with the server’s active/pending status.

- [x] Phase 252 pending invitation clarity: the join-request page now shows a waiting state instead of a perpetual spinner and provides a manual approval-status check alongside realtime updates.

- [x] Phase 253 room member list resilience: thrown profile lookups no longer hide membership data, stale room loads are ignored, load errors can be retried in place, and already-handled approvals refresh cleanly.

- [x] Phase 254 room list resilience: rooms and membership statuses load in parallel, stale responses are ignored, thrown requests clear loading, and organization-room join actions recover without a stuck button.

- [x] Phase 255 archive browsing recovery: archived room loads now recover from thrown requests, clear loading reliably, and can be retried in place.

- [x] Phase 256 organization loading resilience: organization lists and detail pages now recover from thrown requests, ignore stale responses, retain core member/song data when profile lookup fails, and provide retry actions.

- [x] Phase 257 organization member management resilience: member loads ignore stale refreshes, preserve membership rows when profile lookup fails, and provide retryable load errors; add, role change, remove, and leave actions now recover from thrown requests and clear pending states reliably.

- [x] Phase 258 reusable playlist template resilience: template list refresh, apply, duplicate, and save now catch network exceptions, show retryable errors, and always clear busy states; failed template loads leave the room’s current draft intact.

- [x] Phase 259 organization logo upload RLS repair: added an idempotent Supabase migration that rebuilds the organization logo bucket and owner/manager storage policies; upload exceptions now clear the spinner and point to the exact migration when Supabase reports an RLS/storage setup error.

- [x] Phase 260 music equalizer loading feedback: the shared loading indicator now uses staggered Praisely equalizer bars across page loads and pending actions, with a static rendering for reduced-motion preferences.

- [x] Phase 261 mobile live set-list access: hosts and members can open the live session set list from the session heading in a phone-sized bottom sheet, with a sticky heading, backdrop and Escape dismissal; desktop retains its sidebar layout.

- [x] Phase 262 projector lyric composition: projector slides now center the song title and lyric block in the usable canvas, center each chord/lyric line together, and scale spacing and typography for short, tall, and mobile displays.

- [x] Phase 263 live-session mobile header separation: projector and set-list actions now stay in a contained wrapping row with explicit spacing before the slide preview, preventing the actions from colliding visually with the song card on narrow screens.

- [x] Phase 264 live-session preview cleanup: removed the upcoming-slide card and its unused rendering logic/styles so the host view focuses on the current slide and leaves more room for navigation controls.

- [x] Phase 265 host full-screen controls: added a header-free full-screen session overlay with current lyrics/chords, previous/pause/next/stop controls, an exit action, and an in-view set list with direct song/section navigation.

- [x] Phase 266 tablet/laptop landscape layout: added isolated landscape breakpoints above 700px for landing/auth, workspace, song editing, rooms, organizations, settings, sessions, projector, and admin layouts; tablet and laptop widths receive tailored content grids and spacing without activating on mobile widths.

- [x] Phase 267 landscape main navigation: restored the root shared section navigation above phone widths as a centered landscape dock, preserving its existing route links and active states while reserving content space and avoiding the projector display.

- [x] Phase 268 cookie transparency: added a public Cookie Policy and a first-visit consent banner with accept-all, essential-only, and configurable optional preferences. Current policy accurately states that analytics and advertising integrations are not enabled.

- [x] Phase 269 route recovery: replaced the unfinished unknown-route foundation screen with a helpful not-found page linking back to the main workspace areas; added the Cookie Policy to the public sitemap.

- [x] Phase 270 in-app privacy controls: added direct Data Privacy Policy, Cookie Policy, and cookie-settings controls to user Settings so consent can be reviewed or changed without returning to the landing page.

- [x] Phase 271 settings privacy access: users can now open the Cookie Policy, Data Privacy Policy, and consent preferences directly from their signed-in Settings page.

- [x] Phase 272 authentication surge messaging: password and Google sign-in, registration, email resend/verification, and password recovery now translate Supabase 429/rate-limit responses into a consistent retry message.

- [x] Phase 273 settings request recovery: personal and device preference loads now leave their loading states after thrown network errors, and saves always clear pending states while showing a retryable in-page error.

- [x] Phase 274 settings request consolidation: the Settings screen now reads display and device preferences together, removing a duplicate Supabase query and reducing initial settings load work.

- [x] Phase 275 profile request recovery: profile reads, profile/password saves, and photo uploads now recover from thrown network errors and always release pending controls; successful profile image storage is reported separately if the profile update fails.

- [x] Phase 276 calendar resilience: service calendar reads and room scheduling recover from thrown requests, room membership realtime updates are scoped to the signed-in user, update bursts are coalesced, and fallback refreshes are visibility-aware and jittered.

- [x] Phase 277 calendar retry path: service-calendar load errors now include a direct retry action that reloads the current month without changing the selected date or leaving the page.

- [x] Phase 278 live-session access polling: connected participants now rely on the existing realtime membership broadcasts; the fallback access check runs every 15 seconds only while the tab is visible and the browser is online, reducing repeated Supabase reads during a busy service.

- [x] Phase 279 live-session reconnect backoff: presentation-state fallback checks now use jittered 2.5-to-30-second backoff while Realtime reconnects, skip reads in hidden tabs, and continue safely after transient request failures.

- [x] Phase 280 presentation refresh recovery: broadcast-triggered and fallback presentation reads now absorb transient network exceptions and leave the latest rendered slide intact for the next successful update.

- [x] Phase 281 duplicate departure broadcast cleanup: added an idempotent Supabase migration that removes the legacy session departure trigger, preventing duplicate member-left broadcasts and redundant live-display refreshes.

- [x] Phase 282 auth bootstrap recovery: Supabase session restoration now settles the app into a signed-out state after unexpected initialization errors, and a newer auth event cannot be overwritten by a late session restore response.

- [x] Phase 283 targeted live membership refresh: participant join/departure broadcasts now refresh only session members and their profile labels instead of reloading room, playlist, presentation, and membership data on every connected display.

- [x] Phase 284 workspace load recovery: dashboard initial data, setup metrics, upcoming services, recent sessions, and favorites now catch thrown network failures; a visible retry action restarts the Home load without trapping the user on a spinner.

- [x] Phase 285 dashboard live-update isolation: room-session and participant events now refresh only the live-session activity data instead of rerunning the full Home dashboard query set; repeated session entries are replaced cleanly in recent activity.

- [x] Phase 286 room-list update scope: room membership Realtime events are filtered to the signed-in user and coalesced; if Realtime is unavailable, the list refreshes with a jittered 30-to-45-second visible-tab fallback instead of polling every five seconds.

- [x] Phase 287 room detail recovery: initial room, playlist, membership, and active-session loading now catches thrown network errors, ignores stale responses when switching rooms, treats member profile lookups as optional, and offers a retry action if the room fails to open.

- [x] Phase 288 room detail update efficiency: collapsed Room Settings and Room Activity panels mount only when opened; membership, playlist, and active-session updates are coalesced, and fallback reads use a jittered 30-to-45-second visible-tab cadence instead of five seconds.

- [x] Phase 289 room session history resilience: the expanded activity panel now catches thrown reads, coalesces burst updates, backs off to a jittered 30-to-45-second visible-tab fallback, and offers a retry action when history cannot load.

- [x] Phase 290 song library update efficiency: song library and song detail Realtime bursts are coalesced, favorite/key events are scoped to the signed-in user, and fallback reads back off to a jittered 30-to-45-second cadence while the page is visible.

- [x] Phase 291 room invitation status resilience: pending access requests now listen for the signed-in member's changes and update promptly; network fallback checks are jittered, visibility-aware, and recover after temporary read failures. Active-session cards on invitation pages use the same lighter fallback approach.

- [x] Phase 292 room member management refresh: member list changes are coalesced and stay room-scoped; the fallback refresh uses a jittered 30-to-45-second cadence only while the management page is visible.

- [x] Phase 293 session activity refresh: session history and live approval panels coalesce Realtime changes and use visible-tab 30-to-45-second fallback refreshes instead of five-second polling.

- [x] Phase 294 organization update efficiency: organization list/member events are scoped to the signed-in user or organization, burst refreshes are coalesced, and fallback refreshes use a jittered 30-to-45-second visible-tab cadence.

- [x] Phase 295 room playlist transpose refresh: saved key preferences load immediately and update from coalesced Realtime events; fallback reads now use a jittered 30-to-45-second visible and online cadence instead of five-second polling, while retaining the last successful keys through transient errors.

- [x] Phase 296 live participant reconnect load: membership access is checked immediately when a participant loses Realtime, then retried on a jittered 20-to-35-second cadence only while visible and online; offline clients wait for connectivity instead of polling.

- [x] Phase 297 PWA update check efficiency: service-worker update checks are skipped while the app is hidden or offline, de-duplicated during overlapping focus/online events, and jittered across visible clients; returning to the app still triggers an immediate check.

- [x] Phase 298 song editor background draft safety: song details, section names, and lyrics/chords autosave locally after a short debounce, and drafts flush immediately on app blur, backgrounding, or page hide so switching apps to copy material does not discard recent edits.

- [x] Phase 299 immediate song editor draft writes: section and field edits now update the latest draft snapshot synchronously and persist it during the input event, including newly added empty sections; background lifecycle flushes read that same current snapshot to avoid stale React state on mobile app switches.

- [x] Phase 300 mobile resume draft recovery: when the song editor regains focus, returns from the background, or is restored from browser page cache, it reloads the latest device draft into the section list and chord/lyric fields so suspended mobile pages recover their work.

- [x] Phase 301 mobile paste durability: song editing waits for draft hydration before becoming interactive, and a native capture-phase input listener serializes the live section DOM on every lyrics/chords input event. This preserves pasted text even if mobile backgrounding happens before React effects or controlled-state updates settle.

- [x] Phase 302 pre-resume song draft hardening: editor recovery now waits for the current account and saved draft to hydrate before showing editable fields; lyrics/chords DOM input is captured synchronously before React handlers, then the latest local draft is reloaded on focus, page restore, and foreground return.

- [x] Phase 303 PWA foreground refresh check: returning to the app checks for a service-worker update without interrupting the current screen.

- [x] Phase 304 manual installed-app updates: a detected service-worker update waits for the user to press Update now; backgrounding or resuming the app does not automatically reload it.

- [x] Phase 305 redundant mobile song drafts: every immediate draft write is copied to both localStorage and sessionStorage, and restore selects the newest valid copy on startup and foreground return. A successful database save clears both copies; failure of either browser store no longer blocks the other.

- [x] Phase 306 song editor continuity: update prompts remain user-controlled so background app switching cannot trigger a service-worker-driven editor reload; the current song draft remains saved independently in localStorage and sessionStorage.

- [x] Phase 307 mobile editor resume position: adding or restoring sections scrolls the final section into view, so a mobile browser restoring the app does not leave the user at the top of a long editor and make the unsaved section appear missing.

- [x] Phase 308 mobile background DOM flush: page hide, before-unload, browser freeze, and visibility-hidden handlers now read the live section inputs and textareas directly before writing both draft stores, capturing pasted content even when React state has not committed yet.

- [x] Phase 309 song editor save-state clarity: the footer now distinguishes a locally saved draft from a published song, including for existing-song edits, and tells the user to tap Save song to publish changes.

- [x] Phase 310 song draft workspace scope: unsaved new songs now get separate device drafts for each room and organization context, preventing a song started from one workspace from overwriting another; prior general drafts are migrated into the current context on recovery.

- [x] Phase 311 song draft storage feedback: storage access itself is now guarded before reads and writes, and the editor clearly warns if neither local nor session storage can keep an unsaved draft.

- [x] Phase 312 live display auto-scroll: scrolling now uses elapsed-time animation frames at the configured pixel-per-second speed and pauses while the page is hidden, replacing the fixed 100 ms timer.

- [x] Phase 313 live slide tap queue: rapid Next/Previous actions during an in-flight presentation write now retain the latest requested slide and send it after the current revision resolves, avoiding dropped taps and overlapping database mutations.
