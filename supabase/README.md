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

Migration 049 stores each user's preferred key. Migration 050 broadcasts preference changes so the Song Library, song detail, and room playlist can update across tabs and devices. Migration 051 broadcasts live-session membership changes to the dashboard.
