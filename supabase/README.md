# Supabase setup for saved song keys

Run these migrations in the Supabase Dashboard for the Praisely project.

1. Open **SQL Editor** and create a new query.
2. Check **Table Editor** for `public.song_transpositions`.
   - If the table does not exist, open `migrations/202612270049_user_song_transpositions.sql`, copy the entire file into the SQL Editor, and run it.
   - If the table already exists, migration 049 has already been applied. Do not run it again because it creates the table.
3. Create another SQL Editor query. Copy all of `migrations/202612270050_broadcast_song_transposition_updates.sql` into it and run it. This adds saved-key changes to Supabase Realtime and is safe to run again.
4. Run `migrations/202612270051_broadcast_session_membership_updates.sql` in a separate SQL Editor query. It adds session joins and departures to Supabase Realtime so the Home dashboard can keep its active-session cards current.
5. Confirm that `song_transpositions` and `room_session_members` appear in Table Editor. The app uses row-level security so signed-in users can manage only their own key preferences and receive their own session membership updates.
6. If organization logo uploads show an RLS error, run `migrations/202612270052_repair_organization_logo_storage_policies.sql` in a new SQL Editor query. It recreates the public logo bucket and its owner/manager upload, update, and delete policies safely.
7. Run `migrations/202612270053_remove_duplicate_session_departure_broadcast.sql` in a new SQL Editor query. It removes the legacy session departure trigger that can duplicate Realtime messages; it is safe to run more than once.

Migration 049 stores each user's preferred key. Migration 050 broadcasts preference changes so the Song Library, song detail, and room playlist can update across tabs and devices. Migration 051 broadcasts live-session membership changes to the dashboard.
Migration 053 removes an obsolete departure trigger left alongside the replacement added in migration 032. Without this cleanup, a member departure can broadcast twice and make every connected live display refresh redundantly.

## Preparing for many people to sign in together

Praisely sends sign-in requests from browsers directly to Supabase Auth. Vercel serves the static app, but it does not increase Supabase Auth capacity.

Before a large launch or service:

1. In the Supabase Dashboard, open **Authentication → Rate Limits** and review the token endpoint limit for password and OAuth sign-ins. Supabase currently documents a default of 150 token requests per five minutes per IP, with an immediate burst capacity of 30. People sharing a church Wi-Fi connection share that IP limit, so a simultaneous login burst can receive HTTP 429 responses.
2. Set the limit for the measured peak login burst while keeping suitable protection against automated password attempts. Enable sign-in CAPTCHA and monitor Auth logs for rate-limit responses.
3. Check the project's compute size and database/connection metrics in **Reports/Observability**. Increase compute only when measurements show it is needed.
4. Load-test with separate test accounts against a staging Supabase project first. Do not run a large login test against the live project; it can consume its rate limit and lock test accounts out.

The app now gives a specific message when Supabase returns a rate-limit response. A code change cannot raise the hosted project's Auth or database limits; those settings and capacity must be verified in the Supabase Dashboard for the expected number of simultaneous users.
