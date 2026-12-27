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

  const authClient = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data: { user }, error: authError } = await authClient.auth.getUser(token)
  if (authError || !user) return json(401, { error: 'Your sign-in has expired. Sign in again.' })
  if (user.app_metadata?.platform_role !== 'super_admin') return json(403, { error: 'Super administrator access is required.' })

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  let body: { action?: unknown; page?: unknown; userId?: unknown; disabled?: unknown }
  try { body = await request.json() } catch { return json(400, { error: 'Request body must be JSON.' }) }

  if (body.action === 'list-users') {
    const page = Number.isInteger(body.page) ? Math.max(1, Math.min(1000, Number(body.page))) : 1
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 50 })
    if (error) return json(500, { error: 'User accounts could not be loaded.' })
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
    if (targetError || !targetResult.user) return json(404, { error: 'That user account was not found.' })
    if (targetResult.user.app_metadata?.platform_role === 'super_admin') return json(403, { error: 'Platform administrator accounts must be managed directly in Supabase.' })
    const { error: updateError } = await admin.auth.admin.updateUserById(body.userId, { ban_duration: body.disabled ? '876000h' : 'none' })
    if (updateError) return json(500, { error: 'The account status could not be changed.' })
    return json(200, { success: true, disabled: body.disabled })
  }

  return json(400, { error: 'Choose a supported platform administration action.' })
})
