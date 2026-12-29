# PRAISELY Supabase setup

These SQL files are ordered. Apply them once to a new Supabase project using **Supabase Dashboard → SQL Editor → New query**.

## Copy and paste steps

1. Open `migrations/202612270001_core_schema.sql`, copy the entire file, paste it into a new SQL Editor query, and click **Run**. This creates the PRAISELY tables, indexes, timestamp trigger, and profile creation trigger.
2. After step 1 succeeds, open `migrations/202612270002_row_level_security.sql`, copy the entire file into a new query, and click **Run**. This enables Row Level Security and installs the access policies.
3. Open `migrations/202612270003_profile_signup_metadata.sql`, copy the whole file into a third new query, and click **Run**. This ensures registrations also save the instrument/ministry role into the profile. It is safe to run after the first migration too.
4. Open `migrations/202612270004_save_song_with_sections.sql`, paste it as a fourth query, and run it. This adds an authenticated, atomic save operation for song details and ordered sections.
5. Open `migrations/202612270005_song_favorites.sql`, paste it as a fifth query, and run it to enable private per-user favorites.
6. Open `migrations/202612270006_save_room_playlist.sql`, paste it as a sixth query, and run it. This adds the authorized atomic room-playlist snapshot operation.
7. Open `migrations/202612270007_live_sessions_and_realtime.sql`, paste it as a seventh query, and run it. This adds atomic session start/navigation/end functions and private Realtime broadcasts.
8. Open `migrations/202612270008_organization_sharing.sql`, paste it as the eighth query, and run it. This enables shared organization songs and playlists and tightens organization and room role changes.
9. Open `migrations/202612270009_display_device_preferences.sql`, paste it as the ninth query, and run it. This stores each member’s screen wake and orientation preference.
10. Open `migrations/202612270010_saved_playlist_templates.sql`, paste it as the tenth query, and run it. This adds personal and organization playlist templates with saved song snapshots.
11. Open `migrations/202612270011_room_service_dates.sql`, paste it as the eleventh query, and run it. This adds optional service dates to worship rooms.
12. Open `migrations/202612270012_cohost_permissions.sql`, paste it into a twelfth new query, and run it. This adds configurable co-host capabilities and enforces them in database policies and session operations.
13. Open `migrations/202612270013_room_archiving.sql`, paste it into a thirteenth new query, and run it. This makes archiving reversible and prevents archiving or starting sessions in an invalid state.
14. Open `migrations/202612270014_leave_live_session.sql`, paste it into a fourteenth new query, and run it. This lets participants leave a session and broadcasts the departure to the host.
15. Open `migrations/202612270015_remove_live_participant.sql`, paste it into a fifteenth new query, and run it. This lets authorized room managers remove a participant from a live session.
16. Open `migrations/202612270016_room_invitation_expiry_default.sql`, paste it into a sixteenth new query, and run it. This adds a room-level default expiry for new QR invitations.
17. Open `migrations/202612270017_rejoin_live_session.sql`, paste it into a seventeenth new query, and run it. This records why a participant left and permits active room members to rejoin if they left voluntarily.
18. Open `migrations/202612270018_profile_images.sql`, paste it into an eighteenth new query, and run it. This creates the public profile image bucket and limits uploads, replacements, and deletes to each user’s own folder. It accepts common formats including iPhone HEIC/HEIF photos.
19. Open `migrations/202612270019_organization_logos.sql`, paste it into a nineteenth new query, and run it. This creates public logo URLs while restricting uploads, replacements, and deletes to organization managers. It accepts common image formats including iPhone HEIC/HEIF photos.
20. Open `migrations/202612270020_session_member_join_broadcast.sql`, paste it into a twentieth new query, and run it. This broadcasts participant joins and rejoins so the live session participant list refreshes immediately.
21. Open `migrations/202612270021_restore_session_participant.sql`, paste it into a twenty-first new query, and run it. This lets authorized room managers restore active room members they removed from a live session.
22. Open `migrations/202612270022_pending_room_requester_profiles.sql`, paste it into a twenty-second new query, and run it. This lets room managers see a pending requester’s display name and instrument role when reviewing access.
23. Open `migrations/202612270023_pending_request_room_visibility.sql`, paste it into a twenty-third new query, and run it. This lets requesters see the room name and pending or declined status in their Rooms list.
24. Open `migrations/202612270024_secure_song_save.sql`, paste it into a twenty-fourth new query, and run it. This fixes song saves rejected by table-level RLS while checking the signed-in owner and organization permissions inside the atomic save operation.
25. Open `migrations/202612270025_create_room_with_host.sql`, paste it into a twenty-fifth new query, and run it. This creates a room and its host membership together after checking the signed-in user and organization permissions.
26. Open `migrations/202612270026_create_organization_with_owner.sql`, paste it into a twenty-sixth new query, and run it. This creates an organization and its owner membership together.
27. Open `migrations/202612270027_approve_member_during_live_session.sql`, paste it into a twenty-seventh new query, and run it. This approves a room request and adds the new member to an active session in one operation.
28. Open `migrations/202612270028_snapshot_session_playlist.sql`, paste it into a twenty-eighth new query, and run it. This captures the prepared songs when a session starts, so later playlist edits do not change that session’s review view.
29. Open `migrations/202612270029_read_deleted_songs_for_restore.sql`, paste it into a twenty-ninth new query, and run it. This lets song owners and organization managers find soft-deleted songs in the library recovery tab.
30. Open `migrations/202612270030_add_room_service_details.sql`, paste it into a thirtieth new query, and run it. This adds optional service time and location fields and a secure room creation operation that saves them atomically.
31. Open `migrations/202612270031_snapshot_session_service_details.sql`, paste it into a thirty-first new query, and run it. This captures the room date, time, and location when a session begins so its archive keeps the original service context.
32. In Supabase **Project Settings → API**, copy the project URL and the publishable/anon key into `.env`. Never use the service-role key in browser code.
33. In **Authentication > URL Configuration**, set the production **Site URL** to `https://praiselyweb.vercel.app`. Add `https://praiselyweb.vercel.app/**` and `http://localhost:5173/**` to the allowed redirect URLs. Google sign-in on production returns to `https://praiselyweb.vercel.app/login`, including when sign-in begins from a preview or legacy Praisely host; local development returns to its localhost origin. Keep the production URL and `http://localhost:5173/**` in the allowed redirect list.
34. To enable **Continue with Google**, configure Google under Supabase **Authentication > Sign In / Providers** with your Google OAuth client ID and secret. In Google Cloud, keep the authorized redirect URI set to the callback URL shown by Supabase (`https://<project-ref>.supabase.co/auth/v1/callback`). This is separate from the app redirect URL above.

Run the files in numeric order. The migration files are also suitable for later Supabase CLI use. Do not paste multiple files into a single query before the preceding file has succeeded.

For Super Admin published notes, first apply all missing migrations through 041, then open `migrations/202612270042_platform_notes.sql`, paste the entire file into a new SQL Editor query, and run it. This creates the protected note storage required by the Note Post panel. After migration 042 succeeds, deploy the updated `platform-admin` function. Super Admins can publish and delete notes from `/admin`; authenticated regular users can read published notes through the function but cannot create, edit, or delete them. Closing a user notice hides it for that login only. It appears again after their next sign-in unless a Super Admin deletes it.

For the Super Admin audit history, apply `migrations/202612270043_platform_admin_audit.sql` after migration 042 succeeds, then deploy the updated `platform-admin` function. The function records successful suspensions, restorations, note publications, and note deletions. Only the service role can read or write the audit table. The console pages through 50 events at a time and lets Super Admins search, filter by event type, and export the current filtered page as CSV.

For organization song sharing in room playlists and reusable templates, after migrations through 043 have succeeded, open `migrations/202612270044_room_playlist_song_scope.sql`, paste the entire file into a new SQL Editor query, and run it. This limits playlists and templates to the current user’s personal songs, public songs, and songs shared with the matching organization; the database enforces the same rule when they are saved.

To let every organization member share their own personal-library songs, open `migrations/202612270045_member_song_sharing.sql` after migration 044, paste the complete file into a new SQL Editor query, and run it. The song stays owned by the member who created it. The database verifies both organization membership and song ownership before sharing.

To let song owners or organization managers remove a shared song without deleting it, open `migrations/202612270046_unshare_organization_song.sql` after migration 045, paste the complete file into a new SQL Editor query, and run it. The song returns to its owner’s personal library.

To let organization members request or join organization rooms according to each room’s approval setting, open `migrations/202612270047_request_organization_room_access.sql` after migration 046, paste the complete file into a new SQL Editor query, and run it. Rooms requiring approval create a pending request; rooms open to organization members grant room membership. A declined request always returns to the manager approval queue.

Migration 007 creates a policy on Supabase-managed `realtime.messages`. RLS is already enabled on that table, so the migration intentionally does not run `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` against it. Migration 015 limits private session broadcasts to active session participants. Migration 017 lets active room members rejoin after leaving voluntarily, while a manager-removed participant must contact the host. Migration 016 sets a default invitation expiry; hosts can still choose a different duration for an individual invitation.

After the migrations and after you have registered a development account, you can optionally run `seed.sql`. First replace its example email with your own confirmed account email. The seed is for development only and adds an empty demo song with no copied lyrics.

## Deploy Edge Functions

QR links are created and accepted by authenticated Supabase Edge Functions. The raw invitation token is returned only when a host creates a link; the database stores its SHA-256 hash. Keep `SUPABASE_SERVICE_ROLE_KEY` in the function environment only.

With the Supabase CLI linked to your project, deploy both functions:

```sh
supabase functions deploy create-room-invitation
supabase functions deploy accept-room-invitation
supabase functions deploy platform-admin
supabase functions deploy deactivate-account
```

The hosted Edge Function environment provides the project URL and server keys. If those variables are not present in your project, configure them as function secrets in the Supabase dashboard. Do not add the service-role key to `.env` or the browser app.

## Initialize a platform administrator

The `/admin` screen is available only to an account whose Supabase Auth `app_metadata.platform_role` is `super_admin`. Deploy `platform-admin` first. Then, in Supabase SQL Editor, replace the example email below with the exact email of your confirmed administrator account and run this once:

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"platform_role":"super_admin"}'::jsonb
where lower(email) = lower('your-confirmed-email@example.com');
```

Sign out and sign back in so Supabase issues a token with the new role. The platform admin screen can list users and suspend or restore regular account sign-in. It cannot suspend itself or another platform administrator; manage platform admin accounts directly in Supabase.

Deploy `deactivate-account` to let regular users suspend their own sign-in from Profile. A platform administrator can restore their account from `/admin`.

## What is included

The first migration creates profiles, organizations and memberships, songs and sections, rooms and memberships, immutable room-song snapshots, sessions and session members, presentation state, invitation token hashes, member preferences, private notes, and activity logs. Migration 010 adds personal and organization playlist templates with their own immutable song snapshots.

The second migration enables RLS on every app table and adds membership-based policies. Migrations 004–008 add validated database operations for song and room playlist updates, session navigation, and organization sharing. Migration 009 adds member display device preferences. Migration 010 adds authorized personal and organization playlist templates. Migration 011 adds room service dates. Migration 012 adds per-co-host capabilities for playlist editing, invitations, member management, session control, and session ending. Migration 013 adds reversible room archiving and prevents session start on archived rooms. Migration 014 adds authorized participant departures and broadcasts them to the host. Migration 027 approves room requests atomically and adds newly approved members to an active session. Migration 028 snapshots the prepared playlist so later room edits do not alter a session review. Migration 029 lets song owners and organization managers read deleted songs for recovery. Migration 030 adds optional room service times and locations, and creates rooms with schedule details in one authorized operation. Migration 031 snapshots those details when each session starts. Direct client writes to presentation state are not granted by policy.

## Notes

- A new Supabase Auth user gets a `profiles` row automatically. `full_name` and `display_name` are read from sign-up metadata when supplied.
- Store only a cryptographic hash in `room_invitations.token_hash`; generate and validate raw invitation tokens in a trusted server-side function.
- `room_songs.snapshot` stores the prepared song content so later library edits do not alter an existing playlist.
- Realtime synchronization and invitations need the Edge Functions and private broadcast policies configured in the later setup steps. Organization membership and room membership remain separate permissions.

Migration 032 broadcasts session member departures so participant displays and host counts update immediately when someone leaves or is removed.

Migration 033 adds a per-member auto-scroll speed from 10 to 80 pixels per second, defaulting to 25.


Migration 034 serializes playlist saves and session starts on the room row. Concurrent starts return the already active session, and a playlist save cannot overlap a session snapshot. Run it after migration 033.


Migration 034 also adds room_sessions to the Supabase Realtime publication when it is not already present, enabling immediate active-session status updates on room pages.


Migration 035 adds room_memberships to the Supabase Realtime publication so invitees and room managers see request, approval, and removal updates immediately. Run it after migration 034.


Migration 036 adds organization_members to the Supabase Realtime publication so organization lists, details, and member management reflect membership and role changes immediately.


Migration 037 publishes organization metadata, shared songs, organization rooms, and shared playlist templates so organization detail pages update while open.


Migration 038 adds song_favorites to the Realtime publication so open song libraries refresh favorites made on another device.


Migration 039 adds song_sections to the Supabase Realtime publication so open song details reflect lyric, chord, section-order, and section-name edits immediately.

Migration 040 lets a requester change their own declined room request back to pending. It does not grant room access; a room manager must still approve the request.
Run migration 040 after migration 039.
