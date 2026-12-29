import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

async function recordAudit(admin: ReturnType<typeof createClient>, event: Record<string, unknown>) {
  const { error } = await admin.from('platform_admin_audit_events').insert(event)
  if (error) console.error('platform-admin audit write failed', error.message)
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json(405, { error: 'Use POST.' })
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { error: 'Sign in with a platform administrator account.' })

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return json(500, { error: 'Platform administration is not configured.' })

  let body: { action?: unknown; page?: unknown; userId?: unknown; disabled?: unknown; title?: unknown; noteBody?: unknown; noteId?: unknown }
  try { body = await request.json() } catch { return json(400, { error: 'Request body must be JSON.' }) }

  try {
    const authClient = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } })
    const { data: { user }, error: authError } = await authClient.auth.getUser(token)
    if (authError || !user) return json(401, { error: 'Your sign-in could not be verified. Sign out, sign back in, and retry.' })
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

    if (body.action === 'list-active-notes') {
      const { data, error } = await admin.from('platform_notes').select('id,title,body,created_at').order('created_at', { ascending: false }).limit(50)
      if (error) {
        console.error('platform-admin list-active-notes failed', error.message)
        return json(502, { error: `Published notes could not be loaded: ${error.message}` })
      }
      return json(200, { notes: data ?? [] })
    }

    if (user.app_metadata?.platform_role !== 'super_admin') return json(403, { error: 'This operation is restricted to Super Admin accounts. Sign out and back in after the role is assigned.' })

    if (body.action === 'list-notes') {
      const { data, error } = await admin.from('platform_notes').select('id,title,body,created_at').order('created_at', { ascending: false }).limit(100)
      if (error) {
        console.error('platform-admin list-notes failed', error.message)
        return json(502, { error: `Platform notes could not be loaded: ${error.message}` })
      }
      return json(200, { notes: data ?? [] })
    }

    if (body.action === 'list-audit') {
      const page = Number.isInteger(body.page) ? Math.max(1, Math.min(1000, Number(body.page))) : 1
      const pageSize = 50
      const { data, error, count } = await admin.from('platform_admin_audit_events').select('id,actor_email,event_type,target_email,target_label,created_at', { count: 'exact' }).order('created_at', { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1)
      if (error) {
        console.error('platform-admin list-audit failed', error.message)
        return json(502, { error: `Platform audit history could not be loaded: ${error.message}` })
      }
      return json(200, { events: data ?? [], page, pageSize, total: count ?? 0 })
    }

    if (body.action === 'publish-note') {
      if (typeof body.title !== 'string' || typeof body.noteBody !== 'string') return json(400, { error: 'A note title and message are required.' })
      const title = body.title.trim()
      const noteBody = body.noteBody.trim()
      if (title.length < 1 || title.length > 120) return json(400, { error: 'The title must be between 1 and 120 characters.' })
      if (noteBody.length < 1 || noteBody.length > 5000) return json(400, { error: 'The note must be between 1 and 5000 characters.' })
      const { data, error } = await admin.from('platform_notes').insert({ title, body: noteBody, created_by: user.id }).select('id,title,body,created_at').single()
      if (error) {
        console.error('platform-admin publish-note failed', error.message)
        return json(502, { error: `The note could not be published: ${error.message}` })
      }
      await recordAudit(admin, { actor_user_id: user.id, actor_email: user.email ?? '', event_type: 'note_published', target_note_id: data.id, target_label: title })
      return json(201, { note: data })
    }

    if (body.action === 'delete-note') {
      if (typeof body.noteId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.noteId)) return json(400, { error: 'A valid note id is required.' })
      const { data, error } = await admin.from('platform_notes').delete().eq('id', body.noteId).select('id,title').maybeSingle()
      if (error) {
        console.error('platform-admin delete-note failed', error.message)
        return json(502, { error: `The note could not be deleted: ${error.message}` })
      }
      if (!data) return json(404, { error: 'That note no longer exists. Refresh the list and try again.' })
      await recordAudit(admin, { actor_user_id: user.id, actor_email: user.email ?? '', event_type: 'note_deleted', target_note_id: data.id, target_label: data.title })
      return json(200, { success: true, id: data.id })
    }

    if (body.action === 'list-users') {
      const page = Number.isInteger(body.page) ? Math.max(1, Math.min(1000, Number(body.page))) : 1
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 50 })
      if (error) {
        console.error('platform-admin list-users failed', error.message)
        return json(502, { error: `Supabase could not list accounts: ${error.message}` })
      }
      return json(200, { users: data.users.map((account) => ({
        id: account.id,
        email: account.email ?? '',
        createdAt: account.created_at,
        lastSignInAt: account.last_sign_in_at,
        bannedUntil: account.banned_until,
      })), page, pageSize: 50 })
    }

    if (body.action === 'set-user-status') {
      if (typeof body.userId !== 'string' || typeof body.disabled !== 'boolean') return json(400, { error: 'A user id and disabled status are required.' })
      if (body.userId === user.id) return json(400, { error: 'You cannot suspend your own administrator account.' })
      const { data: targetResult, error: targetError } = await admin.auth.admin.getUserById(body.userId)
      if (targetError || !targetResult.user) {
        console.error('platform-admin get-user failed', targetError?.message)
        return json(404, { error: targetError ? `Supabase could not find that account: ${targetError.message}` : 'That user account was not found.' })
      }
      if (targetResult.user.app_metadata?.platform_role === 'super_admin') return json(403, { error: 'Super Admin accounts are protected. Manage administrator roles directly in Supabase.' })
      const { error: updateError } = await admin.auth.admin.updateUserById(body.userId, { ban_duration: body.disabled ? '876000h' : 'none' })
      if (updateError) {
        console.error('platform-admin update-user failed', updateError.message)
        return json(502, { error: `Supabase could not change the account status: ${updateError.message}` })
      }
      await recordAudit(admin, { actor_user_id: user.id, actor_email: user.email ?? '', event_type: body.disabled ? 'user_suspended' : 'user_restored', target_user_id: targetResult.user.id, target_email: targetResult.user.email ?? '', target_label: targetResult.user.email ?? 'Account without email' })
      return json(200, { success: true, disabled: body.disabled })
    }

    return json(400, { error: 'Choose a supported platform administration action.' })
  } catch (error) {
    console.error('platform-admin unexpected failure', error)
    return json(500, { error: error instanceof Error ? `Platform administration failed: ${error.message}` : 'Platform administration failed unexpectedly. Check the Edge Function logs.' })
  }
})
