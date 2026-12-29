import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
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

  let body: { action?: unknown; page?: unknown; userId?: unknown; disabled?: unknown }
  try { body = await request.json() } catch { return json(400, { error: 'Request body must be JSON.' }) }

  try {
    const authClient = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } })
    const { data: { user }, error: authError } = await authClient.auth.getUser(token)
    if (authError || !user) return json(401, { error: 'Your sign-in could not be verified. Sign out, sign back in, and retry.' })
    if (user.app_metadata?.platform_role !== 'super_admin') return json(403, { error: 'This operation is restricted to Super Admin accounts. Sign out and back in after the role is assigned.' })

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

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
      return json(200, { success: true, disabled: body.disabled })
    }

    return json(400, { error: 'Choose a supported platform administration action.' })
  } catch (error) {
    console.error('platform-admin unexpected failure', error)
    return json(500, { error: error instanceof Error ? `Platform administration failed: ${error.message}` : 'Platform administration failed unexpectedly. Check the Edge Function logs.' })
  }
})
