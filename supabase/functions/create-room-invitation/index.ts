import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
}

function sha256Hex(value: string) {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)).then((hash) =>
    Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join(''),
  )
}

function newToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

Deno.serve(async (request) => {
  try {
    if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
    if (request.method !== 'POST') return json(405, { error: 'Use POST.' })
    const authorization = request.headers.get('Authorization')
    const token = authorization?.replace(/^Bearer\s+/i, '')
    if (!token) return json(401, { error: 'Sign in before creating an invitation.' })

    const url = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!url || !anonKey || !serviceKey) return json(500, { error: 'Invitation service is not configured.' })

    const userClient = createClient(url, anonKey, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } })
    const { data: { user }, error: authError } = await userClient.auth.getUser(token)
    if (authError || !user) return json(401, { error: 'Your session is invalid. Sign in again.' })

    let body: { roomId?: unknown; expiresInHours?: unknown }
    try { body = await request.json() } catch { return json(400, { error: 'Request body must be JSON.' }) }
    if (typeof body.roomId !== 'string') return json(400, { error: 'A room id is required.' })
    const expiresInHours = body.expiresInHours === undefined ? 24 : Number(body.expiresInHours)
    if (!Number.isInteger(expiresInHours) || expiresInHours < 1 || expiresInHours > 168) {
      return json(400, { error: 'Invitation expiry must be between 1 and 168 hours.' })
    }

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const { data: authorized, error: permissionError } = await userClient.rpc('can_room_permission', { target_room: body.roomId, permission_key: 'manage_invitations' })
    if (permissionError) return json(500, { error: `Room invitation permissions could not be checked: ${permissionError.message}` })
    if (!authorized) return json(403, { error: 'Your room role does not include invitation management.' })

    const rawToken = newToken()
    const expiresAt = new Date(Date.now() + expiresInHours * 60 * 60 * 1000).toISOString()
    const { data: invitation, error: insertError } = await admin.from('room_invitations').insert({
      room_id: body.roomId,
      created_by: user.id,
      token_hash: await sha256Hex(rawToken),
      expires_at: expiresAt,
    }).select('id').single()
    if (insertError || !invitation) {
      if (insertError) console.error('create-room-invitation insert failed', { code: insertError.code, message: insertError.message })
      return json(500, { error: insertError ? `Invitation could not be created: ${insertError.message}` : 'Invitation could not be created.' })
    }

    return json(201, { invitationId: invitation.id, token: rawToken, expiresAt })
  } catch (error) {
    console.error('create-room-invitation failed unexpectedly', error)
    return json(500, { error: 'Invitation service failed unexpectedly. Check the create-room-invitation Edge Function logs.' })
  }
})
