import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

async function sha256Hex(value: string) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return json(405, { error: 'Use POST.' })
  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { error: 'Sign in before joining a room.' })

  const url = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !anonKey || !serviceKey) return json(500, { error: 'Invitation service is not configured.' })
  const userClient = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } })
  const { data: { user }, error: authError } = await userClient.auth.getUser(token)
  if (authError || !user) return json(401, { error: 'Your session is invalid. Sign in again.' })

  let body: { token?: unknown }
  try { body = await request.json() } catch { return json(400, { error: 'Request body must be JSON.' }) }
  if (typeof body.token !== 'string' || body.token.length < 40 || body.token.length > 100) {
    return json(400, { error: 'This invitation link is not valid.' })
  }

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const { data: invitation, error: inviteError } = await admin.from('room_invitations')
    .select('id,room_id,expires_at,revoked_at,rooms(name,require_approval)')
    .eq('token_hash', await sha256Hex(body.token)).is('revoked_at', null).maybeSingle()
  if (inviteError || !invitation) return json(404, { error: 'This invitation is invalid or has been revoked.' })
  if (invitation.expires_at && new Date(invitation.expires_at).getTime() <= Date.now()) {
    return json(410, { error: 'This invitation has expired. Ask a room host for a new link.' })
  }

  const { data: currentMembership } = await admin.from('room_memberships').select('role,status')
    .eq('room_id', invitation.room_id).eq('user_id', user.id).maybeSingle()
  if (currentMembership?.status === 'active') {
    return json(200, { roomId: invitation.room_id, roomName: invitation.rooms.name, status: 'active' })
  }
  const status = invitation.rooms.require_approval ? 'pending' : 'active'
  const { error: membershipError } = await admin.from('room_memberships').upsert({
    room_id: invitation.room_id,
    user_id: user.id,
    role: 'member',
    status,
  }, { onConflict: 'room_id,user_id' })
  if (membershipError) return json(500, { error: 'Your room membership could not be saved.' })
  return json(200, { roomId: invitation.room_id, roomName: invitation.rooms.name, status })
})
