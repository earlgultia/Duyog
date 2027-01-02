import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, CalendarClock, Check, CirclePause, CirclePlay, Clock3, Download, ListMusic, MapPin, Maximize2, Music2, Printer, Radio, Save, Search, Settings, Share2, SlidersHorizontal, Square, UsersRound, X } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { ButtonLink } from '../../components/ui/button'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'
import { ChordProPreview, countChordProVisualRows, transposeChord } from '../songs/chordpro'
import { LiveCueController, MemberLiveCueInbox } from './live-cues'

type SessionInfo = { id: string; room_id: string; host_id: string; title: string | null; status: 'live' | 'paused' | 'ended'; started_at?: string; ended_at?: string | null; service_snapshot?: unknown }
type SlideSection = { name: string; position: number; chordpro: string }
type SessionSong = { id: string; position: number; snapshot: { title: string; artist?: string | null; original_key?: string | null; bpm?: number | null; sections?: SlideSection[] } }
type PresentationState = { session_id: string; current_room_song_id: string | null; current_song_position: number; current_section_position: number; status: 'live' | 'paused' | 'ended'; revision: number; updated_at: string }
type SessionConnection = 'connecting' | 'connected' | 'reconnecting' | 'offline'
type SessionMember = { user_id: string; role: string; left_at: string | null; departure_reason?: 'left' | 'removed' | 'session_ended' | null; display_name?: string | null; instrument_role?: string | null; avatar_url?: string | null }
type RoomMemberRole = { id: string; user_id: string; role: string; status: string; co_host_permissions?: { manage_members?: boolean; control_session?: boolean; end_session?: boolean; send_cues?: boolean; target_cues?: boolean; cancel_cues?: boolean }; display_name?: string | null; instrument_role?: string | null; avatar_url?: string | null }
type SessionBundle = { session: SessionInfo; songs: SessionSong[]; state: PresentationState; roomName: string; organizationId: string | null; serviceDate: string | null; serviceTime: string | null; serviceLocation: string | null; serviceSnapshotCaptured: boolean; members: SessionMember[]; roomMembers: RoomMemberRole[]; roomOwnerId: string }

type SessionHistoryItem = { id: string; roomId: string; roomName: string; title: string; hostId: string; status: SessionInfo['status']; startedAt: string; endedAt: string | null; role: string; serviceSummary: string | null }
type WakeLockSentinelLike = { release: () => Promise<void> }
type NavigatorWithWakeLock = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> } }

function SessionConfirmDialog({ open, title, description, confirmLabel, busy, error, danger = true, onCancel, onConfirm }: { open: boolean; title: string; description: ReactNode; confirmLabel: string; busy: boolean; error?: string; danger?: boolean; onCancel: () => void; onConfirm: () => void }) {
  if (!open) return null
  return createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="session-confirm-title"><button type="button" className="org-delete-close" disabled={busy} onClick={onCancel} aria-label="Close session confirmation"><X size={17} /></button><span className="org-member-confirm-icon"><Radio size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> LIVE SESSION</p><h2 id="session-confirm-title">{title}</h2><p>{description}</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={busy} onClick={onCancel}>Go back</button><button type="button" className={`button ${danger ? 'button-danger' : 'button-primary'}`} disabled={busy} onClick={onConfirm}>{busy ? <LoaderCircle className="spin" size={14} /> : danger ? <X size={14} /> : <Check size={14} />}{busy ? 'Updating sessionÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬Ãƒâ€šÃ‚Â¦' : confirmLabel}</button></div></section></div>, document.body)
}
type OrientationScreen = Screen & { orientation: ScreenOrientation & { lock?: (orientation: 'portrait' | 'landscape') => Promise<void> } }

export function SessionHistoryPage() {
  const { user } = useAuth()
  const [sessions, setSessions] = useState<SessionHistoryItem[]>([])
  const [sessionQuery, setSessionQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | SessionInfo['status']>('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestSequence = useRef(0)

  const load = useCallback(async (showLoading = false) => {
    const requestId = ++requestSequence.current
    if (!supabase || !user) { setError('Connect Supabase and sign in to view sessions.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    try {
      const { data: memberships, error: memberError } = await supabase.from('room_session_members').select('session_id,role').eq('user_id', user.id)
      if (requestId !== requestSequence.current) return
      if (memberError) { setError(memberError.message); return }
      const ids = (memberships ?? []).map((item) => item.session_id)
      if (!ids.length) { setSessions([]); setError(''); return }
      const fullHistory = await supabase.from('room_sessions').select('id,room_id,host_id,title,status,started_at,ended_at,service_snapshot').in('id', ids).order('started_at', { ascending: false }).limit(50)
      let sessionRows = fullHistory.data
      let sessionErrorMessage = fullHistory.error?.message
      if (fullHistory.error) {
        const basicHistory = await supabase.from('room_sessions').select('id,room_id,host_id,title,status,started_at,ended_at').in('id', ids).order('started_at', { ascending: false }).limit(50)
        sessionRows = basicHistory.data as typeof sessionRows
        sessionErrorMessage = basicHistory.error?.message
      }
      if (requestId !== requestSequence.current) return
      if (!sessionRows) { setError(sessionErrorMessage ?? 'Sessions could not be loaded.'); return }
      const roomIds = [...new Set(sessionRows.map((session) => session.room_id))]
      const { data: rooms, error: roomError } = roomIds.length ? await supabase.from('rooms').select('id,name').in('id', roomIds) : { data: [], error: null }
      if (requestId !== requestSequence.current) return
      setError(roomError?.message ?? '')
      const membershipBySession = new Map((memberships ?? []).map((membership) => [membership.session_id, membership.role]))
      setSessions(sessionRows.map((session) => {
        const service = parseSessionServiceSnapshot('service_snapshot' in session ? session.service_snapshot : null)
        const serviceSummary = service ? [service.date ? new Date(`${service.date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '', service.time ? new Date(`1970-01-01T${service.time.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', service.location || ''].filter(Boolean).join(' ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ') || null : null
        return { id: session.id, roomId: session.room_id, roomName: rooms?.find((room) => room.id === session.room_id)?.name ?? 'Worship room', title: session.title || 'Worship session', hostId: session.host_id, status: session.status, startedAt: session.started_at, endedAt: session.ended_at, role: membershipBySession.get(session.id) ?? 'member', serviceSummary }
      }))
    } catch (loadError) {
      if (requestId === requestSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load sessions. Check your connection and try again.')
    } finally {
      if (requestId === requestSequence.current) setLoading(false)
    }
  }, [user])

  useEffect(() => {
    void load(true)
    return () => { requestSequence.current += 1 }
  }, [load])
  useEffect(() => {
    if (!supabase || !user) return
    const client = supabase
    let alive = true
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refreshDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; if (alive) void load() }, 250)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshDebounced()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const channel = client.channel(`session-history:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_sessions' }, refreshDebounced)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          realtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          realtimeReady = false
          scheduleFallback()
        }
      })
    scheduleFallback()
    return () => {
      alive = false
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
      void client.removeChannel(channel)
    }
  }, [load, user])

  function sessionDuration(session: SessionHistoryItem) {
    if (session.status !== 'ended' || !session.endedAt) return null
    const elapsedMinutes = Math.max(0, Math.round((Date.parse(session.endedAt) - Date.parse(session.startedAt)) / 60000))
    const hours = Math.floor(elapsedMinutes / 60)
    const minutes = elapsedMinutes % 60
    return hours ? `${hours} hr ${minutes} min` : `${minutes} min`
  }
  const query = sessionQuery.trim().toLowerCase()
  const visibleSessions = sessions.filter((session) => (statusFilter === 'all' || session.status === statusFilter) && (!query || `${session.title} ${session.roomName}`.toLowerCase().includes(query)))
  return <main className="song-page"><SessionTopbar roomName="" roomId="" /><div className="song-content session-history-content"><Link className="song-back" to="/dashboard"><ArrowLeft size={14} /> Workspace</Link><p className="eyebrow"><span className="eyebrow-dot" /> WORSHIP TEAM ACTIVITY</p><h1>Sessions.</h1><p className="song-subtitle">Return to a live presentation or review your recent worship sessions.</p>{error && <div className="song-error" role="alert"><span>{error}</span><button type="button" onClick={() => void load(true)}>Try again</button></div>}{!loading && sessions.length > 0 && <div className="session-history-tools"><label className="song-search"><Search size={15} /><input value={sessionQuery} onChange={(event) => setSessionQuery(event.target.value)} placeholder="Search sessions or rooms" aria-label="Search sessions or rooms" /></label><label><span>Status</span><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}><option value="all">All sessions</option><option value="live">Live</option><option value="paused">Paused</option><option value="ended">Ended</option></select></label><small>{visibleSessions.length} of {sessions.length}</small></div>}{loading ? <div className="song-loading"><LoaderCircle className="spin" size={18} /> Loading sessions...</div> : sessions.length ? visibleSessions.length ? <div className="session-history-list">{visibleSessions.map((session) => { const duration = sessionDuration(session); const destination = `/sessions/${session.id}/${session.hostId === user?.id || session.role === 'host' || session.role === 'co_host' ? 'host' : 'display'}`; return <article key={session.id}><span className={`session-status status-${session.status}`}>{session.status === 'ended' ? 'ENDED' : session.status === 'paused' ? 'PAUSED' : 'LIVE'}</span><div className="session-history-copy"><b>{session.title}</b><span>{session.roomName}</span><small><CalendarClock size={12} /> {new Date(session.startedAt).toLocaleString()}</small>{session.serviceSummary && <small><MapPin size={12} /> Service {session.serviceSummary}</small>}{duration && <small><Clock3 size={12} /> Duration {duration}</small>}</div><Link className="button button-secondary" to={destination}>{session.status === 'ended' ? 'Review session' : 'Rejoin session'} <ArrowRight size={14} /></Link></article> })}</div> : <div className="song-empty compact"><Radio size={20} /><h2>No sessions match these filters.</h2><p>Try another search or status.</p></div> : <div className="song-empty"><span className="empty-icon"><Radio size={20} /></span><h2>No sessions yet.</h2><p>Sessions you host or join will appear here.</p><ButtonLink to="/rooms" variant="secondary">Browse your rooms <ArrowRight size={14} /></ButtonLink></div>}</div></main>
}
export function SessionInvitationPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    async function resolveRoom() {
      if (!supabase) { setError('Connect Supabase to open the session invitation settings.'); return }
      const { data, error: loadError } = await supabase.from('room_sessions').select('room_id').eq('id', id).single()
      if (!alive) return
      if (loadError || !data) setError(loadError?.message ?? 'Session could not be found.')
      else navigate(`/rooms/${data.room_id}/invite`, { replace: true })
    }
    void resolveRoom()
    return () => { alive = false }
  }, [id, navigate])
  return <main className="song-page"><SessionTopbar roomName="Session invitation" roomId="" /><div className="song-content session-history-content">{error ? <><p className="song-error" role="alert">{error}</p><ButtonLink to="/sessions" variant="secondary">Back to sessions</ButtonLink></> : <div className="song-loading"><LoaderCircle className="spin" size={18} /> Opening room invitation settings...</div>}</div></main>
}

function SessionTopbar({ roomName, roomId }: { roomName: string; roomId: string }) {
  return <header className="song-topbar session-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link>{roomName && <Link to={roomId ? `/rooms/${roomId}` : '/sessions'} className="session-room-crumb"><ArrowLeft size={13} /> {roomName}</Link>}<span className="session-topbar-caption">LIVE PRESENTATION</span></header>
}

function serviceContext(bundle: SessionBundle) {
  if (bundle.state.status === 'ended' && !bundle.serviceSnapshotCaptured) return ''
  return [bundle.serviceDate ? new Date(`${bundle.serviceDate}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '', bundle.serviceTime ? new Date(`1970-01-01T${bundle.serviceTime.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', bundle.serviceLocation || ''].filter(Boolean).join(' / ')
}

function formatSessionDuration(startedAt?: string, endedAt?: string | null) {
  if (!startedAt || !endedAt) return 'Not recorded'
  const elapsed = Date.parse(endedAt) - Date.parse(startedAt)
  if (!Number.isFinite(elapsed) || elapsed < 0) return 'Not recorded'
  const minutes = Math.floor(elapsed / 60000)
  if (minutes < 1) return 'Under 1 min'
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return hours ? `${hours} hr${hours === 1 ? '' : 's'} ${remainingMinutes} min` : `${minutes} min`
}

function parseSessionPlaylistSnapshot(value: unknown): SessionSong[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry): SessionSong[] => {
    if (!entry || typeof entry !== 'object') return []
    const record = entry as Record<string, unknown>
    if (typeof record.id !== 'string' || !record.snapshot || typeof record.snapshot !== 'object') return []
    const snapshot = record.snapshot as Record<string, unknown>
    if (typeof snapshot.title !== 'string' || !Array.isArray(snapshot.sections)) return []
    return [{
      id: record.id,
      position: typeof record.position === 'number' ? record.position : 0,
      snapshot: snapshot as SessionSong['snapshot'],
    }]
  })
}

function parseSessionServiceSnapshot(value: unknown): { date: string | null; time: string | null; location: string | null } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const record = value as Record<string, unknown>
  if (!('date' in record || 'time' in record || 'location' in record)) return null
  return {
    date: typeof record.date === 'string' ? record.date : null,
    time: typeof record.time === 'string' ? record.time : null,
    location: typeof record.location === 'string' ? record.location : null,
  }
}

function useSessionBundle(sessionId: string) {
  const [bundle, setBundle] = useState<SessionBundle | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const requestSequence = useRef(0)
  const memberRefreshSequence = useRef(0)
  const loadedSessionId = useRef('')
  useEffect(() => {
    if (bundle?.session.id === sessionId) loadedSessionId.current = sessionId
  }, [bundle, sessionId])
  const load = useCallback(async (showSpinner = true) => {
    const requestId = ++requestSequence.current
    if (!supabase) { setError('Connect Supabase to open this live session.'); setLoading(false); return }
    if (showSpinner && loadedSessionId.current !== sessionId) setLoading(true)
    const timeout = window.setTimeout(() => {
      if (requestSequence.current !== requestId) return
      requestSequence.current += 1
      setError('Loading this live session took too long. Check your connection, then try again.')
      setLoading(false)
    }, 15000)
    try {
      const fullSession = await supabase.from('room_sessions').select('id,room_id,host_id,title,status,started_at,ended_at,playlist_snapshot,service_snapshot').eq('id', sessionId).single()
      let session: (SessionInfo & { playlist_snapshot?: unknown }) | null = fullSession.data as (SessionInfo & { playlist_snapshot?: unknown }) | null
      let sessionErrorMessage = fullSession.error?.message
      if (fullSession.error) {
        const playlistSession = await supabase.from('room_sessions').select('id,room_id,host_id,title,status,started_at,ended_at,playlist_snapshot').eq('id', sessionId).single()
        session = playlistSession.data as (SessionInfo & { playlist_snapshot?: unknown }) | null
        sessionErrorMessage = playlistSession.error?.message
        if (playlistSession.error) {
          const basicSession = await supabase.from('room_sessions').select('id,room_id,host_id,title,status,started_at,ended_at').eq('id', sessionId).single()
          session = basicSession.data as (SessionInfo & { playlist_snapshot?: unknown }) | null
          sessionErrorMessage = basicSession.error?.message
        }
      }
      if (requestId !== requestSequence.current) return
      if (!session) { setError(sessionErrorMessage ?? 'Session could not be found.'); return }
      const loadRoom = async () => {
        const fullRoom = await supabase!.from('rooms').select('name,owner_id,organization_id,service_date,service_time,service_location').eq('id', session!.room_id).single()
        if (!fullRoom.error) return { data: fullRoom.data, error: null }
        const basicRoom = await supabase!.from('rooms').select('name,owner_id,organization_id').eq('id', session!.room_id).single()
        return { data: basicRoom.data ? { ...basicRoom.data, service_date: null, service_time: null, service_location: null } : null, error: basicRoom.error }
      }
      const [{ data: room, error: roomError }, { data: songs, error: songsError }, { data: state, error: stateError }, { data: members, error: membersError }, { data: roomMembers, error: roomMembersError }] = await Promise.all([
        loadRoom(),
        supabase.from('room_songs').select('id,position,snapshot').eq('room_id', session.room_id).order('position'),
        supabase.from('presentation_states').select('session_id,current_room_song_id,current_song_position,current_section_position,status,revision,updated_at').eq('session_id', sessionId).single(),
        supabase.from('room_session_members').select('user_id,role,left_at,departure_reason').eq('session_id', sessionId),
        supabase.from('room_memberships').select('id,user_id,role,status,co_host_permissions').eq('room_id', session.room_id),
      ])
      if (requestId !== requestSequence.current) return
      if (roomError || songsError || stateError || membersError || roomMembersError || !room || !state) setError(roomError?.message ?? songsError?.message ?? stateError?.message ?? membersError?.message ?? roomMembersError?.message ?? 'Session state could not be loaded.')
      else {
        const ids = [...new Set([...(members ?? []).map((member) => member.user_id), ...(roomMembers ?? []).filter((member) => member.status === 'active' || member.status === 'pending').map((member) => member.user_id)])]
        setError('')
        const sessionSongs = parseSessionPlaylistSnapshot(session.playlist_snapshot)
        const serviceSnapshot = parseSessionServiceSnapshot(session.service_snapshot)
        setBundle((current) => current && current.session.id === session.id && state.revision < current.state.revision ? current : {
          session, roomName: room.name, organizationId: room.organization_id ?? null, roomOwnerId: room.owner_id, serviceDate: serviceSnapshot ? serviceSnapshot.date : room.service_date, serviceTime: serviceSnapshot ? serviceSnapshot.time : room.service_time, serviceLocation: serviceSnapshot ? serviceSnapshot.location : room.service_location, serviceSnapshotCaptured: Boolean(serviceSnapshot), songs: sessionSongs.length ? sessionSongs : songs ?? [], state,
          members: members ?? [],
          roomMembers: roomMembers ?? [],
        })
        if (ids.length) void (async () => {
          try {
            const { data: profiles } = await supabase.from('profiles').select('id,display_name,instrument_role,avatar_url').in('id', ids)
            if (requestSequence.current !== requestId || !profiles?.length) return
            const profileById = new Map(profiles.map((profile) => [profile.id, profile]))
            setBundle((current) => {
              if (!current || current.session.id !== session.id) return current
              return {
                ...current,
                members: current.members.map((member) => ({ ...member, ...profileById.get(member.user_id) })),
                roomMembers: current.roomMembers.map((member) => member.status === 'active' || member.status === 'pending' ? { ...member, ...profileById.get(member.user_id) } : member),
              }
            })
          } catch { /* Profile pictures and names are optional for opening the session. */ }
        })()
      }
    } catch (loadError) {
      if (requestSequence.current === requestId) setError(loadError instanceof Error ? loadError.message : 'Live session data could not be loaded. Check your connection and try again.')
    } finally {
      window.clearTimeout(timeout)
      if (requestSequence.current === requestId) setLoading(false)
    }
  }, [sessionId])
  useEffect(() => { void load() }, [load])
  const refreshPresentation = useCallback(async () => {
    if (!supabase) return null
    try {
      const { data: state, error: stateError } = await supabase.from('presentation_states').select('session_id,current_room_song_id,current_song_position,current_section_position,status,revision,updated_at').eq('session_id', sessionId).single()
      if (stateError || !state) return null
      setBundle((current) => {
        if (!current || current.session.id !== sessionId || state.revision <= current.state.revision) return current
        return { ...current, state, session: { ...current.session, status: state.status } }
      })
      return state as PresentationState
    } catch {
      // A later broadcast or reconnect check can recover from a transient read failure.
      return null
    }
  }, [sessionId])
  const applyPresentation = useCallback((state: PresentationState) => {
    setBundle((current) => {
      if (!current || current.session.id !== sessionId || state.revision < current.state.revision) return current
      return { ...current, state, session: { ...current.session, status: state.status } }
    })
  }, [sessionId])
  const refreshMemberAccess = useCallback(async (userId: string) => {
    if (!supabase) return
    try {
      const { data, error: memberError } = await supabase.from('room_session_members').select('user_id,role,left_at,departure_reason').eq('session_id', sessionId).eq('user_id', userId).maybeSingle()
      if (memberError || !data) return
      setBundle((current) => {
        if (!current || current.session.id !== sessionId) return current
        const existingIndex = current.members.findIndex((member) => member.user_id === userId)
        if (existingIndex < 0) return current
        const members = [...current.members]
        members[existingIndex] = { ...members[existingIndex]!, ...data }
        return { ...current, members }
      })
    } catch {
      // Realtime or the next fallback check can recover after a transient request failure.
    }
  }, [sessionId])
  const refreshSessionMembers = useCallback(async () => {
    if (!supabase) return
    const requestId = ++memberRefreshSequence.current
    try {
      const { data: members, error: membersError } = await supabase.from('room_session_members').select('user_id,role,left_at,departure_reason').eq('session_id', sessionId)
      if (membersError || !members || requestId !== memberRefreshSequence.current) return
      const { data: profiles } = members.length
        ? await supabase.from('profiles').select('id,display_name,instrument_role,avatar_url').in('id', members.map((member) => member.user_id))
        : { data: [] }
      if (requestId !== memberRefreshSequence.current) return
      const profileById = new Map((profiles ?? []).map((profile) => [profile.id, profile]))
      setBundle((current) => {
        if (!current || current.session.id !== sessionId) return current
        const existingById = new Map(current.members.map((member) => [member.user_id, member]))
        return {
          ...current,
          members: members.map((member) => ({ ...existingById.get(member.user_id), ...member, ...profileById.get(member.user_id) })),
        }
      })
    } catch {
      // The existing session view remains usable until a later membership event or reload.
    }
  }, [sessionId])
  const [connection, setConnection] = useState<SessionConnection>('connecting')
  const reconnectAttempt = useRef(0)
  useEffect(() => {
    function onOffline() { setConnection('offline') }
    function onOnline() { setConnection('reconnecting') }
    if (!navigator.onLine) setConnection('offline')
    window.addEventListener('offline', onOffline)
    window.addEventListener('online', onOnline)
    return () => { window.removeEventListener('offline', onOffline); window.removeEventListener('online', onOnline) }
  }, [])
  useEffect(() => {
    const client = supabase
    if (!client || !sessionId) return
    const channel = client.channel(`session:${sessionId}`, { config: { private: true } })
      .on('broadcast', { event: 'presentation.changed' }, () => { void refreshPresentation() })
      .on('broadcast', { event: 'session.member_left' }, () => { void refreshSessionMembers() })
      .on('broadcast', { event: 'session.member_joined' }, () => { void refreshSessionMembers() })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          reconnectAttempt.current = 0
          setConnection(navigator.onLine ? 'connected' : 'offline')
        }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') setConnection(navigator.onLine ? 'reconnecting' : 'offline')
        else setConnection(navigator.onLine ? 'connecting' : 'offline')
      })
    return () => { void client.removeChannel(channel) }
  }, [refreshPresentation, refreshSessionMembers, sessionId])
  useEffect(() => {
    if (connection === 'connected' || connection === 'offline' || !bundle || bundle.session.id !== sessionId) return
    let active = true
    let timer = 0
    const schedule = () => {
      const baseDelay = Math.min(30000, 2500 * (2 ** reconnectAttempt.current))
      const delay = baseDelay * (0.8 + Math.random() * 0.4)
      timer = window.setTimeout(async () => {
        try {
          if (document.visibilityState === 'visible' && navigator.onLine) await refreshPresentation()
        } catch {
          // Keep the capped reconnect loop alive after transient request failures.
        } finally {
          reconnectAttempt.current = Math.min(reconnectAttempt.current + 1, 4)
          if (active) schedule()
        }
      }, delay)
    }
    schedule()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [bundle?.session.id, connection, refreshPresentation, sessionId])
  return { bundle, loading, error, connection, reload: () => load(), refresh: () => load(false), syncPresentation: refreshPresentation, refreshMemberAccess, applyPresentation }
}

function activeSong(bundle: SessionBundle) {
  return bundle.songs.find((song) => song.id === bundle.state.current_room_song_id) ?? bundle.songs[bundle.state.current_song_position] ?? null
}

function getSongSections(song: SessionSong | null): SlideSection[] {
  if (!song?.snapshot.sections?.length) return [{ name: 'Instrumental', position: 0, chordpro: '' }]
  return song.snapshot.sections
}

function useEndedSessionReviewKeys(ended: boolean | undefined, moveReview: (direction: -1 | 1) => void) {
  useEffect(() => {
    if (!ended) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.key === 'ArrowLeft') { event.preventDefault(); moveReview(-1) }
      if (event.key === 'ArrowRight') { event.preventDefault(); moveReview(1) }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [ended, moveReview])
}

function useLiveSessionControlKeys(enabled: boolean, next: () => void, previous: () => void) {
  useEffect(() => {
    if (!enabled) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return
      const target = event.target
      if (target instanceof HTMLElement && target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
      if (event.key === 'ArrowRight') { event.preventDefault(); next() }
      else if (event.key === 'ArrowLeft') { event.preventDefault(); previous() }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [enabled, next, previous])
}

function useSessionControls(bundle: SessionBundle, reload: () => Promise<void>, syncPresentation: () => Promise<PresentationState | null>, applyPresentation: (state: PresentationState) => void, canEndSession = true) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [optimisticPosition, setOptimisticPosition] = useState<{ songPosition: number; sectionPosition: number; revision: number } | null>(null)
  const queuedPosition = useRef<{ songPosition: number; sectionPosition: number; status?: PresentationState['status'] } | null>(null)
  useEffect(() => {
    if (optimisticPosition && bundle.state.revision > optimisticPosition.revision) setOptimisticPosition(null)
  }, [bundle.state.revision, optimisticPosition])
  const songPosition = optimisticPosition?.songPosition ?? bundle.state.current_song_position
  const song = bundle.songs[songPosition] ?? activeSong(bundle)
  const sections = getSongSections(song)
  const currentSectionPosition = Math.min(optimisticPosition?.sectionPosition ?? bundle.state.current_section_position, sections.length - 1)
  const currentSongPosition = song ? bundle.songs.findIndex((item) => item.id === song.id) : -1

  async function change(songPosition: number, sectionPosition: number, status?: PresentationState['status']) {
    if (!navigator.onLine) { setError('You are offline. Slide controls will be available when your connection returns.'); return }
    if (!supabase || songPosition < 0 || songPosition >= bundle.songs.length) return
    const targetSong = bundle.songs[songPosition]
    if (!targetSong) return
    if (pending) {
      queuedPosition.current = { songPosition, sectionPosition, status }
      setOptimisticPosition({ songPosition, sectionPosition, revision: bundle.state.revision })
      return
    }
    setPending(true); setError('')
    setOptimisticPosition({ songPosition, sectionPosition, revision: bundle.state.revision })
    try {
      let result = await supabase.rpc('change_presentation', {
        p_session_id: bundle.session.id,
        p_room_song_id: targetSong.id,
        p_section_position: sectionPosition,
        p_status: status ?? bundle.state.status,
        p_expected_revision: bundle.state.revision,
      })
      if (result.error?.code === '40001') {
        const latestState = await syncPresentation()
        if (latestState && latestState.status !== 'ended') result = await supabase.rpc('change_presentation', {
          p_session_id: bundle.session.id,
          p_room_song_id: targetSong.id,
          p_section_position: sectionPosition,
          p_status: status ?? latestState.status,
          p_expected_revision: latestState.revision,
        })
      }
      if (result.error) { setOptimisticPosition(null); setError(result.error.message) }
      else if (result.data) { applyPresentation(result.data as PresentationState); setOptimisticPosition(null) }
      else { setOptimisticPosition(null); await reload() }
    } catch (changeError) {
      setOptimisticPosition(null)
      setError(changeError instanceof Error ? changeError.message : 'Could not update the live slide. Check your connection and try again.')
    } finally {
      setPending(false)
      const queued = queuedPosition.current
      queuedPosition.current = null
      if (queued) window.setTimeout(() => { void change(queued.songPosition, queued.sectionPosition, queued.status) }, 0)
    }
  }

  function next() {
    if (currentSectionPosition + 1 < sections.length) void change(currentSongPosition, currentSectionPosition + 1)
    else if (currentSongPosition + 1 < bundle.songs.length) void change(currentSongPosition + 1, 0)
  }
  function previous() {
    if (currentSectionPosition > 0) void change(currentSongPosition, currentSectionPosition - 1)
    else if (currentSongPosition > 0) {
      const previousSong = bundle.songs[currentSongPosition - 1]
      void change(currentSongPosition - 1, Math.max(getSongSections(previousSong ?? null).length - 1, 0))
    }
  }
  async function setPaused(paused: boolean) {
    await change(Math.max(currentSongPosition, 0), currentSectionPosition, paused ? 'paused' : 'live')
  }
  async function end() {
    if (!canEndSession) { setError('Your co-host permissions do not include ending this session.'); return }
    if (!supabase || pending) return
    setPending(true); setError('')
    try {
      const { error: endError } = await supabase.rpc('end_room_session', { p_session_id: bundle.session.id, p_expected_revision: bundle.state.revision })
      await reload()
      if (endError) setError(endError.message)
    } catch (endError) {
      setError(endError instanceof Error ? endError.message : 'Could not end the live session. Check your connection and try again.')
    } finally {
      setPending(false)
    }
  }
  return { song, sections, currentSectionPosition, currentSongPosition, pending, error, next, previous, change, setPaused, end }
}

function ConnectionBadge({ status }: { status: SessionConnection }) {
  return <span className={`session-connection connection-${status}`}><span />{status === 'connected' ? 'SYNCED' : status === 'connecting' ? 'CONNECTING' : status === 'offline' ? 'OFFLINE' : 'RECONNECTING'}</span>
}

function PendingRequestsPanel({ bundle, reload }: { bundle: SessionBundle; manager?: boolean; reload: () => Promise<void> }) {
  const { user } = useAuth()
  const requests = bundle.roomMembers.filter((member) => member.status === 'pending')
  const participants = bundle.members.filter((member) => !member.left_at && member.role !== 'host')
  const removedParticipants = bundle.members.filter((member) => member.left_at && member.departure_reason === 'removed' && member.role !== 'host')
  const [pendingId, setPendingId] = useState('')
  const [error, setError] = useState('')
  const [requestToDecline, setRequestToDecline] = useState<RoomMemberRole | null>(null)
  const [participantAction, setParticipantAction] = useState<{ kind: 'remove' | 'restore'; member: SessionMember } | null>(null)
  const currentMembership = bundle.roomMembers.find((member) => member.user_id === user?.id && member.status === 'active')
  const canManage = user?.id === bundle.roomOwnerId || user?.id === bundle.session.host_id || currentMembership?.role === 'host' || (currentMembership?.role === 'co_host' && currentMembership.co_host_permissions?.manage_members)
  const reloadRef = useRef(reload)
  reloadRef.current = reload
  useEffect(() => {
    if (!canManage || !supabase) return
    const client = supabase
    let alive = true
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refreshDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; if (alive) void reloadRef.current() }, 200)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshDebounced()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const channel = client.channel(`session-room-members:${bundle.session.room_id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_memberships', filter: `room_id=eq.${bundle.session.room_id}` }, refreshDebounced)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          realtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          realtimeReady = false
          scheduleFallback()
        }
      })
    scheduleFallback()
    return () => {
      alive = false
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
      void client.removeChannel(channel)
    }
  }, [bundle.session.room_id, canManage])
  async function resolveRequest(member: RoomMemberRole, approve: boolean) {
    if (!supabase || pendingId) return
    if (!approve) { setError(''); setRequestToDecline(member); return }
    setPendingId(member.id); setError('')
    try {
      const { error: updateError } = await supabase.rpc('approve_room_membership', { p_membership_id: member.id })
      if (updateError?.message.toLowerCase().includes('no longer pending') || updateError?.message.toLowerCase().includes('could not be found')) {
        await reload()
        setError('This request was already handled. The member list has been refreshed.')
      } else if (updateError) setError(updateError.message)
      else await reload()
    } catch (updateError) { setError(updateError instanceof Error ? updateError.message : 'Could not approve this room request.') }
    finally { setPendingId('') }
  }
  async function confirmDeclineRequest() {
    if (!supabase || !requestToDecline || pendingId) return
    const member = requestToDecline
    setPendingId(member.id); setError('')
    try {
      const { data, error: declineError } = await supabase.from('room_memberships').update({ status: 'revoked' }).eq('id', member.id).eq('status', 'pending').select('id').maybeSingle()
      if (declineError) setError(declineError.message)
      else if (!data) {
        await reload()
        setRequestToDecline(null)
        setError('This request was already handled. The member list has been refreshed.')
      }
      else { setRequestToDecline(null); await reload() }
    } catch (declineError) { setError(declineError instanceof Error ? declineError.message : 'Could not decline this room request.') }
    finally { setPendingId('') }
  }
  async function removeParticipant(member: SessionMember) {
    if (!supabase || pendingId) return
    setError(''); setParticipantAction({ kind: 'remove', member })
  }
  async function restoreParticipant(member: SessionMember) {
    if (!supabase || pendingId) return
    setError(''); setParticipantAction({ kind: 'restore', member })
  }
  async function confirmParticipantAction() {
    if (!supabase || !participantAction || pendingId) return
    const { kind, member } = participantAction
    setPendingId(member.user_id); setError('')
    try {
      const { error: actionError } = kind === 'remove'
        ? await supabase.rpc('remove_room_session_member', { p_session_id: bundle.session.id, p_user_id: member.user_id })
        : await supabase.rpc('restore_room_session_member', { p_session_id: bundle.session.id, p_user_id: member.user_id })
      if (actionError) setError(actionError.message)
      else { setParticipantAction(null); await reload() }
    } catch (actionError) { setError(actionError instanceof Error ? actionError.message : `Could not ${kind} this session participant.`) }
    finally { setPendingId('') }
  }
  if (!canManage || (!requests.length && !participants.length && !removedParticipants.length)) return null
  return <section className="pending-requests-panel session-participant-management">{requests.length > 0 && <><header><span>JOIN REQUESTS</span><b>{requests.length}</b></header>{requests.map((member) => <article key={member.id}><div><b>{member.display_name || 'New musician'}</b><small>{member.instrument_role || `Account ${member.user_id.slice(0, 8)}`}</small></div><button className="button button-secondary" disabled={pendingId === member.id} onClick={() => void resolveRequest(member, false)}>Decline</button><button className="button button-primary" disabled={pendingId === member.id} onClick={() => void resolveRequest(member, true)}>{pendingId === member.id ? <LoaderCircle className="spin" size={13} /> : 'Approve'}</button></article>)}</>}{participants.length > 0 && <><header><span>SESSION PARTICIPANTS</span><b>{participants.length}</b></header>{participants.map((member) => <article key={member.user_id}><div><b>{member.display_name || `Member ${member.user_id.slice(0, 8)}`}</b><small>{member.instrument_role || 'Team member'}</small></div><button className="button button-ghost member-remove" disabled={pendingId === member.user_id} onClick={() => void removeParticipant(member)}>{pendingId === member.user_id ? <LoaderCircle className="spin" size={13} /> : 'Remove from session'}</button></article>)}</>}{removedParticipants.length > 0 && <><header><span>REMOVED FROM SESSION</span><b>{removedParticipants.length}</b></header>{removedParticipants.map((member) => <article key={member.user_id}><div><b>{member.display_name || `Member ${member.user_id.slice(0, 8)}`}</b><small>{member.instrument_role || 'Team member'}</small></div><button className="button button-secondary" disabled={pendingId === member.user_id} onClick={() => void restoreParticipant(member)}>{pendingId === member.user_id ? <LoaderCircle className="spin" size={13} /> : 'Restore to session'}</button></article>)}</>}{error && <small className="session-inline-error" role="alert">{error}</small>}<SessionConfirmDialog open={Boolean(requestToDecline)} title="Decline this room request?" description={<> <strong>{requestToDecline?.display_name || "This musician"}</strong> will not be added to the room. They can request access again, and a room manager will need to review the new request.</>} confirmLabel="Decline request" busy={Boolean(pendingId)} error={error} onCancel={() => setRequestToDecline(null)} onConfirm={() => void confirmDeclineRequest()} /><SessionConfirmDialog open={Boolean(participantAction)} title={participantAction?.kind === "remove" ? "Remove this participant from the session?" : "Restore this participant to the session?"} description={participantAction?.kind === "remove" ? <><strong>{participantAction.member.display_name || "This member"}</strong> will leave the current session but keep access to the room.</> : <><strong>{participantAction?.member.display_name || "This member"}</strong> will rejoin the current session.</>} confirmLabel={participantAction?.kind === "remove" ? "Remove from session" : "Restore to session"} busy={Boolean(pendingId)} error={error} danger={participantAction?.kind === "remove"} onCancel={() => setParticipantAction(null)} onConfirm={() => void confirmParticipantAction()} /></section>
}

function CurrentSlide({ song, section, index, total, showArtist = true, showKey = true, showChords = true, transpose = 0 }: { song: SessionSong | null; section: SlideSection; index: number; total: number; showArtist?: boolean; showKey?: boolean; showChords?: boolean; transpose?: number }) {
  const projectorLyrics = !showArtist && !showKey
  const pairStandaloneChords = showChords
  const lineCount = countChordProVisualRows(section.chordpro, pairStandaloneChords)
  const [projectorLyricsSize, setProjectorLyricsSize] = useState<number | null>(null)
  useEffect(() => {
    if (!projectorLyrics) return
    const updateSize = () => setProjectorLyricsSize(Math.min(42, Math.max(12, (window.innerHeight - 300) / (lineCount * 1.28))))
    updateSize()
    window.addEventListener('resize', updateSize)
    return () => window.removeEventListener('resize', updateSize)
  }, [lineCount, projectorLyrics])
  const projectorStyle = projectorLyricsSize === null ? undefined : { '--projector-lyrics-size': `${projectorLyricsSize}px` } as CSSProperties
  return <article className="current-slide" style={projectorStyle}><div className="slide-meta"><span>{section.name}</span><span>{String(index + 1).padStart(2, '0')} / {String(total).padStart(2, '0')}</span></div><h1>{song?.snapshot.title ?? 'Waiting for a song'}</h1>{(showArtist || showKey) && <div className="slide-song-meta">{showArtist && (song?.snapshot.artist || 'Song artist')}{showKey && song ? <span className={song.snapshot.original_key ? undefined : "slide-key-missing"}>{song.snapshot.original_key ? <>SET KEY <b>{song.snapshot.original_key}</b></> : "KEY NOT SET"}</span> : null}{showArtist && song?.snapshot.bpm ? <span>{song.snapshot.bpm} BPM</span> : null}</div>}<div className="slide-rule" />{section.chordpro ? <ChordProPreview text={section.chordpro} showChords={showChords} transpose={transpose} pairStandaloneChords={pairStandaloneChords} /> : <div className="slide-instrumental"><Music2 size={18} /> Instrumental section</div>}</article>
}

function SessionPrintSheet({ bundle }: { bundle: SessionBundle }) {
  return <section className="session-print-sheet"><header><p>PRAISELY WORSHIP SET</p><h1>{bundle.session.title || bundle.roomName}</h1><span>{bundle.roomName} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· {bundle.songs.length} {bundle.songs.length === 1 ? 'song' : 'songs'}</span></header>{bundle.songs.map((song, index) => <article key={song.id}><header><span>{String(index + 1).padStart(2, '0')}</span><div><h2>{song.snapshot.title}</h2><p>{song.snapshot.artist || 'Artist not listed'}{song.snapshot.original_key ? ` ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· Key ${song.snapshot.original_key}` : ''}{song.snapshot.bpm ? ` ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ${song.snapshot.bpm} BPM` : ''}</p></div></header>{(song.snapshot.sections ?? []).map((section, sectionIndex) => <section key={`${song.id}-${sectionIndex}`}><h3>{section.name}</h3>{section.chordpro ? <ChordProPreview text={section.chordpro} /> : <p>Instrumental</p>}</section>)}</article>)}</section>
}

function downloadSessionAttendance(bundle: SessionBundle) {
  if (!bundle.members.length) return
  const csvCell = (value: string) => {
    const safeValue = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
    return `"${safeValue.replace(/"/g, '""')}"`
  }
  const rows = [
    ['Session', bundle.session.title || bundle.roomName],
    ['Room', bundle.roomName],
    [],
    ['Name', 'Role', 'Instrument or ministry role', 'Attendance'],
    ...bundle.members.map((member) => [
      member.display_name || `Member ${member.user_id.slice(0, 8)}`,
      member.role.replaceAll('_', ' '),
      member.instrument_role || '',
      member.departure_reason === 'removed' ? 'Removed from session' : member.departure_reason === 'left' || (member.left_at && member.departure_reason !== 'session_ended') ? 'Left before session ended' : 'Present at session end',
    ]),
  ]
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`
  const fileTitle = (bundle.session.title || bundle.roomName).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'worship-session'
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `praisely-${fileTitle}-attendance.csv`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function SaveSessionTemplateButton({ bundle }: { bundle: SessionBundle }) {
  const { user } = useAuth()
  const [saving, setSaving] = useState(false)
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function saveTemplate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user || saving) return
    if (!name.trim()) { setError('Enter a name for the template.'); return }
    setSaving(true); setMessage(''); setError('')
    try {
      const { error: saveError } = await supabase.rpc('save_playlist_template', {
        p_name: name.trim(),
        p_description: `Saved from ${bundle.session.title || bundle.roomName}`,
        p_organization_id: null,
        p_items: bundle.songs.map((song) => ({ source_song_id: null, snapshot: song.snapshot })),
        p_template_id: null,
      })
      if (saveError) setError(saveError.message)
      else { setMessage(`Saved "${name.trim()}" to your personal templates.`); setEditing(false) }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this set as a template. Your session set is still available; try again.')
    } finally {
      setSaving(false)
    }
  }
  return <div className="session-template-save">{!editing ? <button className="button button-ghost" disabled={saving} onClick={() => { setName(`${bundle.session.title || bundle.roomName} set`.slice(0, 120)); setEditing(true); setMessage(''); setError('') }}><Music2 size={13} /> Save set as template</button> : <form className="session-template-form" onSubmit={(event) => void saveTemplate(event)}><label><span className="sr-only">Template name</span><input autoFocus required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} aria-label="Template name" placeholder="Name this set" /></label><button className="button button-primary" disabled={saving || !name.trim()}>{saving ? <LoaderCircle className="spin" size={13} /> : <Save size={13} />} Save</button><button type="button" className="button button-ghost" disabled={saving} onClick={() => { setEditing(false); setError('') }}>Cancel</button></form>}{error && <small className="session-template-error" role="alert">{error}</small>}{message && <small role="status">{message}</small>}</div>
}
function PrivateSongNote({ roomSongId }: { roomSongId: string | null }) {
  const { user } = useAuth()
  const [noteId, setNoteId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    let alive = true
    async function load() {
      setMessage('')
      if (!supabase || !user || !roomSongId) { setNote(''); setNoteId(null); return }
      try {
        const { data, error } = await supabase.from('private_song_notes').select('id,note').eq('user_id', user.id).eq('room_song_id', roomSongId).maybeSingle()
        if (!alive) return
        if (error) { setMessage(`Private note could not be loaded: ${error.message}`); return }
        setNote(data?.note ?? ''); setNoteId(data?.id ?? null)
      } catch (loadError) {
        if (alive) setMessage(loadError instanceof Error ? loadError.message : 'Private note could not be loaded. Check your connection and try again.')
      }
    }
    void load()
    return () => { alive = false }
  }, [roomSongId, user])
  async function saveNote() {
    if (!supabase || !user || !roomSongId || saving) return
    setSaving(true); setMessage('')
    try {
      const result = noteId
        ? await supabase.from('private_song_notes').update({ note, updated_at: new Date().toISOString() }).eq('id', noteId)
        : await supabase.from('private_song_notes').insert({ user_id: user.id, room_song_id: roomSongId, note }).select('id').single()
      if (result.error) setMessage(result.error.message)
      else { if (!noteId && 'data' in result) setNoteId(result.data?.id ?? null); setMessage('Private note saved.') }
    } catch (saveError) {
      setMessage(saveError instanceof Error ? saveError.message : 'Private note could not be saved. Your text is still here; try again when connected.')
    } finally {
      setSaving(false)
    }
  }
  return <section className="private-note-panel"><div><b>My private notes</b><span>Only you can see these.</span></div><textarea value={note} onChange={(event) => setNote(event.target.value)} placeholder="Personal cues, capo position, or reminders..." rows={2} /><footer>{message && <small role="status">{message}</small>}<button className="button button-secondary" disabled={saving || !roomSongId} onClick={() => void saveNote()}>{saving ? 'Saving...' : 'Save note'}</button></footer></section>
}

export function HostSessionPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const { bundle, loading, error, connection, reload, syncPresentation, applyPresentation } = useSessionBundle(id)
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Loading live session...</div>
  if (!bundle) return <main className="song-page"><div className="song-content"><section className="session-load-recovery"><p className="song-error">{error || 'Live session could not be loaded.'}</p><button className="button button-secondary" onClick={() => void reload()}>Try again</button><ButtonLink to="/rooms" variant="secondary">Back to rooms</ButtonLink></section></div></main>
  const membership = bundle.roomMembers.find((member) => member.user_id === user?.id && member.status === 'active')
  const isHost = user?.id === bundle.session.host_id || user?.id === bundle.roomOwnerId || membership?.role === 'host'
  const canControl = Boolean(isHost || (membership?.role === 'co_host' && membership.co_host_permissions?.control_session))
  const canSendCues = Boolean(isHost || (membership?.role === 'co_host' && membership.co_host_permissions?.send_cues))
  const canTargetCues = Boolean(isHost || (membership?.role === 'co_host' && membership.co_host_permissions?.target_cues))
  const canCancelCues = Boolean(isHost || (membership?.role === 'co_host' && membership.co_host_permissions?.cancel_cues))
  const canEnd = Boolean(isHost || (membership?.role === 'co_host' && membership.co_host_permissions?.end_session))
  const canManageMembers = Boolean(isHost || (membership?.role === 'co_host' && membership.co_host_permissions?.manage_members))
  return <SessionController bundle={bundle} connection={connection} canControl={canControl} canEnd={canEnd} canManageMembers={canManageMembers} canSendCues={canSendCues} canTargetCues={canTargetCues} canCancelCues={canCancelCues} reload={reload} syncPresentation={syncPresentation} applyPresentation={applyPresentation} />
}

function SessionController({ bundle, connection, canControl, canEnd, canManageMembers, canSendCues, canTargetCues, canCancelCues, reload, syncPresentation, applyPresentation }: { bundle: SessionBundle; connection: SessionConnection; canControl: boolean; canEnd: boolean; canManageMembers: boolean; canSendCues: boolean; canTargetCues: boolean; canCancelCues: boolean; reload: () => Promise<void>; syncPresentation: () => Promise<PresentationState | null>; applyPresentation: (state: PresentationState) => void }) {
  const manager = canControl
  void canEnd
  void canManageMembers
  const controls = useSessionControls(bundle, reload, syncPresentation, applyPresentation, canEnd)
  const { song, sections, currentSectionPosition, currentSongPosition } = controls
  const [reviewPosition, setReviewPosition] = useState<{ song: number; section: number } | null>(null)
  const [confirmEndSession, setConfirmEndSession] = useState(false)
  const [recapCopied, setRecapCopied] = useState(false)
  const [recapShareError, setRecapShareError] = useState('')
  const [mobileSetListOpen, setMobileSetListOpen] = useState(false)
  const [immersiveOpen, setImmersiveOpen] = useState(false)
  const [immersiveSetListOpen, setImmersiveSetListOpen] = useState(false)
  const ended = bundle.state.status === 'ended'
  useEffect(() => {
    if (!mobileSetListOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMobileSetListOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [mobileSetListOpen])
  useEffect(() => {
    if (!immersiveOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setImmersiveOpen(false) }
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [immersiveOpen])
  const storedSongIndex = bundle.songs.findIndex((item) => item.id === bundle.state.current_room_song_id)
  const reviewSongIndex = ended ? reviewPosition?.song ?? Math.max(0, storedSongIndex >= 0 ? storedSongIndex : bundle.state.current_song_position) : currentSongPosition
  const reviewSong = ended ? bundle.songs[reviewSongIndex] ?? null : song
  const reviewSections = ended ? getSongSections(reviewSong) : sections
  async function shareSessionRecap() {
    const title = bundle.session.title || bundle.roomName
    const service = serviceContext(bundle)
    const details = [`${bundle.songs.length} ${bundle.songs.length === 1 ? 'song' : 'songs'}`, `${bundle.members.length} ${bundle.members.length === 1 ? 'person joined' : 'people joined'}`, `Duration ${formatSessionDuration(bundle.session.started_at, bundle.session.ended_at)}`].join(' ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· ')
    const text = [title, bundle.roomName, `Room: ${window.location.origin}/rooms/${bundle.session.room_id}`, service ? `Service: ${service}` : '', details, '', 'Set list:', ...bundle.songs.map((item, index) => `${index + 1}. ${item.snapshot.title}${item.snapshot.original_key ? ` ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â‚¬Å¡Ã‚Â¬ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ${item.snapshot.original_key}` : ''}`)].filter((line) => line !== '').join('\n')
    setRecapShareError('')
    try {
      if (navigator.share) {
        await navigator.share({ title: `${title} recap`, text })
        return
      }
      await navigator.clipboard.writeText(text)
      setRecapCopied(true)
      window.setTimeout(() => setRecapCopied(false), 2000)
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return
      try {
        await navigator.clipboard.writeText(text)
        setRecapCopied(true)
        window.setTimeout(() => setRecapCopied(false), 2000)
      } catch {
        setRecapShareError('Sharing is unavailable in this browser. Try opening this session on your phone or copy the details from the recap.')
      }
    }
  }
  const reviewSectionIndex = ended ? Math.max(0, Math.min(reviewPosition?.section ?? bundle.state.current_section_position, reviewSections.length - 1)) : currentSectionPosition
  const section = reviewSections[reviewSectionIndex] ?? reviewSections[0]!
  function moveReview(direction: -1 | 1) {
    if (!ended || bundle.songs.length === 0) return
    const sectionTarget = reviewSectionIndex + direction
    if (sectionTarget >= 0 && sectionTarget < reviewSections.length) { setReviewPosition({ song: reviewSongIndex, section: sectionTarget }); return }
    const nextSongIndex = reviewSongIndex + direction
    const targetSong = bundle.songs[nextSongIndex]
    if (!targetSong || nextSongIndex < 0) return
    const targetSections = getSongSections(targetSong)
    setReviewPosition({ song: nextSongIndex, section: direction > 0 ? 0 : targetSections.length - 1 })
  }
  useEndedSessionReviewKeys(ended, moveReview)
  useLiveSessionControlKeys(manager && !ended && connection !== 'offline' && !controls.pending, controls.next, controls.previous)
  const connectedCount = bundle.members.filter((member) => !member.left_at).length
  return <main className="session-page"><SessionTopbar roomName={bundle.roomName} roomId={bundle.session.room_id} /><div className="session-host-layout"><section className="session-stage"><div className="session-stage-heading"><div><span className={`session-status status-${bundle.state.status}`}>{bundle.state.status === 'ended' ? 'SESSION ENDED' : bundle.state.status === 'paused' ? 'PRESENTATION PAUSED' : 'LIVE SESSION'}</span><h1>{bundle.session.title || bundle.roomName}</h1>{serviceContext(bundle) && <p className="session-service-context">{serviceContext(bundle)}</p>}</div><div className="host-stage-actions"><button type="button" className="button button-secondary mobile-set-list-trigger" aria-expanded={mobileSetListOpen} aria-controls="live-session-set-list" onClick={() => setMobileSetListOpen(true)}><ListMusic size={14} /> Set list <span>{bundle.songs.length}</span></button>{(canSendCues || canCancelCues) && !immersiveOpen && <LiveCueController sessionId={bundle.session.id} organizationId={bundle.organizationId} currentSong={song?.snapshot.title ?? ''} currentSection={sections[currentSectionPosition]?.name ?? ''} participants={bundle.members} canManage={canSendCues} canTarget={canTargetCues} canCancel={canCancelCues} sessionEnded={ended} />}{bundle.state.status === 'ended' && <><SaveSessionTemplateButton bundle={bundle} /><button className="button button-secondary" onClick={() => window.print()}><Printer size={14} /> Print set / PDF</button></>}<button type="button" className="button button-secondary" onClick={() => { setImmersiveSetListOpen(false); setImmersiveOpen(true) }}><Maximize2 size={14} /> Full screen</button><Link className="button button-secondary" to={`/sessions/${bundle.session.id}/projector`} target="_blank" rel="noreferrer"><Maximize2 size={14} /> Projector</Link><ConnectionBadge status={connection} /></div></div>{ended && <section className="session-review-summary" aria-label="Session recap"><div><span>SET LIST</span><b>{bundle.songs.length} {bundle.songs.length === 1 ? 'song' : 'songs'}</b></div><div><span>TEAM PARTICIPATION</span><b>{bundle.members.length} {bundle.members.length === 1 ? 'person joined' : 'people joined'}</b></div><div><span>SESSION LENGTH</span><b>{formatSessionDuration(bundle.session.started_at, bundle.session.ended_at)}</b></div><p>This session's prepared song snapshots are saved for review or reuse as a playlist template.</p><div className="session-recap-actions"><button className="button button-secondary" type="button" onClick={() => void shareSessionRecap()}><Share2 size={13} /> {recapCopied ? 'Copied recap' : 'Share recap'}</button><button className="button button-secondary session-attendance-download" type="button" disabled={!bundle.members.length} onClick={() => downloadSessionAttendance(bundle)}><Download size={13} /> Download attendance</button></div>{recapShareError && <small className="session-recap-share-error" role="alert">{recapShareError}</small>}</section>}<div className="host-preview"><CurrentSlide song={reviewSong} section={section} index={reviewSectionIndex} total={reviewSections.length} /></div>{controls.error && <p className="session-inline-error" role="alert">{controls.error}</p>}
    {ended ? <div className="host-control-bar session-review-controls"><button className="round-control" aria-label="Previous slide" disabled={reviewSongIndex === 0 && reviewSectionIndex === 0} onClick={() => moveReview(-1)}><ArrowLeft size={18} /></button><span className="session-review-position">Song {reviewSongIndex + 1} of {bundle.songs.length} / Section {reviewSectionIndex + 1} of {reviewSections.length}</span><button className="round-control next-control" aria-label="Next slide" disabled={reviewSongIndex === bundle.songs.length - 1 && reviewSectionIndex >= reviewSections.length - 1} onClick={() => moveReview(1)}><ArrowRight size={18} /></button></div> : manager ? <div className="host-control-bar"><button className="round-control" aria-label="Previous slide" disabled={controls.pending || connection === 'offline' || (currentSongPosition <= 0 && currentSectionPosition === 0)} onClick={controls.previous}><ArrowLeft size={18} /></button><button className="button button-secondary" disabled={controls.pending || connection === 'offline'} onClick={() => void controls.setPaused(bundle.state.status !== 'paused')}>{bundle.state.status === 'paused' ? <><CirclePlay size={15} /> Resume</> : <><CirclePause size={15} /> Pause</>}</button><button className="round-control next-control" aria-label="Next slide" disabled={controls.pending || connection === 'offline' || (currentSongPosition === bundle.songs.length - 1 && currentSectionPosition === sections.length - 1)} onClick={controls.next}><ArrowRight size={18} /></button><button className="button button-ghost end-control" disabled={controls.pending || connection === 'offline'} onClick={() => setConfirmEndSession(true)}><Square size={13} /> End session</button></div> : <div className="session-ended-note">Only the room host or a co-host can control this presentation.</div>}{manager && !ended && <small className="session-keyboard-hint">Use ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â Ãƒâ€šÃ‚Â and ÃƒÆ’Ã‚Â¢ÃƒÂ¢Ã¢â€šÂ¬Ã‚Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢ to move between slides.</small>}</section>{mobileSetListOpen && <button type="button" className="session-setlist-backdrop" aria-label="Close set list" onClick={() => setMobileSetListOpen(false)} />}<aside id="live-session-set-list" className={`session-sidebar${mobileSetListOpen ? " is-mobile-open" : ""}`} aria-label="Live session set list" aria-modal={mobileSetListOpen || undefined} role={mobileSetListOpen ? "dialog" : undefined}><div className="session-sidebar-heading"><div className="session-sidebar-title"><div><span className="panel-step">SET LIST</span><h2>{bundle.songs.length} songs</h2></div></div><ConnectionBadge status={connection} /><button type="button" className="session-setlist-close" onClick={() => setMobileSetListOpen(false)} aria-label="Close set list"><X size={17} /></button></div><ol className="session-queue">{bundle.songs.map((item, songIndex) => { const isCurrent = item.id === reviewSong?.id; const itemSections = getSongSections(item); return <li className={isCurrent ? 'queue-current' : ''} key={item.id}><button disabled={!ended && (!manager || controls.pending || connection === 'offline')} onClick={() => ended ? setReviewPosition({ song: songIndex, section: 0 }) : void controls.change(songIndex, 0)}><span className="queue-number">{String(songIndex + 1).padStart(2, '0')}</span><span className="queue-song"><b>{item.snapshot.title}</b><small>{item.snapshot.artist || 'Song'} / {itemSections.length} sections</small><span className={`queue-key${item.snapshot.original_key ? "" : " is-missing"}`}>{item.snapshot.original_key ? `Set key ${item.snapshot.original_key}` : "Key not set"}</span></span>{isCurrent && <span className="queue-live-dot" />}</button>{isCurrent && <div className="queue-sections">{itemSections.map((itemSection, sectionIndex) => <button className={sectionIndex === reviewSectionIndex ? 'section-current' : ''} key={`${item.id}-${sectionIndex}`} disabled={!ended && (!manager || controls.pending || connection === 'offline')} onClick={() => ended ? setReviewPosition({ song: songIndex, section: sectionIndex }) : void controls.change(songIndex, sectionIndex)}>{itemSection.name}</button>)}</div>}</li> })}</ol><PendingRequestsPanel bundle={bundle} manager={manager} reload={reload} /><div className="session-members"><div><UsersRound size={14} /><b>Team members</b><span>{connectedCount}</span></div>{bundle.members.slice(0, 5).map((member) => <p key={member.user_id}><span className="member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt={`${member.display_name || 'Team member'} profile`} /> : member.role === 'host' ? 'H' : 'M'}</span><span>{member.display_name || (member.role === 'host' ? 'Host' : `Member ${member.user_id.slice(0, 6)}`)}</span><small>{member.instrument_role || (member.role === 'host' ? 'Host' : 'Team member')}</small><small>{member.left_at ? 'Left session' : 'In room'}</small></p>)}</div></aside></div>{immersiveOpen && createPortal(<div className="session-immersive" role="dialog" aria-modal="true" aria-label="Live session full-screen controls"><button type="button" className="session-immersive-exit" onClick={() => setImmersiveOpen(false)} aria-label="Exit full-screen view"><ArrowLeft size={17} /><span>Exit</span></button><button type="button" className="session-immersive-setlist-toggle" aria-expanded={immersiveSetListOpen} onClick={() => setImmersiveSetListOpen((open) => !open)}><ListMusic size={16} /> Set list <span>{bundle.songs.length}</span></button>{(canSendCues || canCancelCues) && <LiveCueController sessionId={bundle.session.id} organizationId={bundle.organizationId} currentSong={song?.snapshot.title ?? ''} currentSection={sections[currentSectionPosition]?.name ?? ''} participants={bundle.members} canManage={canSendCues} canTarget={canTargetCues} canCancel={canCancelCues} sessionEnded={ended} />}<div className="session-immersive-stage"><CurrentSlide song={reviewSong} section={section} index={reviewSectionIndex} total={reviewSections.length} /></div><div className="session-immersive-controls"><button type="button" className="round-control" aria-label="Previous slide" disabled={ended ? reviewSongIndex === 0 && reviewSectionIndex === 0 : controls.pending || connection === "offline" || currentSongPosition <= 0 && currentSectionPosition === 0} onClick={() => ended ? moveReview(-1) : controls.previous()}><ArrowLeft size={20} /></button>{!ended && <button type="button" className="button button-secondary" disabled={controls.pending || connection === "offline"} onClick={() => void controls.setPaused(bundle.state.status !== "paused")}>{bundle.state.status === "paused" ? <><CirclePlay size={18} /> Resume</> : <><CirclePause size={18} /> Pause</>}</button>}<button type="button" className="round-control next-control" aria-label="Next slide" disabled={ended ? reviewSongIndex === bundle.songs.length - 1 && reviewSectionIndex >= reviewSections.length - 1 : controls.pending || connection === "offline" || currentSongPosition === bundle.songs.length - 1 && currentSectionPosition === sections.length - 1} onClick={() => ended ? moveReview(1) : controls.next()}><ArrowRight size={20} /></button>{!ended && <button type="button" className="button button-ghost end-control" disabled={controls.pending || connection === "offline"} onClick={() => setConfirmEndSession(true)}><Square size={15} /> Stop</button>}</div>{immersiveSetListOpen && <><button type="button" className="session-immersive-backdrop" onClick={() => setImmersiveSetListOpen(false)} aria-label="Close set list" /><aside className="session-immersive-setlist"><header><b>Set list</b><button type="button" onClick={() => setImmersiveSetListOpen(false)} aria-label="Close set list"><X size={17} /></button></header><ol>{bundle.songs.map((item, songIndex) => { const itemSections = getSongSections(item); const current = item.id === reviewSong?.id; return <li key={item.id} className={current ? "is-current" : ""}><button type="button" disabled={!ended && (!manager || controls.pending || connection === "offline")} onClick={() => { if (ended) setReviewPosition({ song: songIndex, section: 0 }); else void controls.change(songIndex, 0) }}><span>{String(songIndex + 1).padStart(2, "0")}</span><span><b>{item.snapshot.title}</b><small>{item.snapshot.original_key ? `Key ${item.snapshot.original_key} / ` : ""}{itemSections.length} sections</small></span></button>{current && <div>{itemSections.map((itemSection, sectionIndex) => <button type="button" key={`${item.id}-immersive-${sectionIndex}`} className={sectionIndex === reviewSectionIndex ? "is-active" : ""} disabled={!ended && (!manager || controls.pending || connection === "offline")} onClick={() => { if (ended) setReviewPosition({ song: songIndex, section: sectionIndex }); else void controls.change(songIndex, sectionIndex) }}>{itemSection.name}</button>)}</div>}</li>})}</ol></aside></>}</div>, document.body)}<SessionPrintSheet bundle={bundle} /><SessionConfirmDialog open={confirmEndSession} title="End this live session?" description={<>Everyone in <strong>{bundle.roomName}</strong> will see the session end. Its set list and attendance will remain available in session history.</>} confirmLabel="End session" busy={controls.pending} error={controls.pending ? undefined : controls.error} onCancel={() => setConfirmEndSession(false)} onConfirm={() => { setConfirmEndSession(false); void controls.end() }} /></main>
}

type MemberDisplayPreferences = { showChords: boolean; transpose: number; fontSize: number; theme: 'dark' | 'light' | 'system'; autoScroll: boolean; autoScrollSpeed: number; keepScreenAwake: boolean; orientation: 'auto' | 'portrait' | 'landscape' }

export function MemberDisplayPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { bundle, loading, error, connection, reload, refresh, refreshMemberAccess } = useSessionBundle(id)
  const [displayPreferences, setDisplayPreferences] = useState<MemberDisplayPreferences>({ showChords: true, transpose: 0, fontSize: 28, theme: 'dark', autoScroll: false, autoScrollSpeed: 25, keepScreenAwake: false, orientation: 'auto' })
  const displayPreferencesRef = useRef(displayPreferences)
  const savedPreferencesRef = useRef(displayPreferences)
  const preferenceSaveQueue = useRef<Promise<void>>(Promise.resolve())
  const [showMobileControls, setShowMobileControls] = useState(false)
  const [systemTheme, setSystemTheme] = useState<'dark' | 'light'>('dark')
  const [autoScrollSpeedAvailable, setAutoScrollSpeedAvailable] = useState(true)
  const [leaving, setLeaving] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [leaveError, setLeaveError] = useState('')
  const [displayPreferenceError, setDisplayPreferenceError] = useState('')
  const [orientationMessage, setOrientationMessage] = useState('')
  const [rejoining, setRejoining] = useState(false)
  const [rejoinError, setRejoinError] = useState('')
  const [reviewPosition, setReviewPosition] = useState<{ song: number; section: number } | null>(null)
  const sections = useMemo(() => getSongSections(bundle ? activeSong(bundle) : null), [bundle])
  const song = bundle ? activeSong(bundle) : null
  const position = bundle ? Math.min(bundle.state.current_section_position, sections.length - 1) : 0
  const ended = bundle?.state.status === 'ended'
  const storedSongIndex = bundle ? bundle.songs.findIndex((item) => item.id === song?.id) : -1
  const reviewSongIndex = ended && bundle ? reviewPosition?.song ?? Math.max(0, storedSongIndex) : Math.max(0, storedSongIndex)
  const displaySong = ended && bundle ? bundle.songs[reviewSongIndex] ?? null : song
  const displaySections = ended ? getSongSections(displaySong) : sections
  const displayPosition = ended && bundle ? Math.max(0, Math.min(reviewPosition?.section ?? bundle.state.current_section_position, displaySections.length - 1)) : position
  const displaySection = displaySections[displayPosition] ?? displaySections[0]!
  function moveReview(direction: -1 | 1) {
    if (!ended || !bundle || bundle.songs.length === 0) return
    const sectionTarget = displayPosition + direction
    if (sectionTarget >= 0 && sectionTarget < displaySections.length) {
      setReviewPosition({ song: reviewSongIndex, section: sectionTarget })
      return
    }
    const nextSongIndex = reviewSongIndex + direction
    const targetSong = bundle.songs[nextSongIndex]
    if (!targetSong) return
    const targetSections = getSongSections(targetSong)
    setReviewPosition({ song: nextSongIndex, section: direction > 0 ? 0 : targetSections.length - 1 })
  }
  useEndedSessionReviewKeys(ended, moveReview)
  useEffect(() => {
    let alive = true
    async function loadPreferences() {
      if (!supabase || !user) return
      let { data, error: preferenceLoadError } = await supabase.from('member_preferences').select('show_chords,transpose_semitones,font_size,theme,auto_scroll,auto_scroll_speed,keep_screen_awake,orientation').eq('user_id', user.id).maybeSingle()
      if (preferenceLoadError?.message.toLowerCase().includes('auto_scroll_speed')) {
        setAutoScrollSpeedAvailable(false)
        const fallback = await supabase.from('member_preferences').select('show_chords,transpose_semitones,font_size,theme,auto_scroll,keep_screen_awake,orientation').eq('user_id', user.id).maybeSingle()
        data = fallback.data as typeof data
      } else setAutoScrollSpeedAvailable(true)
      if (alive && data) {
        const preferences: MemberDisplayPreferences = { showChords: data.show_chords, transpose: data.transpose_semitones, fontSize: data.font_size, theme: data.theme, autoScroll: data.auto_scroll, autoScrollSpeed: 'auto_scroll_speed' in data ? data.auto_scroll_speed ?? 25 : 25, keepScreenAwake: data.keep_screen_awake, orientation: data.orientation }
        displayPreferencesRef.current = preferences
        savedPreferencesRef.current = preferences
        setDisplayPreferences(preferences)
      }
    }
    void loadPreferences()
    return () => { alive = false }
  }, [user])
  useEffect(() => {
    const preference = window.matchMedia('(prefers-color-scheme: light)')
    const syncTheme = () => setSystemTheme(preference.matches ? 'light' : 'dark')
    syncTheme()
    preference.addEventListener('change', syncTheme)
    return () => preference.removeEventListener('change', syncTheme)
  }, [])
  function updateDisplayPreferences(patch: Partial<MemberDisplayPreferences>) {
    if (!supabase || !user) return
    const client = supabase
    const userId = user.id
    const next = { ...displayPreferencesRef.current, ...patch }
    displayPreferencesRef.current = next
    setDisplayPreferenceError('')
    setDisplayPreferences(next)
    const saveLatest = async () => {
      const snapshot = displayPreferencesRef.current
      const { error: ensureError } = await client.from('member_preferences').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true })
      const { error: saveError } = ensureError ? { error: ensureError } : await client.from('member_preferences').update({ show_chords: snapshot.showChords, transpose_semitones: snapshot.transpose, font_size: snapshot.fontSize, theme: snapshot.theme, auto_scroll: snapshot.autoScroll, ...(autoScrollSpeedAvailable ? { auto_scroll_speed: snapshot.autoScrollSpeed } : {}), keep_screen_awake: snapshot.keepScreenAwake, orientation: snapshot.orientation }).eq('user_id', userId)
      if (saveError) {
        setDisplayPreferenceError(saveError.message)
        if (displayPreferencesRef.current === snapshot) {
          displayPreferencesRef.current = savedPreferencesRef.current
          setDisplayPreferences(savedPreferencesRef.current)
        }
      } else {
        savedPreferencesRef.current = snapshot
        if (displayPreferencesRef.current === snapshot) setDisplayPreferenceError('')
      }
    }
    preferenceSaveQueue.current = preferenceSaveQueue.current.then(saveLatest, saveLatest)
  }
  useEffect(() => {
    if (!displayPreferences.autoScroll) return
    let frame = 0
    let previousTime = 0
    const step = (time: number) => {
      if (document.visibilityState !== 'visible') { previousTime = 0; frame = 0; return }
      if (previousTime) {
        const elapsed = Math.min(100, time - previousTime)
        const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2
        if (!bottom) window.scrollBy({ top: displayPreferences.autoScrollSpeed * elapsed / 1000, behavior: 'instant' })
      }
      previousTime = time
      frame = window.requestAnimationFrame(step)
    }
    const start = () => {
      if (document.visibilityState === 'visible' && !frame) frame = window.requestAnimationFrame(step)
      else if (document.visibilityState !== 'visible' && frame) { window.cancelAnimationFrame(frame); frame = 0; previousTime = 0 }
    }
    start()
    document.addEventListener('visibilitychange', start)
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', start)
    }
  }, [displayPreferences.autoScroll, displayPreferences.autoScrollSpeed, bundle?.state.revision])
  useEffect(() => {
    const wakeNavigator = navigator as NavigatorWithWakeLock
    if (!displayPreferences.keepScreenAwake || !wakeNavigator.wakeLock || !bundle) return
    let active = true
    let sentinel: WakeLockSentinelLike | null = null
    async function requestWakeLock() {
      if (!active || document.visibilityState !== 'visible' || sentinel) return
      try { sentinel = await wakeNavigator.wakeLock!.request('screen') } catch { /* Device or browser denied wake lock. */ }
    }
    function onVisibilityChange() {
      if (document.visibilityState === 'visible') void requestWakeLock()
      else if (sentinel) { void sentinel.release(); sentinel = null }
    }
    void requestWakeLock()
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => { active = false; document.removeEventListener('visibilitychange', onVisibilityChange); if (sentinel) void sentinel.release() }
  }, [displayPreferences.keepScreenAwake, bundle?.session.id])
  useEffect(() => {
    const orientation = (window.screen as Partial<OrientationScreen>).orientation
    if (displayPreferences.orientation === 'auto') { orientation?.unlock?.(); setOrientationMessage(''); return }
    if (!orientation?.lock) { setOrientationMessage('Screen orientation lock is not supported by this browser.'); return }
    let active = true
    void orientation.lock(displayPreferences.orientation).then(() => {
      if (active) setOrientationMessage('')
    }).catch(() => {
      if (active) setOrientationMessage('This device did not allow the requested orientation. Try fullscreen or rotate the device manually.')
    })
    return () => { active = false; orientation.unlock?.() }
  }, [displayPreferences.orientation])
  async function leaveSession() {
    if (!supabase || !bundle || leaving) return
    setLeaveError('')
    setConfirmLeave(true)
  }
  async function confirmLeaveSession() {
    if (!supabase || !bundle || leaving) return
    setLeaving(true); setLeaveError('')
    try {
      const { error: rpcError } = await supabase.rpc('leave_room_session', { p_session_id: bundle.session.id })
      if (rpcError) setLeaveError(rpcError.message)
      else navigate(`/rooms/${bundle.session.room_id}`)
    } catch (leaveError) { setLeaveError(leaveError instanceof Error ? leaveError.message : 'Could not leave this live session.') }
    finally { setLeaving(false) }
  }
  async function rejoinSession() {
    if (!supabase || !bundle || rejoining) return
    setRejoining(true); setRejoinError('')
    const { error: rpcError } = await supabase.rpc('rejoin_room_session', { p_session_id: bundle.session.id })
    setRejoining(false)
    if (rpcError) { setRejoinError(rpcError.message); return }
    await refresh()
  }
  const currentSessionMember = bundle?.members.find((member) => member.user_id === user?.id)
  useEffect(() => {
    if (!user?.id || !currentSessionMember || currentSessionMember.left_at || bundle?.state.status === 'ended' || connection === 'connected') return
    if (connection === 'offline') return
    let active = true
    let timer = 0
    const checkAccess = () => {
      if (active && document.visibilityState === 'visible' && navigator.onLine) void refreshMemberAccess(user.id)
    }
    const schedule = () => {
      timer = window.setTimeout(() => {
        checkAccess()
        if (active) schedule()
      }, 20_000 + Math.random() * 15_000)
    }
    checkAccess()
    schedule()
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkAccess()
    }
    window.addEventListener('online', checkAccess)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      active = false
      window.clearTimeout(timer)
      window.removeEventListener('online', checkAccess)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [bundle?.session.id, bundle?.state.status, connection, currentSessionMember?.left_at, refreshMemberAccess, user?.id])
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Connecting to presentation...</div>
  if (!bundle) return <main className="member-display-page"><section className="session-load-recovery"><p className="song-error">{error || 'The live session could not be loaded.'}</p><button className="button button-secondary" onClick={() => void reload()}>Try again</button><ButtonLink to="/rooms" variant="secondary">Back to rooms</ButtonLink></section></main>
  if (bundle.state.status !== 'ended' && (!currentSessionMember || currentSessionMember.left_at)) {
    const removed = currentSessionMember?.departure_reason === 'removed'
    return <main className="member-display-page"><div className="session-departed-card"><span className={`session-status ${currentSessionMember ? 'status-paused' : 'status-live'}`}>{currentSessionMember ? 'SESSION ACCESS ENDED' : 'LIVE SESSION'}</span><h1>{currentSessionMember ? 'You are no longer in this session.' : 'Join the live presentation.'}</h1><p>{removed ? 'A room manager removed you from this session. This screen will resume automatically if the host restores your access.' : currentSessionMember ? 'Your room membership is active, so you can rejoin this session.' : 'Your room membership is active. Join the live presentation to follow along.'}</p>{rejoinError && <p className="session-inline-error" role="alert">{rejoinError}</p>}{!removed && <button className="button button-primary" disabled={rejoining} onClick={() => void rejoinSession()}>{rejoining ? <LoaderCircle className="spin" size={14} /> : null} {currentSessionMember ? 'Rejoin session' : 'Join session'}</button>}<ButtonLink to={`/rooms/${bundle.session.room_id}`} variant="secondary">Return to room <ArrowRight size={14} /></ButtonLink></div></main>
  }
  const resolvedTheme = displayPreferences.theme === 'system' ? systemTheme : displayPreferences.theme
  return <main className={`member-display-page theme-${resolvedTheme}`}><header className="member-display-top"><Link className="brand" to={`/rooms/${bundle.session.room_id}`}><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><div className={`member-display-status ${showMobileControls ? 'show-mobile-controls' : ''}`}><ConnectionBadge status={connection} /><Link className="button button-ghost display-settings-link" to="/settings" aria-label="Personal settings"><Settings size={15} /></Link><button className="button button-ghost member-display-more" aria-expanded={showMobileControls} onClick={() => setShowMobileControls((open) => !open)}><SlidersHorizontal size={14} /> More</button><button className="button button-ghost" onClick={() => void updateDisplayPreferences({ showChords: !displayPreferences.showChords })}>{displayPreferences.showChords ? 'Hide chords' : 'Show chords'}</button><button className="button button-ghost transpose-step" aria-label="Transpose down" onClick={() => void updateDisplayPreferences({ transpose: Math.max(-11, displayPreferences.transpose - 1) })}>ÃƒÆ’Ã‚Â¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢</button><span className="transpose-current">{displayPreferences.transpose > 0 ? `+${displayPreferences.transpose}` : displayPreferences.transpose}</span><button className="button button-ghost transpose-step" aria-label="Transpose up" onClick={() => void updateDisplayPreferences({ transpose: Math.min(11, displayPreferences.transpose + 1) })}>+</button><button className="button button-ghost autoscroll-toggle" onClick={() => void updateDisplayPreferences({ autoScroll: !displayPreferences.autoScroll })}>{displayPreferences.autoScroll ? 'Stop scroll' : 'Auto scroll'}</button><button className="button button-ghost autoscroll-toggle" onClick={() => void updateDisplayPreferences({ keepScreenAwake: !displayPreferences.keepScreenAwake })}>{displayPreferences.keepScreenAwake ? "Keep awake: on" : "Keep awake: off"}</button>{autoScrollSpeedAvailable && <><button className="button button-ghost autoscroll-speed-control" aria-label="Decrease auto-scroll speed" disabled={displayPreferences.autoScrollSpeed <= 10} onClick={() => void updateDisplayPreferences({ autoScrollSpeed: Math.max(10, displayPreferences.autoScrollSpeed - 5) })}>ÃƒÆ’Ã‚Â¢Ãƒâ€¹Ã¢â‚¬Â ÃƒÂ¢Ã¢â€šÂ¬Ã¢â€žÂ¢</button><span className="autoscroll-speed-value">{displayPreferences.autoScrollSpeed} px/s</span><button className="button button-ghost autoscroll-speed-control" aria-label="Increase auto-scroll speed" disabled={displayPreferences.autoScrollSpeed >= 80} onClick={() => void updateDisplayPreferences({ autoScrollSpeed: Math.min(80, displayPreferences.autoScrollSpeed + 5) })}>+</button></>}<label className="display-orientation"><span className="sr-only">Screen orientation</span><select aria-label="Screen orientation" value={displayPreferences.orientation} onChange={(event) => void updateDisplayPreferences({ orientation: event.target.value as typeof displayPreferences.orientation })}><option value="auto">Auto</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>{bundle.state.status === 'ended' && <button className="button button-ghost" onClick={() => window.print()}><Printer size={14} /> Print set / PDF</button>}{bundle.state.status !== 'ended' && <button className="button button-ghost leave-session-button" disabled={leaving} onClick={() => void leaveSession()}>{leaving ? <LoaderCircle className="spin" size={13} /> : null} Leave session</button>}</div></header>{leaveError && <p className="session-inline-error member-leave-error" role="alert">{leaveError}</p>}{displayPreferenceError && <p className="session-inline-error member-leave-error" role="alert">Settings could not be saved: {displayPreferenceError}</p>}{orientationMessage && <p className="member-orientation-message" role="status">{orientationMessage}</p>}<div className="member-display-content" style={{ '--member-font-size': `${displayPreferences.fontSize}px` } as CSSProperties}><div className="member-display-kicker"><span className={`session-status status-${bundle.state.status}`}>{bundle.state.status === 'ended' ? 'SESSION ENDED' : bundle.state.status === 'paused' ? 'PAUSED' : 'LIVE'}</span><span>{bundle.roomName}</span></div>{serviceContext(bundle) && <p className="member-service-context">{serviceContext(bundle)}</p>}<MemberLiveCueInbox sessionId={bundle.session.id} sessionEnded={ended} /><CurrentSlide song={displaySong} section={displaySection} index={displayPosition} total={displaySections.length} showArtist={false} showKey={false} showChords={displayPreferences.showChords} transpose={displayPreferences.transpose} /><div className="member-slide-details"><span>{displaySong?.snapshot.artist || 'Artist not listed'}</span>{displaySong?.snapshot.original_key && <span>SET KEY <b>{displaySong.snapshot.original_key}</b></span>}{displaySong?.snapshot.original_key && <span>DISPLAY KEY <b>{transposeChord(displaySong.snapshot.original_key, displayPreferences.transpose)}</b></span>}{displaySong?.snapshot.bpm && <span>{displaySong.snapshot.bpm} BPM</span>}</div><PrivateSongNote roomSongId={displaySong?.id ?? null} /><footer className="member-display-footer">{ended ? <div className="member-review-controls"><button className="round-control" aria-label="Previous slide" disabled={reviewSongIndex === 0 && displayPosition === 0} onClick={() => moveReview(-1)}><ArrowLeft size={16} /></button><span>SONG {reviewSongIndex + 1} / {bundle.songs.length} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· SECTION {displayPosition + 1} / {displaySections.length}</span><button className="round-control next-control" aria-label="Next slide" disabled={reviewSongIndex === bundle.songs.length - 1 && displayPosition >= displaySections.length - 1} onClick={() => moveReview(1)}><ArrowRight size={16} /></button></div> : <><span>SLIDE {String(position + 1).padStart(2, '0')} / {String(sections.length).padStart(2, '0')}</span><span><Radio size={13} /> Following the host</span></>}</footer></div><SessionPrintSheet bundle={bundle} /><SessionConfirmDialog open={confirmLeave} title="Leave this live session?" description={<>You will leave the presentation and return to the room. You can rejoin while your room membership remains active.</>} confirmLabel="Leave session" busy={leaving} error={leaveError} onCancel={() => { setConfirmLeave(false); setLeaveError("") }} onConfirm={() => void confirmLeaveSession()} /></main>
}

export function ProjectorDisplayPage() {
  const { id = '' } = useParams()
  const { bundle, loading, error, connection, reload } = useSessionBundle(id)
  const [fullscreen, setFullscreen] = useState(false)
  const [reviewPosition, setReviewPosition] = useState<{ song: number; section: number } | null>(null)
  const sections = useMemo(() => getSongSections(bundle ? activeSong(bundle) : null), [bundle])
  const song = bundle ? activeSong(bundle) : null
  const position = bundle ? Math.min(bundle.state.current_section_position, sections.length - 1) : 0
  const ended = bundle?.state.status === 'ended'
  const storedSongIndex = bundle ? bundle.songs.findIndex((item) => item.id === song?.id) : -1
  const reviewSongIndex = ended ? reviewPosition?.song ?? Math.max(0, storedSongIndex) : Math.max(0, storedSongIndex)
  const displaySong = ended && bundle ? bundle.songs[reviewSongIndex] ?? null : song
  const displaySections = ended ? getSongSections(displaySong) : sections
  const displayPosition = ended && bundle ? Math.max(0, Math.min(reviewPosition?.section ?? bundle.state.current_section_position, displaySections.length - 1)) : position
  const displaySection = displaySections[displayPosition] ?? displaySections[0]!
  function moveReview(direction: -1 | 1) {
    if (!ended || !bundle || bundle.songs.length === 0) return
    const sectionTarget = displayPosition + direction
    if (sectionTarget >= 0 && sectionTarget < displaySections.length) {
      setReviewPosition({ song: reviewSongIndex, section: sectionTarget })
      return
    }
    const nextSongIndex = reviewSongIndex + direction
    const targetSong = bundle.songs[nextSongIndex]
    if (!targetSong) return
    const targetSections = getSongSections(targetSong)
    setReviewPosition({ song: nextSongIndex, section: direction > 0 ? 0 : targetSections.length - 1 })
  }
  useEndedSessionReviewKeys(ended, moveReview)
  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  async function toggleFullscreen() {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.querySelector<HTMLElement>('.projector-page')?.requestFullscreen().catch(() => {})
  }
  if (loading) return <div className="song-loading full-height">Connecting projector display...</div>
  if (!bundle) return <main className="projector-page"><section className="session-load-recovery"><p className="song-error">{error || 'The projector session could not be loaded.'}</p><button className="button button-secondary" onClick={() => void reload()}>Try again</button><ButtonLink to="/sessions" variant="secondary">Back to sessions</ButtonLink></section></main>
  return <main className="projector-page"><header className="projector-toolbar"><span className="projector-brand">PRAISELY <i>ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â·</i> {bundle.roomName}</span><span className={`session-status status-${bundle.state.status}`}>{bundle.state.status === 'ended' ? 'SESSION ENDED' : bundle.state.status === 'paused' ? 'PAUSED' : 'LIVE'}</span><ConnectionBadge status={connection} /><Link className="button button-ghost projector-exit" to={`/sessions/${bundle.session.id}/host`}><ArrowLeft size={14} /> Back to live session</Link><button className="button button-ghost projector-fullscreen" onClick={() => void toggleFullscreen()}><Maximize2 size={14} /> {fullscreen ? 'Exit full screen' : 'Full screen'}</button></header><div className="projector-content"><CurrentSlide song={displaySong} section={displaySection} index={displayPosition} total={displaySections.length} showArtist={false} showKey={false} showChords={false} /><footer><span>{bundle.session.title || bundle.roomName}</span>{serviceContext(bundle) && <span className="projector-service-context">{serviceContext(bundle)}</span>}{ended ? <div className="projector-review-controls"><button className="round-control" aria-label="Previous slide" disabled={reviewSongIndex === 0 && displayPosition === 0} onClick={() => moveReview(-1)}><ArrowLeft size={18} /></button><span>SONG {reviewSongIndex + 1} / {bundle.songs.length} ÃƒÆ’Ã¢â‚¬Å¡Ãƒâ€šÃ‚Â· SECTION {displayPosition + 1} / {displaySections.length}</span><button className="round-control next-control" aria-label="Next slide" disabled={reviewSongIndex === bundle.songs.length - 1 && displayPosition >= displaySections.length - 1} onClick={() => moveReview(1)}><ArrowRight size={18} /></button></div> : <span>SLIDE {String(position + 1).padStart(2, '0')} / {String(sections.length).padStart(2, '0')}</span>}</footer></div></main>
}
