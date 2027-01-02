import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, CalendarDays, Check, ChevronDown, ChevronUp, CirclePlus, Copy, LockKeyhole, Music2, Plus, Printer, QrCode, Save, Search, Share2, Trash2, UsersRound, X } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { QRCodeSVG } from 'qrcode.react'
import { z } from 'zod'
import { ButtonLink } from '../../components/ui/button'
import { supabase } from '../../lib/supabase/client'
import { downloadServiceCalendar } from '../../lib/calendar'
import { useAuth } from '../auth/auth-provider'
import { ChordProPreview, keyTransposition, majorKeyOptions, minorKeyOptions, transposeChordPro } from '../songs/chordpro'

type RoomSummary = { id: string; owner_id?: string; organization_id?: string | null; name: string; description: string | null; visibility: string; require_approval: boolean; service_date?: string | null; service_time?: string | null; service_location?: string | null; archived_at?: string | null; updated_at: string; membershipStatus?: string | null }
type SongChoice = { id: string; owner_id: string; organization_id: string | null; title: string; artist: string | null; original_key: string | null; bpm: number | null; genre: string | null; composer: string | null; time_signature: string | null; description: string | null; copyright_info: string | null }
type SongSectionSnapshot = { name: string; position: number; chordpro: string }
type SongSnapshot = SongChoice & {
  sections: SongSectionSnapshot[]
  transpose_base?: { original_key: string | null; sections: SongSectionSnapshot[] }
}
type PlaylistItem = { source_song_id: string | null; snapshot: SongSnapshot }
type CoHostPermissions = { manage_playlist: boolean; manage_invitations: boolean; manage_members: boolean; control_session: boolean; end_session: boolean; send_cues: boolean; target_cues: boolean; cancel_cues: boolean }
type RoomMember = { id: string; user_id: string; role: string; status: string; created_at: string; co_host_permissions: CoHostPermissions; display_name?: string | null; full_name?: string | null; instrument_role?: string | null; avatar_url?: string | null }
const defaultCoHostPermissions: CoHostPermissions = { manage_playlist: true, manage_invitations: true, manage_members: false, control_session: true, end_session: false, send_cues: true, target_cues: true, cancel_cues: true }

function RoomTopbar({ children }: { children?: ReactNode }) {
  return <header className="song-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><nav><Link to="/dashboard">Workspace</Link><Link to="/rooms">Rooms</Link><Link to="/rooms/archived">Archived</Link></nav><div className="song-topbar-action">{children}</div></header>
}

function RoomError({ message }: { message: string }) { return <div className="song-error" role="alert">{message}</div> }

function RoomRequestCancelDialog({ room, busy, onCancel, onConfirm }: { room: RoomSummary | null; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  if (!room) return null
  return createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="room-request-cancel-title"><button type="button" className="org-delete-close" disabled={busy} onClick={onCancel} aria-label="Close request cancellation"><X size={17} /></button><span className="org-member-confirm-icon"><UsersRound size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> ROOM ACCESS</p><h2 id="room-request-cancel-title">Cancel this room request?</h2><p>Your request to join <strong>{room.name}</strong> will be removed. You can request access again later.</p><div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={busy} onClick={onCancel}>Keep request</button><button type="button" className="button button-danger" disabled={busy} onClick={onConfirm}>{busy ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}{busy ? 'Canceling request…' : 'Cancel request'}</button></div></section></div>, document.body)
}

function RoomMemberRemovalDialog({ memberName, roomName, busy, onCancel, onConfirm }: { memberName: string | null; roomName: string; busy: boolean; onCancel: () => void; onConfirm: () => void }) {
  if (!memberName) return null
  return createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="room-member-remove-title"><button type="button" className="org-delete-close" disabled={busy} onClick={onCancel} aria-label="Close member removal confirmation"><X size={17} /></button><span className="org-member-confirm-icon"><UsersRound size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> ROOM ACCESS</p><h2 id="room-member-remove-title">Remove this member?</h2><p><strong>{memberName}</strong> will lose access to <strong>{roomName}</strong>, its playlist, and live sessions. If a session is active, they will be removed from it too.</p><div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={busy} onClick={onCancel}>Keep member</button><button type="button" className="button button-danger" disabled={busy} onClick={onConfirm}>{busy ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}{busy ? 'Removing member…' : 'Remove member'}</button></div></section></div>, document.body)
}

function RoomActionConfirmDialog({ open, title, description, confirmLabel, busy, error, onCancel, onConfirm }: { open: boolean; title: string; description: ReactNode; confirmLabel: string; busy: boolean; error?: string; onCancel: () => void; onConfirm: () => void }) {
  if (!open) return null
  return createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onCancel() }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="room-action-confirm-title"><button type="button" className="org-delete-close" disabled={busy} onClick={onCancel} aria-label="Close room action confirmation"><X size={17} /></button><span className="org-member-confirm-icon"><LockKeyhole size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> ROOM SETTINGS</p><h2 id="room-action-confirm-title">{title}</h2><p>{description}</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={busy} onClick={onCancel}>Go back</button><button type="button" className="button button-danger" disabled={busy} onClick={onConfirm}>{busy ? <LoaderCircle className="spin" size={14} /> : <Check size={14} />}{busy ? 'Updating room…' : confirmLabel}</button></div></section></div>, document.body)
}

function PlaylistItemRemovalDialog({ item, onCancel, onConfirm }: { item: PlaylistItem | null; onCancel: () => void; onConfirm: () => void }) {
  if (!item) return null
  return createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}><section className="org-member-confirm playlist-item-remove-dialog" role="dialog" aria-modal="true" aria-labelledby="playlist-item-remove-title"><button type="button" className="org-delete-close" onClick={onCancel} aria-label="Close song removal confirmation"><X size={17} /></button><span className="org-member-confirm-icon"><Music2 size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> ROOM PLAYLIST</p><h2 id="playlist-item-remove-title">Remove this song from the set?</h2><p><strong>{item.snapshot.title}</strong> will be removed from the room playlist draft. The original library song stays unchanged, and the saved room set changes only when you save the playlist.</p><div className="org-member-confirm-actions"><button type="button" className="button button-secondary" onClick={onCancel}>Keep song</button><button type="button" className="button button-danger" onClick={onConfirm}><Trash2 size={14} /> Remove from set</button></div></section></div>, document.body)
}

function RoomPlaylistLeaveDialog({ open, roomName, error, onCancel, onLeave }: { open: boolean; roomName: string; error: string; onCancel: () => void; onLeave: () => void }) {
  if (!open) return null
  return createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}><section className="org-member-confirm playlist-leave-dialog" role="dialog" aria-modal="true" aria-labelledby="playlist-leave-title"><button type="button" className="org-delete-close" onClick={onCancel} aria-label="Close playlist leave confirmation"><X size={17} /></button><span className="org-member-confirm-icon"><Music2 size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SET PREPARATION</p><h2 id="playlist-leave-title">Leave with unsaved changes?</h2><p>Your draft for <strong>{roomName}</strong> will stay on this device. The room and its next live session will continue using the last playlist saved to the room.</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" onClick={onCancel}>Keep editing</button><button type="button" className="button button-primary" onClick={onLeave}>Leave with draft</button></div></section></div>, document.body)
}

async function edgeFunctionErrorMessage(error: { message: string; context?: unknown }) {
  if (error.context instanceof Response) {
    try {
      const text = await error.context.clone().text()
      if (text) {
        try {
          const body = JSON.parse(text) as { error?: unknown; message?: unknown; detail?: unknown }
          const message = [body.error, body.message, body.detail].find((value): value is string => typeof value === 'string' && value.trim().length > 0)
          if (message) return message
        } catch { return text.slice(0, 300) }
      }
    } catch { /* Keep the Supabase Functions error when its response body cannot be read. */ }
  }
  return error.message
}

export function RoomListPage() {
  const { user } = useAuth()
  const [rooms, setRooms] = useState<RoomSummary[]>([])
  const [roomQuery, setRoomQuery] = useState('')
  const [serviceFilter, setServiceFilter] = useState<'all' | 'upcoming' | 'unscheduled'>('all')
  const [cancelingRequest, setCancelingRequest] = useState('')
  const [requestToCancel, setRequestToCancel] = useState<RoomSummary | null>(null)
  const [retryingRequest, setRetryingRequest] = useState('')
  const [requestingOrganizationRoom, setRequestingOrganizationRoom] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const loadSequence = useRef(0)
  const load = useCallback(async (showLoading = true) => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to load rooms.'); setLoading(false); return }
    if (showLoading) setLoading(true)
    setError('')
    try {
      const [roomResult, membershipResult] = await Promise.all([
        supabase.from('rooms').select('id,owner_id,organization_id,name,description,visibility,require_approval,service_date,service_time,service_location,updated_at').is('archived_at', null).order('updated_at', { ascending: false }),
        user ? supabase.from('room_memberships').select('room_id,status').eq('user_id', user.id) : Promise.resolve({ data: [], error: null }),
      ])
      if (requestId !== loadSequence.current) return
      if (roomResult.error || membershipResult.error) { setError(roomResult.error?.message ?? membershipResult.error?.message ?? 'Rooms could not be loaded.'); return }
      const statusByRoom = new Map((membershipResult.data ?? []).map((membership) => [membership.room_id, membership.status]))
      setRooms((roomResult.data ?? []).map((room) => ({ ...room, membershipStatus: statusByRoom.get(room.id) ?? null })))
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load rooms. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [user])
  useEffect(() => {
    void load()
    return () => { loadSequence.current += 1 }
  }, [load])
  async function cancelRequest(room: RoomSummary) {
    if (!supabase || room.membershipStatus !== 'pending' || cancelingRequest) return
    setRequestToCancel(room)
  }
  async function confirmCancelRequest() {
    const room = requestToCancel
    if (!supabase || !user?.id || room?.membershipStatus !== 'pending' || cancelingRequest) return
    setCancelingRequest(room.id)
    setError('')
    try {
      const { data, error: cancelError } = await supabase.from('room_memberships').delete().eq('room_id', room.id).eq('user_id', user.id).eq('status', 'pending').select('room_id').maybeSingle()
      if (cancelError) setError(cancelError.message)
      else if (!data) setError('This room request changed before it could be canceled. Refresh the page and try again.')
      else { setRequestToCancel(null); await load(false) }
    } catch (cancelError) {
      setError(cancelError instanceof Error ? cancelError.message : 'Could not cancel this room request.')
    } finally { setCancelingRequest('') }
  }
  async function retryRequest(room: RoomSummary) {
    if (!supabase || !user?.id || room.membershipStatus !== 'revoked' || retryingRequest) return
    setRetryingRequest(room.id); setError('')
    try {
      if (room.visibility === 'organization' && room.organization_id) {
        const { data, error: retryError } = await supabase.rpc('request_organization_room_access', { p_room_id: room.id })
        if (retryError) setError(retryError.message)
        else setRooms((current) => current.map((item) => item.id === room.id ? { ...item, membershipStatus: data === 'active' ? 'active' : 'pending' } : item))
      } else {
        const { data, error: retryError } = await supabase.from('room_memberships').update({ status: 'pending' }).eq('room_id', room.id).eq('user_id', user.id).eq('status', 'revoked').select('room_id').maybeSingle()
        if (retryError) setError(retryError.message)
        else if (data) setRooms((current) => current.map((item) => item.id === room.id ? { ...item, membershipStatus: 'pending' } : item))
        else setError('This room request changed before it could be sent. Refresh the page and try again.')
      }
    } catch (retryError) {
      setError(retryError instanceof Error ? retryError.message : 'Could not resend this room access request.')
    } finally { setRetryingRequest('') }
  }
  async function requestOrganizationRoom(room: RoomSummary) {
    if (!supabase || !room.organization_id || requestingOrganizationRoom) return
    setRequestingOrganizationRoom(room.id); setError('')
    try {
      const { data, error: requestError } = await supabase.rpc('request_organization_room_access', { p_room_id: room.id })
      if (requestError) { setError(requestError.message); return }
      setRooms((current) => current.map((item) => item.id === room.id ? { ...item, membershipStatus: data === 'active' ? 'active' : 'pending' } : item))
      await load(false)
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Could not request access to this organization room.')
    } finally {
      setRequestingOrganizationRoom('')
    }
  }
  const pendingRooms = rooms.filter((room) => room.membershipStatus === 'pending' || room.membershipStatus === 'revoked')
  useEffect(() => {
    if (!supabase || !user?.id) return
    const client = supabase
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    let alive = true
    const refreshRooms = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined
        if (alive) void load(false)
      }, 250)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshRooms()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const channel = client.channel(`room-list-memberships:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_memberships', filter: `user_id=eq.${user.id}` }, refreshRooms)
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
  }, [load, user?.id])
  const activeRooms = rooms.filter((room) => room.owner_id === user?.id || room.membershipStatus === 'active')
  const organizationRooms = rooms.filter((room) => room.owner_id !== user?.id && room.visibility === 'organization' && Boolean(room.organization_id) && room.membershipStatus === null)
  const today = new Date().toLocaleDateString('en-CA')
  const query = roomQuery.trim().toLowerCase()
  const visibleRooms = activeRooms.filter((room) => {
    const matchesText = !query || `${room.name} ${room.description ?? ''}`.toLowerCase().includes(query)
    const matchesService = serviceFilter === 'all' || (serviceFilter === 'upcoming' ? Boolean(room.service_date && room.service_date >= today) : !room.service_date)
    return matchesText && matchesService
  })
  return <main className="song-page"><RoomTopbar><ButtonLink to="/rooms/create"><Plus size={15} /> New room</ButtonLink></RoomTopbar><div className="song-content"><div className="song-heading-row"><div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR WORSHIP TEAMS</p><h1>Rooms</h1><p className="song-subtitle">Set up a reusable space for your people and playlists.</p></div><ButtonLink to="/rooms/create" size="lg"><CirclePlus size={17} /> Create a room</ButtonLink></div>{!loading && activeRooms.length > 0 && <div className="room-library-tools"><label className="song-search"><Search size={15} /><input value={roomQuery} onChange={(event) => setRoomQuery(event.target.value)} placeholder="Search rooms" aria-label="Search rooms" /></label><label className="room-service-filter"><span>Service</span><select value={serviceFilter} onChange={(event) => setServiceFilter(event.target.value as typeof serviceFilter)}><option value="all">All rooms</option><option value="upcoming">Upcoming service</option><option value="unscheduled">No date set</option></select><ChevronDown size={14} /></label><span className="room-filter-count">{visibleRooms.length} of {activeRooms.length}</span></div>}{error && <RoomError message={error} />}{loading ? <div className="song-loading"><LoaderCircle className="spin" size={19} /> Loading rooms…</div> : <>{visibleRooms.length > 0 && <div className="room-grid">{visibleRooms.map((room, index) => <Link className="room-card" to={`/rooms/${room.id}`} key={room.id}><div className="room-card-top"><span className="room-card-index">ROOM / {String(index + 1).padStart(2, '0')}</span><span className="room-private"><LockKeyhole size={12} /> {room.visibility}</span></div><h2>{room.name}</h2><p>{room.description || 'A space for your worship team.'}</p><div className="room-card-bottom"><span>{room.service_date ? `Service ${new Date(`${room.service_date}T12:00:00`).toLocaleDateString()}` : room.require_approval ? 'Approval required' : 'Members may join'}{room.service_time ? ` · ${new Date(`1970-01-01T${room.service_time.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}` : ''}{room.service_location ? ` · ${room.service_location}` : ''}</span><ArrowUpRight size={16} /></div></Link>)}</div>}{activeRooms.length > 0 && visibleRooms.length === 0 && <div className="room-filter-empty"><b>No rooms match these filters.</b><span>Try another name or service date.</span></div>}{pendingRooms.length > 0 && <section className="pending-requests-panel room-pending-requests"><header><span>ROOM ACCESS REQUESTS</span><b>{pendingRooms.length}</b></header>{pendingRooms.map((room) => { const isPending = room.membershipStatus === 'pending'; return <article key={room.id}><div><b>{room.name}</b><small>{isPending ? 'Your request is waiting for host approval.' : 'The host declined your request.'}</small></div><span className={`member-status ${isPending ? 'status-pending' : ''}`}>{isPending ? 'Pending' : 'Declined'}</span>{isPending ? <button className="button button-ghost pending-request-cancel" disabled={cancelingRequest === room.id} onClick={() => void cancelRequest(room)}>{cancelingRequest === room.id ? <LoaderCircle className="spin" size={13} /> : null}Cancel request</button> : <button className="button button-ghost pending-request-cancel" disabled={retryingRequest === room.id} onClick={() => void retryRequest(room)}>{retryingRequest === room.id ? <LoaderCircle className="spin" size={13} /> : null}{retryingRequest === room.id ? 'Sending…' : 'Request again'}</button>}</article> })}</section>}{organizationRooms.length > 0 && <section className="pending-requests-panel room-organization-access"><header><span>ORGANIZATION ROOMS</span><b>{organizationRooms.length}</b></header>{organizationRooms.map((room) => <article key={room.id}><div><b>{room.name}</b><small>{room.require_approval ? 'Request access and wait for a room manager to approve you.' : 'Join now with your organization membership.'}</small></div><span className="member-status">{room.require_approval ? 'Approval required' : 'Open to members'}</span><button type="button" className="button button-primary org-room-request-button" disabled={requestingOrganizationRoom === room.id} onClick={() => void requestOrganizationRoom(room)}>{requestingOrganizationRoom === room.id ? <><LoaderCircle className="spin" size={13} /> Joining…</> : room.require_approval ? 'Request access' : 'Join room'}</button>{room.organization_id && <ButtonLink to={`/organizations/${room.organization_id}`} variant="ghost">Organization <ArrowUpRight size={13} /></ButtonLink>}</article>)}</section>}{!activeRooms.length && !pendingRooms.length && !organizationRooms.length && <div className="song-empty"><span className="empty-icon"><UsersRound size={21} /></span><h2>Your first room is waiting.</h2><p>Create a room to organize a team and prepare a worship set.</p><ButtonLink to="/rooms/create"><Plus size={15} /> Create a room</ButtonLink></div>}</>}</div><RoomRequestCancelDialog room={requestToCancel} busy={Boolean(cancelingRequest)} onCancel={() => setRequestToCancel(null)} onConfirm={() => void confirmCancelRequest()} /></main>
}

export function ArchivedRoomsPage() {
  const [rooms, setRooms] = useState<RoomSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)
  useEffect(() => {
    let alive = true
    async function load() {
      setLoading(true); setError('')
      try {
        if (!supabase) { setError('Connect Supabase to load archived rooms.'); return }
        const { data, error: fetchError } = await supabase.from('rooms').select('id,name,description,visibility,require_approval,archived_at,updated_at').not('archived_at', 'is', null).order('archived_at', { ascending: false })
        if (!alive) return
        if (fetchError) setError(fetchError.message)
        else setRooms(data ?? [])
      } catch (loadError) {
        if (alive) setError(loadError instanceof Error ? loadError.message : 'Could not load archived rooms. Check your connection and try again.')
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => { alive = false }
  }, [retryKey])
  return <main className="song-page"><RoomTopbar><ButtonLink to="/rooms" variant="secondary">Active rooms</ButtonLink></RoomTopbar><div className="song-content"><Link className="song-back" to="/rooms"><ArrowLeft size={14} /> Active rooms</Link><p className="eyebrow"><span className="eyebrow-dot" /> ROOM HISTORY</p><h1>Archived rooms</h1><p className="song-subtitle">Archived rooms keep their playlists and session history. Open a room to restore it.</p>{error && <RoomError message={error} />}{error && !rooms.length && <button type="button" className="button button-secondary" onClick={() => setRetryKey((current) => current + 1)}>Try loading again</button>}{loading ? <div className="song-loading"><LoaderCircle className="spin" size={19} /> Loading archived rooms...</div> : rooms.length ? <div className="room-grid">{rooms.map((room, index) => <Link className="room-card" to={`/rooms/${room.id}`} key={room.id}><div className="room-card-top"><span className="room-card-index">ARCHIVE / {String(index + 1).padStart(2, '0')}</span><span className="room-private"><LockKeyhole size={12} /> {room.archived_at ? new Date(room.archived_at).toLocaleDateString() : 'ARCHIVED'}</span></div><h2>{room.name}</h2><p>{room.description || 'A space for your worship team.'}</p><div className="room-card-bottom"><span>Open to restore</span><ArrowUpRight size={16} /></div></Link>)}</div> : <div className="song-empty"><span className="empty-icon"><UsersRound size={21} /></span><h2>No archived rooms.</h2><p>Rooms you archive will appear here and can be restored later.</p></div>}</div></main>
}

const roomSchema = z.object({ name: z.string().trim().min(2, 'Room name needs at least 2 characters.'), description: z.string(), requireApproval: z.boolean(), serviceDate: z.string(), serviceTime: z.string(), serviceLocation: z.string().trim().max(180, 'Service location must be 180 characters or fewer.') })

export function RoomCreatePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [organizations, setOrganizations] = useState<Array<{ id: string; name: string }>>([])
  const [organizationId, setOrganizationId] = useState(searchParams.get('organizationId') ?? '')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const requestedServiceDate = searchParams.get('service_date') ?? ''
  const [serviceDate, setServiceDate] = useState(/^\d{4}-\d{2}-\d{2}$/.test(requestedServiceDate) ? requestedServiceDate : '')
  const [serviceTime, setServiceTime] = useState('')
  const [serviceLocation, setServiceLocation] = useState('')
  const [requireApproval, setRequireApproval] = useState(true)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const client = supabase
    if (!client || !user) return
    void client.from('organization_members').select('organization_id').eq('user_id', user.id).in('role', ['owner','admin','music_director']).then(async ({ data }) => {
      const ids = data?.map((membership) => membership.organization_id) ?? []
      if (!ids.length) { setOrganizations([]); return }
      const { data: orgs } = await client.from('organizations').select('id,name').in('id', ids).order('name')
      if (orgs) setOrganizations(orgs)
    })
  }, [user])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const parsed = roomSchema.safeParse({ name, description, requireApproval, serviceDate, serviceTime, serviceLocation })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check the room details.'); return }
    if (!supabase || !user) { setError('Connect Supabase and sign in before creating a room.'); return }
    setPending(true)
    try {
      const { data: roomId, error: createError } = await supabase.rpc('create_room_with_schedule_details', {
        p_name: parsed.data.name,
        p_description: parsed.data.description || null,
        p_service_date: parsed.data.serviceDate || null,
        p_service_time: parsed.data.serviceTime || null,
        p_service_location: parsed.data.serviceLocation || null,
        p_require_approval: parsed.data.requireApproval,
        p_organization_id: organizationId || null,
      })
      if (createError || !roomId) { setError(createError?.message ?? 'Room could not be created.'); return }
      navigate(`/rooms/${roomId}`, { replace: true })
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Room could not be created. Check your connection and try again.')
    } finally {
      setPending(false)
    }
  }
  return <main className="song-page"><RoomTopbar><Link className="topbar-cancel" to="/rooms">Cancel</Link></RoomTopbar><div className="song-content room-form-content"><Link className="song-back" to="/rooms"><ArrowLeft size={14} /> Rooms</Link><p className="eyebrow"><span className="eyebrow-dot" /> ROOM SETUP</p><h1>Create a room.</h1><p className="song-subtitle">A room is your reusable space for a worship team and its set lists.</p><form className="room-form" onSubmit={submit} noValidate><label className="editor-field"><span>Room name <b>*</b></span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Sunday worship team" /></label><label className="editor-field"><span>Description</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A little context for your team" /></label>{organizations.length > 0 && <label className="editor-field"><span>Organization (optional)</span><select value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}><option value="">Personal room</option>{organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}</select></label>}<label className="editor-field"><span>Next service date (optional)</span><input type="date" value={serviceDate} onChange={(event) => setServiceDate(event.target.value)} /><small>This date appears on your workspace so the team can plan ahead.</small></label><div className="room-service-details-fields"><label className="editor-field"><span>Service time (optional)</span><input type="time" value={serviceTime} onChange={(event) => setServiceTime(event.target.value)} /></label><label className="editor-field"><span>Location (optional)</span><input maxLength={180} value={serviceLocation} onChange={(event) => setServiceLocation(event.target.value)} placeholder="Main sanctuary" /></label></div><label className="room-check-setting"><input type="checkbox" checked={requireApproval} onChange={(event) => setRequireApproval(event.target.checked)} /><span><b>Approve member requests</b><small>New members wait for a host to approve them.</small></span></label>{error && <RoomError message={error} />}<div className="room-form-footer"><span>{organizationId ? 'Organization visibility still does not grant live-session access.' : 'Only you can see this room until you invite members.'}</span><button className="button button-primary" disabled={pending}>{pending && <LoaderCircle className="spin" size={15} />} Create room <ArrowUpRight size={15} /></button></div></form></div></main>
}

function RoomServiceDateEditor({ roomId, roomName, serviceDate, serviceTime, serviceLocation, canManage, onSaved }: { roomId: string; roomName: string; serviceDate: string | null | undefined; serviceTime: string | null | undefined; serviceLocation: string | null | undefined; canManage: boolean; onSaved: (date: string | null, time: string | null, location: string | null) => void }) {
  const [date, setDate] = useState(serviceDate ?? '')
  const [time, setTime] = useState(serviceTime?.slice(0, 5) ?? '')
  const [location, setLocation] = useState(serviceLocation ?? '')
  const [archivedAt, setArchivedAt] = useState<string | null>(null)
  const [hasRoomManagePermission, setHasRoomManagePermission] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmArchive, setConfirmArchive] = useState(false)
  const [settingsExpanded, setSettingsExpanded] = useState(false)
  const [activityExpanded, setActivityExpanded] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => { setDate(serviceDate ?? ''); setTime(serviceTime?.slice(0, 5) ?? ''); setLocation(serviceLocation ?? '') }, [serviceDate, serviceTime, serviceLocation])
  useEffect(() => {
    let alive = true
    if (supabase) void supabase.from('rooms').select('archived_at').eq('id', roomId).single().then(({ data }) => { if (alive) setArchivedAt(data?.archived_at ?? null) })
    return () => { alive = false }
  }, [roomId])
  useEffect(() => {
    let alive = true
    if (supabase) void supabase.rpc('can_room_permission', { target_room: roomId, permission_key: 'manage_members' }).then(({ data }) => { if (alive) setHasRoomManagePermission(Boolean(data)) })
    return () => { alive = false }
  }, [roomId])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !canManageRoom || archivedAt) return
    setSaving(true); setError(''); setMessage('')
    const normalizedLocation = location.trim()
    if (normalizedLocation.length > 180) { setSaving(false); setError('Service location must be 180 characters or fewer.'); return }
    try {
      const { error: saveError } = await supabase.from('rooms').update({ service_date: date || null, service_time: time || null, service_location: normalizedLocation || null }).eq('id', roomId)
      if (saveError) setError(saveError.message)
      else { setMessage('Service details saved.'); onSaved(date || null, time || null, normalizedLocation || null) }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Service details could not be saved. Try again when connected.')
    } finally {
      setSaving(false)
    }
  }
  async function toggleArchive() {
    if (!supabase || !canManageRoom || saving) return
    if (!archivedAt) { setError(''); setMessage(''); setConfirmArchive(true); return }
    await updateArchive(null)
  }
  async function updateArchive(nextArchivedAt: string | null) {
    if (!supabase || !canManageRoom || saving) return
    setSaving(true); setError(''); setMessage('')
    try {
      const { error: archiveError } = await supabase.from('rooms').update({ archived_at: nextArchivedAt }).eq('id', roomId)
      if (archiveError) setError(archiveError.message)
      else { setArchivedAt(nextArchivedAt); setConfirmArchive(false); setMessage(nextArchivedAt ? 'Room archived. You can restore it any time.' : 'Room restored.') }
    } catch (archiveError) {
      setError(archiveError instanceof Error ? archiveError.message : 'Room archive status could not be changed. Try again when connected.')
    } finally {
      setSaving(false)
    }
  }
  const canManageRoom = canManage && hasRoomManagePermission
  const canEditService = canManageRoom && !archivedAt
  const scheduleSummary = [date ? new Date(`${date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'full' }) : '', time ? new Date(`1970-01-01T${time}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', location.trim()].filter(Boolean).join(' · ')
  return <><form id="room-service-date-editor" className="room-service-date" onSubmit={(event) => void save(event)}><div><span className="panel-step">{archivedAt ? 'ARCHIVED ROOM' : 'NEXT SERVICE'}</span><small>{archivedAt ? `Archived ${new Date(archivedAt).toLocaleDateString()}. Restore this room to edit it.` : scheduleSummary || (canManageRoom ? 'Add service details so your team can plan ahead.' : 'No service date scheduled.')}</small>{serviceDate && <button type="button" className="button button-ghost room-add-calendar" onClick={() => downloadServiceCalendar(`praisely-service-${roomId}.ics`, [{ id: roomId, name: roomName, service_date: serviceDate, service_time: serviceTime ?? null, service_location: serviceLocation ?? null }], `${roomName} service`)}><CalendarDays size={13} /> Add to calendar</button>}</div>{canEditService && <div className="room-service-edit-fields"><label><span>Date</span><input aria-label="Next service date" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label><label><span>Time</span><input aria-label="Service time" type="time" value={time} onChange={(event) => setTime(event.target.value)} /></label><label><span>Location</span><input aria-label="Service location" maxLength={180} value={location} onChange={(event) => setLocation(event.target.value)} placeholder="Main sanctuary" /></label><button className="button button-secondary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={13} /> : 'Save details'}</button><button className="button button-ghost" type="button" disabled={(!date && !time && !location) || saving} onClick={() => { setDate(''); setTime(''); setLocation(''); setMessage(''); setError('') }}>Clear</button></div>}{canManageRoom && <button type="button" className="button button-ghost room-archive-toggle" disabled={saving} onClick={() => void toggleArchive()}>{saving ? <LoaderCircle className="spin" size={13} /> : null}{archivedAt ? 'Restore room' : 'Archive room'}</button>}{error && <small className="room-service-error">{error}</small>}{message && <small className="room-service-message">{message}</small>}</form><RoomActionConfirmDialog open={confirmArchive} title="Archive this room?" description={<>The playlist and session history for <strong>{roomName}</strong> will be kept. You can restore the room later.</>} confirmLabel="Archive room" busy={saving} error={error} onCancel={() => setConfirmArchive(false)} onConfirm={() => void updateArchive(new Date().toISOString())} /><details className="room-detail-dropdown" onToggle={(event) => setSettingsExpanded(event.currentTarget.open)}><summary><span><b>Room settings</b><small>Room details, access, and invitations</small></span><ChevronDown size={16} /></summary>{settingsExpanded && <RoomSettingsPanel roomId={roomId} canManage={canManageRoom && !archivedAt} />}</details><details className="room-detail-dropdown" onToggle={(event) => setActivityExpanded(event.currentTarget.open)}><summary><span><b>Room activity</b><small>Recent live sessions and recaps</small></span><ChevronDown size={16} /></summary>{activityExpanded && <RoomSessionHistoryPanel roomId={roomId} />}</details></>
}

type RoomSettingsValues = { name: string; description: string; visibility: 'private' | 'organization'; requireApproval: boolean; invitationExpiryHours: number; organizationId: string | null }

function RoomSettingsPanel({ roomId, canManage }: { roomId: string; canManage: boolean }) {
  const [values, setValues] = useState<RoomSettingsValues>({ name: '', description: '', visibility: 'private', requireApproval: true, invitationExpiryHours: 24, organizationId: null })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase) { setLoading(false); setError('Connect Supabase to edit room settings.'); return }
      const { data, error: loadError } = await supabase.from('rooms').select('name,description,visibility,require_approval,invitation_expiry_hours,organization_id').eq('id', roomId).single()
      if (!alive) return
      if (loadError) setError(loadError.message)
      else if (data) setValues({ name: data.name, description: data.description ?? '', visibility: data.visibility as RoomSettingsValues['visibility'], requireApproval: data.require_approval, invitationExpiryHours: data.invitation_expiry_hours, organizationId: data.organization_id })
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [roomId])
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !canManage) return
    const name = values.name.trim()
    if (name.length < 2 || name.length > 120) { setError('Room name must be between 2 and 120 characters.'); return }
    setSaving(true); setError(''); setMessage('')
    try {
      const { error: saveError } = await supabase.from('rooms').update({ name, description: values.description.trim() || null, visibility: values.visibility, require_approval: values.requireApproval, invitation_expiry_hours: values.invitationExpiryHours }).eq('id', roomId)
      if (saveError) setError(saveError.message)
      else { setValues((current) => ({ ...current, name })); setMessage('Room settings saved.') }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Room settings could not be saved. Your edits are still here; try again when connected.')
    } finally {
      setSaving(false)
    }
  }
  return <form className="room-settings-panel" onSubmit={(event) => void save(event)}><header><div><span className="panel-step">ROOM SETTINGS</span><h2>Room details and access</h2></div></header>{loading ? <small>Loading room settings…</small> : <><label><span>Room name</span><input value={values.name} disabled={!canManage} onChange={(event) => setValues((current) => ({ ...current, name: event.target.value }))} maxLength={120} /></label><label><span>Description</span><textarea value={values.description} disabled={!canManage} onChange={(event) => setValues((current) => ({ ...current, description: event.target.value }))} rows={3} maxLength={1000} /></label><label><span>Visibility</span><select value={values.visibility} disabled={!canManage || (values.visibility === 'organization' && !values.organizationId)} onChange={(event) => setValues((current) => ({ ...current, visibility: event.target.value as RoomSettingsValues['visibility'] }))}><option value="private">Private</option>{values.organizationId && <option value="organization">Organization</option>}</select></label><label className="room-settings-approval"><input type="checkbox" checked={values.requireApproval} disabled={!canManage} onChange={(event) => setValues((current) => ({ ...current, requireApproval: event.target.checked }))} /><span><b>Require approval for new members</b><small>When enabled, invited musicians wait for a room manager to approve them.</small></span></label><label><span>Default invitation expiry</span><select value={values.invitationExpiryHours} disabled={!canManage} onChange={(event) => setValues((current) => ({ ...current, invitationExpiryHours: Number(event.target.value) }))}><option value={1}>1 hour</option><option value={6}>6 hours</option><option value={24}>24 hours</option><option value={72}>3 days</option><option value={168}>7 days</option></select></label>{values.organizationId && <small className="room-settings-org">Linked to an organization. Change organization membership from the organization page.</small>}{canManage && <button className="button button-secondary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={14} /> : null} Save room settings</button>}</>}{error && <small className="room-service-error" role="alert">{error}</small>}{message && <small className="room-service-message">{message}</small>}</form>
}

type RoomSessionHistoryItem = { id: string; host_id: string; title: string | null; status: 'live' | 'paused' | 'ended'; started_at: string; ended_at: string | null }

function RoomSessionHistoryPanel({ roomId }: { roomId: string }) {
  const { user } = useAuth()
  const [sessions, setSessions] = useState<RoomSessionHistoryItem[]>([])
  const [canControlSession, setCanControlSession] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)
  useEffect(() => {
    if (!supabase) { setError('Connect Supabase to view room sessions.'); setLoading(false); return }
    const client = supabase
    let alive = true
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const load = async () => {
      try {
        const [{ data, error: loadError }, { data: membership }, { data: room }] = await Promise.all([
          client.from('room_sessions').select('id,host_id,title,status,started_at,ended_at').eq('room_id', roomId).order('started_at', { ascending: false }).limit(12),
          user ? client.from('room_memberships').select('role,co_host_permissions').eq('room_id', roomId).eq('user_id', user.id).eq('status', 'active').maybeSingle() : Promise.resolve({ data: null }),
          client.from('rooms').select('owner_id').eq('id', roomId).maybeSingle(),
        ])
        if (!alive) return
        if (loadError) setError(loadError.message)
        else { setSessions(data ?? []); setError('') }
        setCanControlSession(Boolean(room?.owner_id === user?.id || membership?.role === 'host' || (membership?.role === 'co_host' && membership.co_host_permissions?.control_session)))
      } catch (loadError) {
        if (alive) setError(loadError instanceof Error ? loadError.message : 'Room activity could not be loaded. Check your connection and try again.')
      } finally {
        if (alive) setLoading(false)
      }
    }
    const refreshDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; void load() }, 250)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshDebounced()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    void load()
    const channel = client.channel(`room-history:${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_sessions', filter: `room_id=eq.${roomId}` }, refreshDebounced)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          realtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
          refreshDebounced()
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
  }, [retryCount, roomId, user])
  return <section className="room-session-history"><header><div><span className="panel-step">ROOM ACTIVITY</span><h2>Session history</h2></div><span>{sessions.length} recent</span></header>{error ? <><small role="alert">{error}</small><button type="button" className="button button-ghost" onClick={() => { setLoading(true); setError(''); setRetryCount((current) => current + 1) }}>Try again</button></> : loading ? <small>Loading sessions…</small> : sessions.length ? <ul>{sessions.map((session) => { const canOpenController = session.host_id === user?.id || canControlSession; const destination = `/sessions/${session.id}/${canOpenController ? 'host' : 'display'}`; const action = session.status === 'ended' ? (canOpenController ? 'Review session' : 'View recap') : (canOpenController ? 'Open controls' : 'Open display'); return <li key={session.id}><span className={`session-status status-${session.status}`}>{session.status.toUpperCase()}</span><div><b>{session.title || 'Worship session'}</b><small>{new Date(session.started_at).toLocaleString()}{session.ended_at ? ` · ended ${new Date(session.ended_at).toLocaleTimeString()}` : ''}</small></div><Link className="button button-ghost" to={destination}>{action} <ArrowUpRight size={13} /></Link></li> })}</ul> : <p>No live sessions have been held in this room yet.</p>}</section>
}
export function RoomDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [room, setRoom] = useState<RoomSummary | null>(null)
  const [sessionTitle, setSessionTitle] = useState('')
  const [activeSession, setActiveSession] = useState<{ id: string; host_id: string; status: 'live' | 'paused' } | null>(null)
  const [members, setMembers] = useState<RoomMember[]>([])
  const [playlist, setPlaylist] = useState<Array<{ id: string; position: number; snapshot: SongSnapshot }>>([])
  const [loading, setLoading] = useState(true)
  const [startingSession, setStartingSession] = useState(false)
  const [deletingRoom, setDeletingRoom] = useState(false)
  const [leavingRoom, setLeavingRoom] = useState(false)
  const [roomAction, setRoomAction] = useState<'delete' | 'leave' | null>(null)
  const [error, setError] = useState('')
  const loadSequence = useRef(0)
  const load = useCallback(async () => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to open this room.'); setLoading(false); return }
    setLoading(true); setError('')
    try {
      const [{ data: roomData, error: roomError }, { data: membersData, error: membersError }, { data: songsData, error: songsError }, { data: liveSession, error: liveSessionError }] = await Promise.all([
        supabase.from('rooms').select('id,owner_id,name,description,visibility,require_approval,service_date,service_time,service_location,updated_at').eq('id', id).single(),
        supabase.from('room_memberships').select('id,user_id,role,status,created_at,co_host_permissions').eq('room_id', id).order('created_at'),
        supabase.from('room_songs').select('id,position,snapshot').eq('room_id', id).order('position'),
        supabase.from('room_sessions').select('id,host_id,status').eq('room_id', id).in('status', ['live', 'paused']).order('started_at', { ascending: false }).limit(1).maybeSingle(),
      ])
      if (requestId !== loadSequence.current) return
      if (roomError || membersError || songsError || liveSessionError || !roomData) { setError(roomError?.message ?? membersError?.message ?? songsError?.message ?? liveSessionError?.message ?? 'Room could not be found.'); return }
      const memberIds = [...new Set((membersData ?? []).map((member) => member.user_id))]
      let profiles: Array<{ id: string; display_name: string | null; full_name: string | null; avatar_url: string | null }> = []
      if (memberIds.length) {
        try {
          const { data } = await supabase.from('profiles').select('id,display_name,full_name,avatar_url').in('id', memberIds)
          profiles = data ?? []
        } catch { /* Member names and photos are optional for opening a room. */ }
      }
      if (requestId !== loadSequence.current) return
      setRoom(roomData)
      setSessionTitle(roomData.name)
      setMembers((membersData ?? []).map((member) => ({ ...member, ...profiles?.find((profile) => profile.id === member.user_id) })))
      setPlaylist(songsData ?? [])
      setActiveSession(liveSession)
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Room could not be loaded. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [id])
  useEffect(() => {
    void load()
    return () => { loadSequence.current += 1 }
  }, [load])
  useEffect(() => {
    if (!supabase || !id) return
    const client = supabase
    let alive = true
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refreshActiveSessionDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; void refreshActiveSession() }, 250)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshActiveSessionDebounced()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const refreshActiveSession = async () => {
      try {
        const { data } = await client.from('room_sessions').select('id,host_id,status').eq('room_id', id).in('status', ['live', 'paused']).order('started_at', { ascending: false }).limit(1).maybeSingle()
        if (alive) setActiveSession(data)
      } catch { /* Keep the current session card until the next update succeeds. */ }
    }
    const channel = client.channel(`room-session-status:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_sessions', filter: `room_id=eq.${id}` }, refreshActiveSessionDebounced)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          realtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
          refreshActiveSessionDebounced()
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
  }, [id])
  useEffect(() => {
    if (!supabase || !id) return
    const client = supabase
    let alive = true
    let membershipRealtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refreshRoomDataDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined
        void refreshMembers()
        void refreshPlaylist()
      }, 250)
    }
    const scheduleFallback = () => {
      if (!alive || membershipRealtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !membershipRealtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshRoomDataDebounced()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const refreshMembers = async () => {
      try {
        const { data, error: memberError } = await client.from('room_memberships').select('id,user_id,role,status,created_at,co_host_permissions').eq('room_id', id).order('created_at')
        if (!alive || memberError) return
        const memberIds = [...new Set((data ?? []).map((member) => member.user_id))]
        const { data: profiles } = memberIds.length
          ? await client.from('profiles').select('id,display_name,full_name,avatar_url').in('id', memberIds)
          : { data: [] }
        if (alive) setMembers((data ?? []).map((member) => ({ ...member, ...profiles?.find((profile) => profile.id === member.user_id) })))
      } catch { /* Keep the currently visible members during a transient network failure. */ }
    }
    const refreshPlaylist = async () => {
      try {
        const { data, error: playlistError } = await client.from('room_songs').select('id,position,snapshot').eq('room_id', id).order('position')
        if (alive && !playlistError) setPlaylist(data ?? [])
      } catch { /* Keep the current set visible until a later refresh succeeds. */ }
    }
    const channel = client.channel(`room-readiness:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_memberships', filter: `room_id=eq.${id}` }, refreshRoomDataDebounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_songs', filter: `room_id=eq.${id}` }, refreshRoomDataDebounced)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          membershipRealtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
          refreshRoomDataDebounced()
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          membershipRealtimeReady = false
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
  }, [id])
  async function startSession() {
    if (!supabase || !room || startingSession) return
    const canControl = room.owner_id === user?.id || members.some((member) => member.user_id === user?.id && member.status === 'active' && (member.role === 'host' || (member.role === 'co_host' && member.co_host_permissions?.control_session)))
    if (activeSession) {
      navigate(`/sessions/${activeSession.id}/${canControl ? 'host' : 'display'}`)
      return
    }
    if (!canControl) { setError('Your room role does not include starting a session.'); return }
    setStartingSession(true); setError('')
    try {
      const { data: sessionId, error: startError } = await supabase.rpc('start_room_session', { p_room_id: id, p_title: sessionTitle.trim() || room.name })
      if (sessionId && !startError) { navigate(`/sessions/${sessionId}/host`); return }
      const { data: active } = await supabase.from('room_sessions').select('id,host_id,status').eq('room_id', id).in('status', ['live', 'paused']).order('started_at', { ascending: false }).limit(1).maybeSingle()
      if (active) {
        setActiveSession(active)
        navigate(`/sessions/${active.id}/${canControl ? 'host' : 'display'}`)
      } else setError(startError?.message ?? 'Session could not be started. Check your connection and try again.')
    } catch (startError) {
      setError(startError instanceof Error ? startError.message : 'Session could not be started. Check your connection and try again.')
    } finally {
      setStartingSession(false)
    }
  }
  async function deleteRoom() {
    if (!supabase || !room || room.owner_id !== user?.id || deletingRoom) return
    setError('')
    setRoomAction('delete')
  }
  async function confirmDeleteRoom() {
    if (!supabase || !room || room.owner_id !== user?.id || deletingRoom) return
    setDeletingRoom(true)
    setError('')
    try {
      const { error: deleteError } = await supabase.from('rooms').delete().eq('id', id)
      if (deleteError) setError(deleteError.message)
      else navigate('/rooms', { replace: true })
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : 'Could not delete this room.') }
    finally { setDeletingRoom(false) }
  }
  async function leaveRoom() {
    if (!supabase || !room || room.owner_id === user?.id || leavingRoom) return
    setError('')
    setRoomAction('leave')
  }
  async function confirmLeaveRoom() {
    if (!supabase || !room || room.owner_id === user?.id || leavingRoom) return
    setLeavingRoom(true)
    setError('')
    try {
      if (activeSession) {
        const { data: participation, error: participationError } = await supabase.from('room_session_members').select('left_at').eq('session_id', activeSession.id).eq('user_id', user?.id ?? '').maybeSingle()
        if (participationError) { setError(participationError.message); return }
        if (participation && !participation.left_at) {
          const { error: sessionLeaveError } = await supabase.rpc('leave_room_session', { p_session_id: activeSession.id })
          if (sessionLeaveError) { setError(sessionLeaveError.message); return }
        }
      }
      const { error: membershipError } = await supabase.from('room_memberships').delete().eq('room_id', id).eq('user_id', user?.id ?? '')
      if (membershipError) setError(membershipError.message)
      else navigate('/rooms', { replace: true })
    } catch (leaveError) { setError(leaveError instanceof Error ? leaveError.message : 'Could not leave this room.') }
    finally { setLeavingRoom(false) }
  }
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Loading room…</div>
  if (!room) return <main className="song-page"><RoomTopbar /><div className="song-content"><RoomError message={error || 'Room not found.'} /><button type="button" className="button button-secondary" disabled={loading} onClick={() => void load()}>{loading ? <LoaderCircle className="spin" size={14} /> : null} Try loading room again</button><ButtonLink to="/rooms" variant="secondary">Back to rooms</ButtonLink></div></main>
  const currentMembership = members.find((member) => member.user_id === user?.id && member.status === 'active')
  const isOwner = room.owner_id === user?.id
  const isHost = currentMembership?.role === 'host'
  const isCoHost = currentMembership?.role === 'co_host'
  const canManageInvitations = isOwner || isHost || Boolean(isCoHost && currentMembership?.co_host_permissions?.manage_invitations)
  const canManagePlaylist = isOwner || isHost || Boolean(isCoHost && currentMembership?.co_host_permissions?.manage_playlist)
  const canManageMembers = isOwner || isHost || Boolean(isCoHost && currentMembership?.co_host_permissions?.manage_members)
  const canManageRoomSettings = canManageMembers
  const canLeadSession = room.owner_id === user?.id || members.some((member) => member.user_id === user?.id && member.status === 'active' && (member.role === 'host' || (member.role === 'co_host' && member.co_host_permissions?.control_session)))
  const activeMemberCount = members.filter((member) => member.status === 'active').length
  const pendingMemberCount = members.filter((member) => member.status === 'pending').length
  const readyEssentials = Number(playlist.length > 0) + Number(activeMemberCount > 1)
  return <main className="song-page"><RoomTopbar>{canManageInvitations && <ButtonLink to={`/rooms/${id}/invite`} variant="secondary"><QrCode size={14} /> Invite</ButtonLink>}{canManagePlaylist && <ButtonLink to={`/rooms/${id}/playlist`} variant="secondary"><Music2 size={14} /> Edit playlist</ButtonLink>}</RoomTopbar><div className="song-content room-detail-content"><Link className="song-back" to="/rooms"><ArrowLeft size={14} /> Rooms</Link><p className="eyebrow"><span className="eyebrow-dot" /> WORSHIP ROOM</p><h1 className="room-detail-title">{room.name}</h1><p className="song-subtitle">{room.description || 'A room for your worship team and set lists.'}</p>{error && <RoomError message={error} />}<div className="room-stats room-detail-stats"><div><span>NEXT SERVICE</span><b>{room.service_date ? new Date(`${room.service_date}T12:00:00`).toLocaleDateString() : 'No date'}</b>{(room.service_time || room.service_location) && <small>{[room.service_time ? room.service_time.slice(0, 5) : '', room.service_location || ''].filter(Boolean).join(' · ')}</small>}</div><div><span>PLAYLIST</span><b>{playlist.length} {playlist.length === 1 ? 'song' : 'songs'}</b></div><div><span>MEMBERS</span><b>{members.filter((member) => member.status === 'active').length} active</b></div><div><span>JOINING</span><b>{room.require_approval ? 'Host approval' : 'Open to members'}</b></div></div><section className="room-readiness" aria-labelledby="room-readiness-title"><header><div><span className="panel-step">BEFORE THE SERVICE</span><h2 id="room-readiness-title">Room readiness</h2></div><span className="room-readiness-count">{readyEssentials} of 2 essentials ready</span></header><div className="room-readiness-steps"><article className={playlist.length ? 'ready' : ''}><span className="room-readiness-mark">{playlist.length ? <Check size={14} /> : '01'}</span><div><b>Prepare the set</b><small>{playlist.length ? `${playlist.length} ${playlist.length === 1 ? 'song' : 'songs'} in the room playlist` : 'Add songs before starting a live session.'}</small></div>{canManagePlaylist && <ButtonLink to={`/rooms/${id}/playlist`} variant="ghost">{playlist.length ? 'Edit' : 'Build'} <ArrowUpRight size={13} /></ButtonLink>}</article><article className={activeMemberCount > 1 ? 'ready' : ''}><span className="room-readiness-mark">{activeMemberCount > 1 ? <Check size={14} /> : '02'}</span><div><b>Bring in your team</b><small>{activeMemberCount > 1 ? `${activeMemberCount - 1} active ${activeMemberCount - 1 === 1 ? 'musician' : 'musicians'}` : pendingMemberCount ? `${pendingMemberCount} access ${pendingMemberCount === 1 ? 'request' : 'requests'} waiting for review` : 'Invite musicians so they can join the set.'}</small></div>{pendingMemberCount > 0 && canManageMembers ? <ButtonLink to={`/rooms/${id}/members`} variant="ghost">Review requests <ArrowUpRight size={13} /></ButtonLink> : canManageMembers && activeMemberCount > 1 ? <ButtonLink to={`/rooms/${id}/members`} variant="ghost">Manage team <ArrowUpRight size={13} /></ButtonLink> : canManageInvitations && <ButtonLink to={`/rooms/${id}/invite`} variant="ghost">Invite <ArrowUpRight size={13} /></ButtonLink>}</article><article className={room.service_date ? 'ready' : ''}><span className="room-readiness-mark">{room.service_date ? <Check size={14} /> : '03'}</span><div><b>Schedule the service</b><small>{room.service_date ? new Date(`${room.service_date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Optional; add a date so the team can plan ahead.'}</small></div>{canManageRoomSettings && <button type="button" className="room-readiness-action" onClick={() => document.getElementById('room-service-date-editor')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>{room.service_date ? 'Edit' : 'Schedule'} <ArrowUpRight size={13} /></button>}</article></div></section><RoomServiceDateEditor roomId={id} roomName={room.name} serviceDate={room.service_date} serviceTime={room.service_time} serviceLocation={room.service_location} canManage={canManageRoomSettings} onSaved={(date, time, location) => setRoom((current) => current ? { ...current, service_date: date, service_time: time, service_location: location } : current)} /><div className="room-overview-grid"><section className="room-overview-panel"><header><div><span className="panel-step">01</span><h2>Prepared playlist</h2></div>{canManagePlaylist && <ButtonLink to={`/rooms/${id}/playlist`} variant="ghost">Manage <ArrowUpRight size={13} /></ButtonLink>}</header>{playlist.length ? <ol className="room-song-preview">{playlist.map((item, index) => <li key={item.id}><span>{String(index + 1).padStart(2, '0')}</span><div><b>{item.snapshot.title}</b><small>{item.snapshot.artist || 'Artist not listed'}</small>{item.snapshot.original_key && <span className={`room-song-preview-key${item.snapshot.original_key ? "" : " is-missing"}`}>{item.snapshot.original_key ? `Key ${item.snapshot.original_key}` : "Key not set"}</span>}</div></li>)}</ol> : <div className="room-panel-empty"><Music2 size={18} /><span>Add songs to prepare a worship set.</span>{canManagePlaylist && <ButtonLink to={`/rooms/${id}/playlist`} variant="secondary">Build playlist</ButtonLink>}</div>}</section><section className="room-overview-panel"><header><div><span className="panel-step">02</span><h2>Room members</h2></div>{canManageMembers && <ButtonLink to={`/rooms/${id}/members`} variant="ghost">Manage <ArrowUpRight size={13} /></ButtonLink>}</header>{members.length ? <ul className="room-member-preview">{members.slice(0, 4).map((member) => <li key={member.id}><span className="member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt={`${member.display_name || member.full_name || 'Room member'} profile`} /> : member.role === 'host' ? 'H' : 'M'}</span><div><b>{member.display_name || member.full_name || (member.role === 'host' ? 'Room host' : `Member ${member.user_id.slice(0, 6)}`)}</b><small>{member.role.replace('_', ' ')} · {member.status}</small></div>{member.status === 'active' && <Check size={14} />}</li>)}</ul> : <div className="room-panel-empty"><UsersRound size={18} /><span>You are the only person here so far.</span><ButtonLink to={`/rooms/${id}/members`} variant="secondary">Review members</ButtonLink></div>}</section></div><div className="room-next-step"><span>{activeSession ? `SESSION ${activeSession.status.toUpperCase()}` : 'WHEN YOUR SET IS READY'}</span><b>{activeSession ? 'Return to the live session' : 'Start a live session'}</b><p>{activeSession ? 'Open the current presentation on this device.' : 'Everyone in this room follows the current song and section as you lead.'}</p>{canLeadSession && !activeSession && <label className="room-session-title-field"><span>Session name</span><input value={sessionTitle} onChange={(event) => setSessionTitle(event.target.value)} maxLength={120} placeholder="Sunday morning worship" /></label>}{!activeSession && !playlist.length && <p className="room-session-hint">Add and save at least one song to the room playlist before starting.</p>}{!activeSession && playlist.length > 0 && !canLeadSession && <p className="room-session-hint">A room host or co-host with session control can start the live set.</p>}<button className="button button-primary" disabled={startingSession || (!activeSession && (playlist.length === 0 || !canLeadSession))} onClick={() => void startSession()}>{startingSession && <LoaderCircle className="spin" size={15} />} {startingSession ? 'Starting session...' : activeSession ? 'Continue session' : canLeadSession ? 'Start live session' : 'Waiting for host'} <ArrowUpRight size={14} /></button></div>{room.owner_id === user?.id ? <section className="room-danger-zone"><div><span className="panel-step">DANGER ZONE</span><h2>Delete this room</h2><p>Permanently remove this room, its playlist, members, invitations, and session history.</p></div><button type="button" className="button button-ghost danger-text" disabled={deletingRoom} onClick={() => void deleteRoom()}>{deletingRoom ? <LoaderCircle className="spin" size={14} /> : <Trash2 size={14} />} {deletingRoom ? "Deleting room..." : "Delete room"}</button></section> : members.some((member) => member.user_id === user?.id && member.status === "active") ? <section className="room-danger-zone"><div><span className="panel-step">LEAVE ROOM</span><h2>Leave this room</h2><p>You will lose access to this room and its live sessions. Rejoining requires a new invitation or host approval.</p></div><button type="button" className="button button-ghost danger-text" disabled={leavingRoom} onClick={() => void leaveRoom()}>{leavingRoom ? <LoaderCircle className="spin" size={14} /> : <ArrowLeft size={14} />} {leavingRoom ? "Leaving room..." : "Leave room"}</button></section> : null}</div><RoomActionConfirmDialog open={roomAction === 'delete'} title={`Delete "${room.name}"?`} description={<>This permanently removes its playlist, members, invitations, and session history. Any active session will end. This cannot be undone.</>} confirmLabel="Delete room" busy={deletingRoom} error={error} onCancel={() => setRoomAction(null)} onConfirm={() => void confirmDeleteRoom()} /><RoomActionConfirmDialog open={roomAction === 'leave'} title={`Leave "${room.name}"?`} description={<>You will lose access to its playlist and live sessions. Rejoining will require a new invitation or host approval.</>} confirmLabel="Leave room" busy={leavingRoom} error={error} onCancel={() => setRoomAction(null)} onConfirm={() => void confirmLeaveRoom()} /></main>
}

export function RoomPlaylistPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const [roomName, setRoomName] = useState('')
  const [roomOrganizationId, setRoomOrganizationId] = useState<string | null>(null)
  const [library, setLibrary] = useState<SongChoice[]>([])
  const [editableSongIds, setEditableSongIds] = useState<string[]>([])
  const [items, setItems] = useState<PlaylistItem[]>([])
  const [playlistItemToRemove, setPlaylistItemToRemove] = useState<number | null>(null)
  const [addingSongIds, setAddingSongIds] = useState<string[]>([])
  const [savingPreferenceSongIds, setSavingPreferenceSongIds] = useState<string[]>([])
  const [preferredTransposeKeys, setPreferredTransposeKeys] = useState<Record<string, string>>({})
  const [addedSongTitle, setAddedSongTitle] = useState('')
  const [createdSongTitle, setCreatedSongTitle] = useState('')
  const [confirmLeavePlaylist, setConfirmLeavePlaylist] = useState(false)
  const [leavePlaylistError, setLeavePlaylistError] = useState('')
  const [canEditPlaylist, setCanEditPlaylist] = useState(false)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [draftReady, setDraftReady] = useState(false)
  const [draftSaved, setDraftSaved] = useState(false)
  const [error, setError] = useState('')
  const savedItems = useRef('')
  const itemsRef = useRef<PlaylistItem[]>([])
  const loadSequence = useRef(0)
  const draftKey = user ? `praisely:room-playlist:${user.id}:${id}` : null
  const load = useCallback(async () => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to edit this playlist.'); setLoading(false); return }
    if (!user?.id) { setError('Sign in to edit this playlist.'); setLoading(false); return }
    setLoading(true); setError('')
    try {
      const [{ data: room, error: roomError }, { data: playlist, error: playlistError }, { data: canManage, error: permissionError }] = await Promise.all([
        supabase.from('rooms').select('name,organization_id').eq('id', id).single(),
        supabase.from('room_songs').select('source_song_id,snapshot,position').eq('room_id', id).order('position'),
        supabase.rpc('can_room_permission', { target_room: id, permission_key: 'manage_playlist' }),
      ])
      if (requestId !== loadSequence.current) return
      if (roomError || playlistError || permissionError || !room) { setCanEditPlaylist(false); setError(roomError?.message ?? playlistError?.message ?? permissionError?.message ?? 'Playlist could not be loaded.'); return }
      if (!canManage) { setRoomName(room.name); setCanEditPlaylist(false); return }
      const songScope = room.organization_id
        ? `and(owner_id.eq.${user.id},organization_id.is.null),organization_id.eq.${room.organization_id},is_public.eq.true`
        : `and(owner_id.eq.${user.id},organization_id.is.null),is_public.eq.true`
      const { data: availableSongs, error: libraryError } = await supabase.from('songs').select('id,owner_id,organization_id,title,artist,original_key,bpm,genre,composer,time_signature,description,copyright_info').is('deleted_at', null).or(songScope).order('title')
      if (requestId !== loadSequence.current) return
      if (libraryError) { setCanEditPlaylist(false); setError(libraryError.message); return }
      setCanEditPlaylist(true)
      setRoomName(room.name); setRoomOrganizationId(room.organization_id); setLibrary(availableSongs ?? [])
      const { data: organizationMembership, error: organizationMembershipError } = room.organization_id
        ? await supabase.from('organization_members').select('role').eq('organization_id', room.organization_id).eq('user_id', user.id).maybeSingle()
        : { data: null, error: null }
      if (requestId !== loadSequence.current) return
      if (organizationMembershipError) setError(organizationMembershipError.message)
      const canEditOrganizationSongs = ['owner', 'admin', 'music_director'].includes(organizationMembership?.role ?? '')
      setEditableSongIds((availableSongs ?? []).filter((song) => song.owner_id === user.id || (song.organization_id === room.organization_id && canEditOrganizationSongs)).map((song) => song.id))
      if (availableSongs?.length) {
        const { data: preferences, error: preferenceError } = await supabase.from('song_transpositions').select('song_id,target_key').in('song_id', availableSongs.map((song) => song.id))
        if (requestId !== loadSequence.current) return
        setPreferredTransposeKeys(Object.fromEntries((preferences ?? []).map((preference) => [preference.song_id, preference.target_key])))
        const preferenceTableMissing = preferenceError?.code === '42P01' || preferenceError?.code === 'PGRST205'
        if (preferenceError && !organizationMembershipError) setError(preferenceTableMissing
          ? 'Playlist loaded. Apply migration 202612270049_user_song_transpositions.sql in Supabase to use saved song keys.'
          : preferenceError.message)
      } else setPreferredTransposeKeys({})
      const databaseItems = (playlist ?? []).map((item) => ({ source_song_id: item.source_song_id, snapshot: item.snapshot as SongSnapshot }))
      let nextItems = databaseItems
      if (draftKey) {
        try {
          const rawDraft = window.localStorage.getItem(draftKey)
          const parsed = rawDraft ? JSON.parse(rawDraft) as unknown : null
          if (Array.isArray(parsed) && parsed.every((item) => item && typeof item === 'object' && 'snapshot' in item && item.snapshot && typeof item.snapshot === 'object' && 'title' in item.snapshot && typeof item.snapshot.title === 'string' && 'sections' in item.snapshot && Array.isArray(item.snapshot.sections))) {
            nextItems = parsed as PlaylistItem[]
            setDraftSaved(true)
          }
        } catch {
          try { window.localStorage.removeItem(draftKey) } catch { /* Storage may be disabled by the browser. */ }
        }
      }
      setItems(nextItems)
      savedItems.current = JSON.stringify(databaseItems)
      setDraftReady(true)
    } catch (loadError) {
      if (requestId === loadSequence.current) { setCanEditPlaylist(false); setError(loadError instanceof Error ? loadError.message : 'Could not load this playlist. Check your connection and try again.') }
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [draftKey, id, user?.id])
  useEffect(() => {
    void load()
    return () => { loadSequence.current += 1 }
  }, [load])
  useEffect(() => {
    if (!supabase || !user?.id) return
    const client = supabase
    let realtimeReady = false
    let disposed = false
    let refreshQueued = false
    let refreshTimer = 0
    let fallbackTimer = 0
    const refreshPreferences = async () => {
      try {
        const { data, error: preferenceError } = await client.from('song_transpositions').select('song_id,target_key').eq('user_id', user.id)
        if (!disposed && !preferenceError) setPreferredTransposeKeys(Object.fromEntries((data ?? []).map((preference) => [preference.song_id, preference.target_key])))
      } catch {
        // Keep the last known keys; the Realtime event or next fallback can retry.
      }
    }
    const queueRefresh = () => {
      if (refreshQueued || disposed) return
      refreshQueued = true
      refreshTimer = window.setTimeout(() => {
        refreshQueued = false
        void refreshPreferences()
      }, 100)
    }
    const scheduleFallback = () => {
      window.clearTimeout(fallbackTimer)
      if (disposed || realtimeReady || document.visibilityState !== 'visible' || !navigator.onLine) return
      fallbackTimer = window.setTimeout(() => {
        void refreshPreferences()
        scheduleFallback()
      }, 30_000 + Math.random() * 15_000)
    }
    const channel = client.channel(`room-playlist-keys:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'song_transpositions', filter: `user_id=eq.${user.id}` }, queueRefresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { realtimeReady = true; window.clearTimeout(fallbackTimer); queueRefresh() }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') { realtimeReady = false; scheduleFallback() }
      })
    const handleVisibility = () => { if (document.visibilityState === 'visible') { if (realtimeReady) queueRefresh(); else { void refreshPreferences(); scheduleFallback() } } else window.clearTimeout(fallbackTimer) }
    const handleOnline = () => { if (realtimeReady) queueRefresh(); else { void refreshPreferences(); scheduleFallback() } }
    document.addEventListener('visibilitychange', handleVisibility)
    window.addEventListener('online', handleOnline)
    void refreshPreferences()
    return () => {
      disposed = true
      window.clearTimeout(refreshTimer)
      window.clearTimeout(fallbackTimer)
      document.removeEventListener('visibilitychange', handleVisibility)
      window.removeEventListener('online', handleOnline)
      void client.removeChannel(channel)
    }
  }, [user?.id])
  useEffect(() => { itemsRef.current = items }, [items])
  useEffect(() => {
    const newSongId = searchParams.get('newSong')
    if (!newSongId || loading || !canEditPlaylist) return
    const createdSong = library.find((song) => song.id === newSongId)
    if (createdSong) {
      setQuery(createdSong.title)
      setCreatedSongTitle(createdSong.title)
    } else {
      setError('The song was saved, but it is not available in this room’s library. Check its organization sharing and your room access.')
    }
    const nextSearchParams = new URLSearchParams(searchParams)
    nextSearchParams.delete('newSong')
    setSearchParams(nextSearchParams, { replace: true })
  }, [canEditPlaylist, library, loading, searchParams, setSearchParams])
  useEffect(() => {
    const refreshSongId = searchParams.get('refreshSong')
    if (!refreshSongId || loading || !canEditPlaylist || !supabase) return
    const client = supabase
    let cancelled = false
    const refreshEditedSong = async () => {
      const [{ data: song, error: songError }, { data: sections, error: sectionsError }] = await Promise.all([
        client.from('songs').select('id,owner_id,organization_id,title,artist,original_key,bpm,genre,composer,time_signature,description,copyright_info').eq('id', refreshSongId).is('deleted_at', null).maybeSingle(),
        client.from('song_sections').select('name,position,chordpro').eq('song_id', refreshSongId).order('position'),
      ])
      if (cancelled) return
      if (songError || sectionsError || !song) setError(songError?.message ?? sectionsError?.message ?? 'The edited song could not be refreshed in this set.')
      else {
        const baseSections = sections ?? []
        setLibrary((current) => current.map((entry) => entry.id === song.id ? song : entry))
        setItems((current) => current.map((item) => {
          if (item.source_song_id !== song.id) return item
          const targetKey = item.snapshot.original_key || song.original_key
          const nextSnapshot: SongSnapshot = { ...item.snapshot, ...song, original_key: targetKey, sections: baseSections }
          if (song.original_key && targetKey && targetKey !== song.original_key) {
            const semitones = keyTransposition(song.original_key, targetKey)
            if (semitones !== null) return { ...item, snapshot: { ...nextSnapshot, transpose_base: { original_key: song.original_key, sections: baseSections }, sections: baseSections.map((section) => ({ ...section, chordpro: transposeChordPro(section.chordpro, semitones, targetKey.includes('b')) })) } }
          }
          delete nextSnapshot.transpose_base
          return { ...item, snapshot: nextSnapshot }
        }))
      }
      const nextSearchParams = new URLSearchParams(searchParams)
      nextSearchParams.delete('refreshSong')
      setSearchParams(nextSearchParams, { replace: true })
    }
    void refreshEditedSong()
    return () => { cancelled = true }
  }, [canEditPlaylist, loading, searchParams, setSearchParams])
  useEffect(() => {
    if (loading || !draftReady || !draftKey) return
    const serialized = JSON.stringify(items)
    const timeout = window.setTimeout(() => {
      try {
        if (serialized !== savedItems.current) {
          window.localStorage.setItem(draftKey, serialized)
          setDraftSaved(true)
        } else {
          window.localStorage.removeItem(draftKey)
          setDraftSaved(false)
        }
      } catch { setDraftSaved(false) }
    }, 450)
    return () => window.clearTimeout(timeout)
  }, [draftKey, draftReady, items, loading])
  useEffect(() => {
    if (loading || !draftReady || !draftKey) return
    const persistLatestDraft = () => {
      try {
        const serialized = JSON.stringify(itemsRef.current)
        if (serialized === savedItems.current) window.localStorage.removeItem(draftKey)
        else window.localStorage.setItem(draftKey, serialized)
      } catch { /* A page-exit handler cannot recover when browser storage is unavailable. */ }
    }
    const persistWhenHidden = () => { if (document.visibilityState === 'hidden') persistLatestDraft() }
    window.addEventListener('pagehide', persistLatestDraft)
    document.addEventListener('visibilitychange', persistWhenHidden)
    return () => {
      window.removeEventListener('pagehide', persistLatestDraft)
      document.removeEventListener('visibilitychange', persistWhenHidden)
    }
  }, [draftKey, draftReady, loading])
  const matches = library.filter((song) => `${song.title} ${song.artist ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  const playlistMatchesSaved = JSON.stringify(items) === savedItems.current
  const playlistSongCounts = useMemo(() => {
    const counts = new Map<string, number>()
    for (const item of items) if (item.source_song_id) counts.set(item.source_song_id, (counts.get(item.source_song_id) ?? 0) + 1)
    return counts
  }, [items])

  function requestLeavePlaylist(event: MouseEvent<HTMLAnchorElement>) {
    if (saving) {
      event.preventDefault()
      setError('Wait for the playlist save to finish before leaving this page.')
      return
    }
    if (!playlistMatchesSaved) {
      event.preventDefault()
      setLeavePlaylistError('')
      setConfirmLeavePlaylist(true)
    }
  }

  function leavePlaylistWithDraft() {
    if (!draftKey) {
      setLeavePlaylistError('The local draft could not be saved. Keep editing or save the playlist to the room before leaving.')
      return
    }
    try {
      const serialized = JSON.stringify(items)
      if (serialized !== savedItems.current) window.localStorage.setItem(draftKey, serialized)
      setDraftSaved(serialized !== savedItems.current)
      navigate(`/rooms/${id}`)
    } catch {
      setLeavePlaylistError('The local draft could not be saved. Keep editing or save the playlist to the room before leaving.')
    }
  }

  async function addSong(song: SongChoice) {
    if (!supabase || addingSongIds.includes(song.id)) return
    setError(''); setAddedSongTitle(''); setCreatedSongTitle('')
    setAddingSongIds((current) => [...current, song.id])
    try {
      const [{ data: sections, error: sectionError }, { data: preference, error: preferenceError }] = await Promise.all([
        supabase.from('song_sections').select('name,position,chordpro').eq('song_id', song.id).order('position'),
        supabase.from('song_transpositions').select('target_key').eq('song_id', song.id).maybeSingle(),
      ])
      if (sectionError) { setError(sectionError.message); return }
      const originalSections = sections ?? []
      const targetKey = preference?.target_key ?? ''
      const semitones = song.original_key && targetKey ? keyTransposition(song.original_key, targetKey) : null
      const snapshot: SongSnapshot = semitones !== null && targetKey
        ? {
            ...song,
            original_key: targetKey,
            transpose_base: { original_key: song.original_key, sections: originalSections },
            sections: originalSections.map((section) => ({ ...section, chordpro: transposeChordPro(section.chordpro, semitones, targetKey.includes('b')) })),
          }
        : { ...song, sections: originalSections }
      if (preferenceError) {
        const transpositionTableMissing = preferenceError.code === '42P01' || preferenceError.code === 'PGRST205'
        setError(transpositionTableMissing
          ? `Added ${song.title} in its original key. Apply migration 202612270049_user_song_transpositions.sql in Supabase to enable saved song keys.`
          : `Added ${song.title} in its original key, but could not check your saved key: ${preferenceError.message}`)
      }
      setItems((current) => [...current, { source_song_id: song.id, snapshot }])
      setAddedSongTitle(song.title)
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : 'Could not add this song to the set.')
    } finally {
      setAddingSongIds((current) => current.filter((id) => id !== song.id))
    }
  }
  function moveItem(index: number, direction: -1 | 1) { setItems((current) => { const target = index + direction; if (target < 0 || target >= current.length) return current; const next = [...current]; [next[index], next[target]] = [next[target]!, next[index]!]; return next }) }
  function confirmRemovePlaylistItem() {
    if (playlistItemToRemove === null) return
    setItems((current) => current.filter((_, index) => index !== playlistItemToRemove))
    setPlaylistItemToRemove(null)
  }
  function changeItemKey(index: number, nextKey: string) {
    setItems((current) => current.map((item, itemIndex) => {
      if (itemIndex !== index) return item
      const base = item.snapshot.transpose_base ?? {
        original_key: item.snapshot.original_key,
        sections: item.snapshot.sections,
      }
      if (!base.original_key) return item
      if (!nextKey || nextKey === base.original_key) {
        const snapshot = { ...item.snapshot }
        delete snapshot.transpose_base
        return { ...item, snapshot: { ...snapshot, original_key: base.original_key, sections: base.sections } }
      }
      const semitones = keyTransposition(base.original_key, nextKey)
      if (semitones === null) return item
      return {
        ...item,
        snapshot: {
          ...item.snapshot,
          transpose_base: base,
          original_key: nextKey,
          sections: base.sections.map((section) => ({
            ...section,
            chordpro: transposeChordPro(section.chordpro, semitones, nextKey.includes('b')),
          })),
        },
      }
    }))
  }
  async function saveItemKeyPreference(index: number) {
    const item = items[index]
    const songId = item?.source_song_id
    const targetKey = item?.snapshot.original_key
    const baseKey = item?.snapshot.transpose_base?.original_key ?? item?.snapshot.original_key
    if (!supabase || !user || !songId || !targetKey || !baseKey || savingPreferenceSongIds.includes(songId)) return
    setError('')
    setSavingPreferenceSongIds((current) => [...current, songId])
    try {
      const result = targetKey === baseKey
        ? await supabase.from('song_transpositions').delete().eq('user_id', user.id).eq('song_id', songId)
        : await supabase.from('song_transpositions').upsert({ user_id: user.id, song_id: songId, target_key: targetKey, updated_at: new Date().toISOString() }, { onConflict: 'user_id,song_id' })
      if (result.error) setError(result.error.message)
      else setPreferredTransposeKeys((current) => {
        const next = { ...current }
        if (targetKey === baseKey) delete next[songId]
        else next[songId] = targetKey
        return next
      })
    } catch (preferenceError) {
      setError(preferenceError instanceof Error ? preferenceError.message : 'Could not save this key preference.')
    } finally {
      setSavingPreferenceSongIds((current) => current.filter((id) => id !== songId))
    }
  }
  async function savePlaylist() {
    if (!supabase) return
    const itemsBeingSaved = items
    const serializedItemsBeingSaved = JSON.stringify(itemsBeingSaved)
    setSaving(true); setError('')
    try {
      const { error: saveError } = await supabase.rpc('save_room_playlist', { p_room_id: id, p_items: itemsBeingSaved })
      if (saveError) { setError(saveError.message); return }
      savedItems.current = serializedItemsBeingSaved
      const currentDraftMatchesSave = JSON.stringify(itemsRef.current) === serializedItemsBeingSaved
      if (draftKey && currentDraftMatchesSave) { try { window.localStorage.removeItem(draftKey) } catch { /* The database save already succeeded. */ } }
      setDraftSaved(!currentDraftMatchesSave)
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save the room playlist. Your local draft is still available.')
    } finally {
      setSaving(false)
    }
  }
  function preservePlaylistDraft() {
    if (!draftKey) return true
    const serialized = JSON.stringify(items)
    if (serialized === savedItems.current) return true
    try {
      window.localStorage.setItem(draftKey, serialized)
      setDraftSaved(true)
      return true
    } catch {
      setError('Your playlist draft could not be saved on this device before opening the song editor.')
      return false
    }
  }

  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Loading playlist…</div>
  if (!canEditPlaylist) return <main className="song-page"><RoomTopbar><Link className="topbar-cancel" to={`/rooms/${id}`}>Back to room</Link></RoomTopbar><div className="song-content playlist-content"><p className="eyebrow"><span className="eyebrow-dot" /> SET PREPARATION</p><section className="room-overview-panel playlist-access-message"><LockKeyhole size={20} /><h1>Playlist editing is limited.</h1><p>{error || 'Ask the room host for playlist editing access.'}</p>{error && <button type="button" className="button button-secondary" onClick={() => void load()}>Try loading again</button>}<ButtonLink to={`/rooms/${id}`} variant="secondary">Return to room <ArrowUpRight size={14} /></ButtonLink></section></div></main>
  return <main className="song-page room-playlist-print-page"><RoomTopbar><Link className="topbar-cancel" to={`/rooms/${id}`} onClick={requestLeavePlaylist}>Done</Link></RoomTopbar><div className="song-content playlist-content"><Link className="song-back" to={`/rooms/${id}`} onClick={requestLeavePlaylist}><ArrowLeft size={14} /> {roomName || 'Room'}</Link><p className="eyebrow"><span className="eyebrow-dot" /> SET PREPARATION</p><div className="playlist-heading"><div><h1>Build the set.</h1><p className="song-subtitle">Every item saves a snapshot of the song and its sections.</p></div><div className="playlist-heading-actions">{items.length > 0 && <button className="button button-secondary" type="button" onClick={() => window.print()}><Printer size={14} /> Print set / PDF</button>}<button className="button button-primary" onClick={() => void savePlaylist()} disabled={saving}>{saving ? <LoaderCircle className="spin" size={15} /> : null} Save playlist <ArrowUpRight size={15} /></button></div></div><p className="playlist-draft-status" aria-live="polite">{saving ? 'Saving playlist to the room...' : playlistMatchesSaved && !draftSaved ? 'Playlist saved to the room and ready for a live session.' : draftSaved ? 'Draft saved on this device. Save the playlist to update the room.' : 'Unsaved changes. Saving a recovery draft on this device...'}</p>{error && <RoomError message={error} />}<SavedPlaylistControls roomName={roomName} organizationId={roomOrganizationId} userId={user?.id} availableSongIds={library.map((song) => song.id)} items={items} onApply={setItems} initialTemplateId={searchParams.get("templateId")} /><div className="playlist-editor-grid"><section className="room-overview-panel playlist-current"><header><div><span className="panel-step">01</span><h2>Set order <span>{items.length}</span></h2></div></header>{items.length ? <ol className="playlist-items">{items.map((item, index) => <li key={`${item.source_song_id ?? 'song'}-${index}`}><span className="playlist-position">{String(index + 1).padStart(2, '0')}</span><div className="playlist-item-copy"><b>{item.snapshot.title}</b><small>{item.snapshot.artist || 'Artist not listed'} · {item.snapshot.sections.length} sections</small>{(item.snapshot.transpose_base?.original_key || item.snapshot.original_key) ? <span className="playlist-key-summary">Original {item.snapshot.transpose_base?.original_key ?? item.snapshot.original_key} | Set {item.snapshot.original_key}</span> : <span className="playlist-key-summary is-missing">Set an original key to transpose. {item.source_song_id && editableSongIds.includes(item.source_song_id) ? <Link className="playlist-key-fix" to={`/songs/${item.source_song_id}/edit?returnRoomId=${encodeURIComponent(id)}`} onClick={(event) => { if (!preservePlaylistDraft()) event.preventDefault() }}>Edit song</Link> : <span className="playlist-key-owner-note">Ask the song owner to set its key</span>}</span>}</div><div className="playlist-item-controls"><label className="playlist-key-control" title={item.snapshot.transpose_base?.original_key || item.snapshot.original_key ? undefined : "Set the song original key in the Song Library before transposing it."}><span className="sr-only">Song key</span><select disabled={!item.snapshot.transpose_base?.original_key && !item.snapshot.original_key} value={item.snapshot.original_key ?? ""} onChange={(event) => changeItemKey(index, event.target.value)} aria-label="Song key"><option value="">Choose key</option>{item.snapshot.original_key && ![...majorKeyOptions, ...minorKeyOptions].includes(item.snapshot.original_key) && <option value={item.snapshot.original_key}>{item.snapshot.original_key}</option>}<optgroup label="Major">{majorKeyOptions.map((key) => <option key={key} value={key}>{key}</option>)}</optgroup><optgroup label="Minor">{minorKeyOptions.map((key) => <option key={key} value={key}>{key}</option>)}</optgroup></select></label><button type="button" className="playlist-save-key" title={item.snapshot.original_key === (item.snapshot.transpose_base?.original_key ?? item.snapshot.original_key) ? "Save original key as your preference" : `Save ${item.snapshot.original_key} as your preferred key`} aria-label={`Save ${item.snapshot.original_key || "original"} as your preferred key for ${item.snapshot.title}`} aria-pressed={Boolean(item.source_song_id && preferredTransposeKeys[item.source_song_id] === item.snapshot.original_key)} disabled={!item.source_song_id || !item.snapshot.original_key || savingPreferenceSongIds.includes(item.source_song_id)} onClick={() => void saveItemKeyPreference(index)}>{item.source_song_id && savingPreferenceSongIds.includes(item.source_song_id) ? <LoaderCircle className="spin" size={14} /> : item.source_song_id && preferredTransposeKeys[item.source_song_id] === item.snapshot.original_key ? <Check size={14} /> : <Save size={14} />}</button><button type="button" aria-label="Move song up" disabled={index === 0} onClick={() => moveItem(index, -1)}><ChevronUp size={15} /></button><button type="button" aria-label="Move song down" disabled={index === items.length - 1} onClick={() => moveItem(index, 1)}><ChevronDown size={15} /></button><button type="button" aria-label={`Remove ${item.snapshot.title} from playlist`} onClick={() => setPlaylistItemToRemove(index)}><Trash2 size={14} /></button></div></li>)}</ol> : <div className="room-panel-empty"><Music2 size={18} /><span>Add library songs to start this set.</span></div>}</section><section className="room-overview-panel playlist-library"><header><div><span className="panel-step">02</span><h2>Song library</h2></div><Link className="button button-secondary playlist-new-song" onClick={(event) => { if (!preservePlaylistDraft()) event.preventDefault() }} to={`/songs/create?returnRoomId=${encodeURIComponent(id)}${roomOrganizationId ? `&organizationId=${encodeURIComponent(roomOrganizationId)}` : ""}`}><Plus size={14} /> New song</Link></header><label className="playlist-search"><Search size={14} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search songs" /></label>{createdSongTitle ? <p className="playlist-added-feedback" role="status"><Check size={13} /> {createdSongTitle} is ready. Tap + to add it to this set.</p> : addedSongTitle && <p className="playlist-added-feedback" role="status"><Check size={13} /> {addedSongTitle} added to this set draft.</p>}<div className="playlist-song-choices">{matches.length ? matches.map((song) => <div className="playlist-song-choice" key={song.id}><span className="choice-note"><Music2 size={15} /></span><div><b>{song.title}</b><small>{song.artist || 'Artist not listed'}{song.original_key ? ` · ${song.original_key}` : ''}</small>{preferredTransposeKeys[song.id] && preferredTransposeKeys[song.id] !== song.original_key && <span className="playlist-choice-key">Saved key: {preferredTransposeKeys[song.id]}</span>}{playlistSongCounts.has(song.id) && <span className="playlist-choice-count">In set · {playlistSongCounts.get(song.id)}</span>}</div><button type="button" aria-label={addingSongIds.includes(song.id) ? `Adding ${song.title}` : playlistSongCounts.has(song.id) ? `Add another ${song.title} to playlist` : `Add ${song.title} to playlist`} disabled={addingSongIds.includes(song.id)} onClick={() => void addSong(song)}>{addingSongIds.includes(song.id) ? <LoaderCircle className="spin" size={14} /> : <Plus size={15} />}</button></div>) : <p className="playlist-no-results">No matching library songs.</p>}</div></section></div><div className="playlist-snapshot-note"><LockKeyhole size={15} /><p><b>Prepared songs are snapshots.</b><span>Changes to the original library song won’t alter this room’s saved set.</span></p></div></div><PlaylistItemRemovalDialog item={playlistItemToRemove === null ? null : items[playlistItemToRemove] ?? null} onCancel={() => setPlaylistItemToRemove(null)} onConfirm={confirmRemovePlaylistItem} /><RoomPlaylistLeaveDialog open={confirmLeavePlaylist} roomName={roomName || "this room"} error={leavePlaylistError} onCancel={() => setConfirmLeavePlaylist(false)} onLeave={leavePlaylistWithDraft} /><section className="room-playlist-print-sheet" aria-hidden="true"><header><p>PRAISELY WORSHIP SET</p><h1>{roomName || 'Worship set'}</h1><span>{items.length} {items.length === 1 ? 'song' : 'songs'} · Prepared room set</span></header>{items.map((item, index) => <article key={`${item.source_song_id ?? 'song'}-${index}`}><header><span>{String(index + 1).padStart(2, '0')}</span><div><h2>{item.snapshot.title}</h2><p>{item.snapshot.artist || 'Artist not listed'}{item.snapshot.original_key ? ` · Key ${item.snapshot.original_key}` : ''}{item.snapshot.bpm ? ` · ${item.snapshot.bpm} BPM` : ''}</p></div></header>{item.snapshot.sections.map((section, sectionIndex) => <section key={`${section.name}-${sectionIndex}`}><h3>{section.name}</h3>{section.chordpro ? <ChordProPreview text={section.chordpro} /> : <p>Instrumental</p>}</section>)}</article>)}</section></main>
}

type PlaylistTemplateSummary = { id: string; name: string; organization_id: string | null; updated_at: string }

function SavedPlaylistControls({ roomName, organizationId, userId, availableSongIds, items, onApply, initialTemplateId }: { roomName: string; organizationId: string | null; userId?: string; availableSongIds: string[]; items: PlaylistItem[]; onApply: (next: PlaylistItem[]) => void; initialTemplateId?: string | null }) {
  const [templates, setTemplates] = useState<PlaylistTemplateSummary[]>([])
  const [selectedId, setSelectedId] = useState(initialTemplateId ?? '')
  const [shareWithOrganization, setShareWithOrganization] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deletingTemplate, setDeletingTemplate] = useState(false)
  const [confirmDeleteTemplate, setConfirmDeleteTemplate] = useState(false)
  const [confirmApplyTemplate, setConfirmApplyTemplate] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [templateEdit, setTemplateEdit] = useState<{ id: string | null; name: string } | null>(null)
  const refresh = useCallback(async () => {
    if (!supabase || !userId) return
    try {
      const query = supabase.from('playlist_templates').select('id,name,organization_id,updated_at').order('updated_at', { ascending: false }).limit(100)
      const scope = organizationId ? `owner_id.eq.${userId},organization_id.eq.${organizationId}` : `owner_id.eq.${userId}`
      const { data, error: loadError } = await query.or(scope)
      if (loadError) { setError(loadError.message); return }
      setTemplates(data ?? [])
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load saved playlist templates. Try again.')
    }
  }, [organizationId, userId])
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    if (!initialTemplateId || !templates.some((template) => template.id === initialTemplateId)) return
    setSelectedId(initialTemplateId)
    setMessage('Organization template selected. Load it to review the songs before saving the room set.')
  }, [initialTemplateId, templates])
  const selectedTemplate = templates.find((template) => template.id === selectedId)

  function requestApplyTemplate() {
    if (!selectedId || loading) return
    if (items.length) { setError(''); setConfirmApplyTemplate(true); return }
    void applyTemplate()
  }

  async function applyTemplate() {
    if (!supabase || !selectedId) return
    setLoading(true); setMessage(''); setError('')
    try {
      const { data, error: loadError } = await supabase.from('playlist_template_songs').select('source_song_id,snapshot').eq('playlist_id', selectedId).order('position')
      if (loadError) { setError(loadError.message); return }
      if ((data ?? []).some((item) => item.source_song_id && !availableSongIds.includes(item.source_song_id))) {
        setError('This template includes a song that is not available to this room. Choose another template or update its song list first.')
        return
      }
      onApply((data ?? []).map((item) => ({ source_song_id: item.source_song_id, snapshot: item.snapshot as SongSnapshot })))
      setConfirmApplyTemplate(false)
      setMessage('Template loaded into this editor. Save the room playlist to apply it.')
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load this template. Your current set is unchanged.')
    } finally {
      setLoading(false)
    }
  }

  async function duplicateTemplate() {
    if (!supabase || !selectedTemplate || !userId) return
    setLoading(true); setMessage(''); setError('')
    try {
      const { data: templateItems, error: loadError } = await supabase.from('playlist_template_songs').select('source_song_id,snapshot').eq('playlist_id', selectedTemplate.id).order('position')
      if (loadError) { setError(loadError.message); return }
      if ((templateItems ?? []).some((item) => item.source_song_id && !availableSongIds.includes(item.source_song_id))) {
        setError('This template includes a song that is not available to this room, so it cannot be copied here.')
        return
      }
      const name = `Copy of ${selectedTemplate.name}`.slice(0, 120)
      const { data: newTemplateId, error: duplicateError } = await supabase.rpc('save_playlist_template', {
        p_name: name,
        p_description: null,
        p_organization_id: null,
        p_items: (templateItems ?? []).map((item) => ({ source_song_id: item.source_song_id, snapshot: item.snapshot })),
        p_template_id: null,
      })
      if (duplicateError || !newTemplateId) { setError(duplicateError?.message ?? 'Could not duplicate this playlist template.'); return }
      setSelectedId(newTemplateId)
      setMessage(`Personal copy created: ${name}.`)
      await refresh()
    } catch (duplicateError) {
      setError(duplicateError instanceof Error ? duplicateError.message : 'Could not duplicate this playlist template. Try again.')
    } finally {
      setLoading(false)
    }
  }

  function beginTemplateSave(templateId: string | null) {
    setTemplateEdit({ id: templateId, name: templateId && selectedTemplate ? selectedTemplate.name : `${roomName} set` })
    setError(''); setMessage('')
  }

  async function saveTemplate(templateId: string | null, name: string) {
    if (!supabase || !userId || !items.length) return
    if (!name.trim()) { setError('Enter a name for the saved playlist.'); return }
    if (items.some((item) => item.source_song_id && !availableSongIds.includes(item.source_song_id))) {
      setError('Remove songs that are not available to this room before saving a template.')
      return
    }
    setSaving(true); setMessage(''); setError('')
    try {
      const { data, error: saveError } = await supabase.rpc('save_playlist_template', {
        p_name: name.trim(), p_description: null, p_organization_id: templateId && selectedTemplate?.organization_id ? selectedTemplate.organization_id : shareWithOrganization ? organizationId : null,
        p_items: items, p_template_id: templateId,
      })
      if (saveError) setError(saveError.message)
      else { setMessage(templateId ? 'Playlist template updated.' : shareWithOrganization ? 'Shared organization playlist saved.' : 'Personal playlist template saved.'); setSelectedId(data ?? ''); setTemplateEdit(null); await refresh() }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this playlist template. Your room draft is unchanged.')
    } finally { setSaving(false) }
  }

  async function deleteTemplate() {
    if (!supabase || !selectedTemplate || loading || saving || deletingTemplate) return
    setError(''); setMessage(''); setConfirmDeleteTemplate(true)
  }

  async function confirmDeleteSelectedTemplate() {
    if (!supabase || !selectedTemplate || deletingTemplate) return
    setDeletingTemplate(true); setError('')
    try {
      const { error: deleteError } = await supabase.from('playlist_templates').delete().eq('id', selectedTemplate.id)
      if (deleteError) setError(deleteError.message)
      else { setConfirmDeleteTemplate(false); setSelectedId(''); setMessage('Playlist template deleted.'); await refresh() }
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : 'Could not delete this playlist template.') }
    finally { setDeletingTemplate(false) }
  }

  return <section className="saved-playlist-tools"><div><span className="panel-step">REUSABLE SETS</span><p>Save this set as a template or load one into the editor.</p></div><div className="saved-playlist-actions"><select aria-label="Saved playlist templates" value={selectedId} onChange={(event) => setSelectedId(event.target.value)}><option value="">Choose a template</option>{templates.map((template) => <option key={template.id} value={template.id}>{template.name}{template.organization_id ? ' · Organization' : ' · Personal'}</option>)}</select><button className="button button-secondary" disabled={!selectedId || loading} onClick={requestApplyTemplate}>{loading ? <LoaderCircle className="spin" size={14} /> : null} Load template</button><button className="button button-ghost" disabled={!items.length || saving} onClick={() => beginTemplateSave(null)}>{saving ? <LoaderCircle className="spin" size={14} /> : <Copy size={14} />} Save as template</button>{selectedId && <><button className="button button-ghost" disabled={loading} onClick={() => void duplicateTemplate()}><Copy size={14} /> Duplicate template</button><button className="button button-ghost" disabled={!items.length || saving} onClick={() => beginTemplateSave(selectedId)}>Update selected</button><button className="button button-ghost" disabled={saving} onClick={() => void deleteTemplate()}>Delete selected</button></>}</div>{organizationId && <label className="saved-playlist-share"><input type="checkbox" checked={shareWithOrganization} onChange={(event) => setShareWithOrganization(event.target.checked)} /> Share template with this organization</label>}{templateEdit && <form className="saved-playlist-name-form" onSubmit={(event) => { event.preventDefault(); void saveTemplate(templateEdit.id, templateEdit.name) }}><label><span>{templateEdit.id ? 'Update template name' : 'Name this reusable set'}</span><input autoFocus required maxLength={120} value={templateEdit.name} onChange={(event) => setTemplateEdit((current) => current ? { ...current, name: event.target.value } : current)} /></label><div><button type="button" className="button button-ghost" disabled={saving} onClick={() => setTemplateEdit(null)}>Cancel</button><button className="button button-primary" disabled={saving || !templateEdit.name.trim()}>{saving ? <LoaderCircle className="spin" size={14} /> : <Save size={14} />} Save template</button></div></form>}{error && <small className="saved-playlist-error">{error}</small>}{message && <small className="saved-playlist-message">{message}</small>}{confirmApplyTemplate && selectedTemplate && createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !loading) setConfirmApplyTemplate(false) }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="playlist-template-apply-title"><button type="button" className="org-delete-close" disabled={loading} onClick={() => setConfirmApplyTemplate(false)} aria-label="Close template loading confirmation"><X size={17} /></button><span className="org-member-confirm-icon"><Music2 size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> REUSABLE SET</p><h2 id="playlist-template-apply-title">Replace the current set?</h2><p>Loading <strong>{selectedTemplate.name}</strong> will replace the {items.length} {items.length === 1 ? "song" : "songs"} in this editor. The saved room set stays unchanged until you save this playlist.</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={loading} onClick={() => setConfirmApplyTemplate(false)}>Keep current set</button><button type="button" className="button button-primary" disabled={loading} onClick={() => void applyTemplate()}>{loading ? <LoaderCircle className="spin" size={14} /> : <Check size={14} />}{loading ? "Loading template…" : "Replace and load"}</button></div></section></div>, document.body)}<RoomActionConfirmDialog open={confirmDeleteTemplate} title={`Delete "${selectedTemplate?.name ?? 'playlist template'}"?`} description={<>This removes the saved set template. Any room playlist already prepared from it keeps its own song snapshots.</>} confirmLabel="Delete template" busy={deletingTemplate} error={error} onCancel={() => setConfirmDeleteTemplate(false)} onConfirm={() => void confirmDeleteSelectedTemplate()} /></section>
}

type InvitationRow = { id: string; created_at: string; expires_at: string | null; revoked_at: string | null }
type CreatedInvite = { id: string; url: string; expiresAt: string }

export function RoomInvitePage() {
  const { id = '' } = useParams()
  const [roomName, setRoomName] = useState('Room invitation')
  const [expiresInHours, setExpiresInHours] = useState('24')
  const [invitations, setInvitations] = useState<InvitationRow[]>([])
  const [createdInvite, setCreatedInvite] = useState<CreatedInvite | null>(null)
  const [invitationToRevoke, setInvitationToRevoke] = useState<InvitationRow | null>(null)
  const [revokingInvitation, setRevokingInvitation] = useState(false)
  const [canManageInvitations, setCanManageInvitations] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(async () => {
    if (!supabase) { setError('Connect Supabase to manage invitations.'); setLoading(false); return }
    setLoading(true); setError('')
    try {
      const [{ data: room, error: roomError }, { data, error: invitesError }, { data: canManage, error: permissionError }] = await Promise.all([
        supabase.from('rooms').select('name,invitation_expiry_hours').eq('id', id).single(),
        supabase.from('room_invitations').select('id,created_at,expires_at,revoked_at').eq('room_id', id).order('created_at', { ascending: false }),
        supabase.rpc('can_room_permission', { target_room: id, permission_key: 'manage_invitations' }),
      ])
      if (roomError || invitesError || permissionError || !room) setError(roomError?.message ?? invitesError?.message ?? permissionError?.message ?? 'Room could not be found.')
      else if (!canManage) { setRoomName(room.name); setCanManageInvitations(false) }
      else { setCanManageInvitations(true); setRoomName(room.name); setExpiresInHours(String(room.invitation_expiry_hours ?? 24)); setInvitations(data ?? []) }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Invitation settings could not be loaded. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [id])
  useEffect(() => { void load() }, [load])

  async function createInvitation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    if (!supabase) { setError('Connect Supabase before creating an invitation.'); return }
    setPending(true)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke<{ invitationId: string; token: string; expiresAt: string }>('create-room-invitation', {
        body: { roomId: id, expiresInHours: Number(expiresInHours) },
      })
      if (invokeError) { setError(await edgeFunctionErrorMessage(invokeError)); return }
      if (!data) { setError('Invitation could not be created. Deploy the invitation Edge Function and check its secrets.'); return }
      setCreatedInvite({ id: data.invitationId, url: `${window.location.origin}/join/${data.token}`, expiresAt: data.expiresAt })
      await load()
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Invitation could not be created. Check the Edge Function deployment and try again.')
    } finally { setPending(false) }
  }

  async function copyInvite() {
    if (!createdInvite) return
    try { await navigator.clipboard.writeText(createdInvite.url); setCopied(true); window.setTimeout(() => setCopied(false), 1800) }
    catch { setError('Clipboard access is unavailable. Copy the invitation URL shown below the QR code.') }
  }

  async function shareInvite() {
    if (!createdInvite) return
    if (!navigator.share) { await copyInvite(); return }
    try {
      await navigator.share({ title: `Join ${roomName} on Praisely`, text: `You’re invited to join ${roomName} on Praisely.`, url: createdInvite.url })
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === 'AbortError') return
      await copyInvite()
    }
  }

  function revoke(invitation: InvitationRow) {
    setError('')
    setInvitationToRevoke(invitation)
  }

  async function confirmRevokeInvitation() {
    if (!supabase || !invitationToRevoke || revokingInvitation) return
    setRevokingInvitation(true); setError('')
    try {
      const { data, error: revokeError } = await supabase.from('room_invitations').update({ revoked_at: new Date().toISOString() }).eq('id', invitationToRevoke.id).is('revoked_at', null).select('id').maybeSingle()
      if (revokeError) setError(revokeError.message)
      else if (!data) setError('This invitation is no longer active. Refresh the list to see its current status.')
      else { if (createdInvite?.id === invitationToRevoke.id) setCreatedInvite(null); setInvitationToRevoke(null); await load() }
    } catch (revokeError) { setError(revokeError instanceof Error ? revokeError.message : 'Could not revoke this invitation.') }
    finally { setRevokingInvitation(false) }
  }

  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Loading invitation settings…</div>
  if (!canManageInvitations) return <main className="song-page"><RoomTopbar><Link className="topbar-cancel" to={`/rooms/${id}`}>Back to room</Link></RoomTopbar><div className="song-content playlist-content"><p className="eyebrow"><span className="eyebrow-dot" /> SECURE INVITATION</p><section className="room-overview-panel playlist-access-message"><LockKeyhole size={20} /><h1>Invitation management is limited.</h1><p>{error || 'Ask the room host for invitation management access.'}</p><ButtonLink to={`/rooms/${id}`} variant="secondary">Return to room <ArrowUpRight size={14} /></ButtonLink></section></div></main>
  return <main className="song-page"><RoomTopbar><Link className="topbar-cancel" to={`/rooms/${id}`}>Back to room</Link></RoomTopbar><div className="song-content invite-content"><Link className="song-back" to={`/rooms/${id}`}><ArrowLeft size={14} /> {roomName}</Link><p className="eyebrow"><span className="eyebrow-dot" /> SECURE INVITATION</p><h1>Bring your team in.</h1><p className="song-subtitle">Only signed-in users can join. Each invitation can be revoked and has an expiry.</p>{error && <RoomError message={error} />}<form className="invite-create-form" onSubmit={(event) => void createInvitation(event)}><label className="editor-field"><span>Invitation expires in</span><select value={expiresInHours} onChange={(event) => setExpiresInHours(event.target.value)}><option value="1">1 hour</option><option value="6">6 hours</option><option value="24">24 hours</option><option value="72">3 days</option><option value="168">7 days</option></select></label><button className="button button-primary" disabled={pending}>{pending ? <LoaderCircle className="spin" size={15} /> : <QrCode size={15} />} Create QR invitation <ArrowUpRight size={14} /></button></form>
    {createdInvite && <section className="invite-result"><div className="invite-qr"><QRCodeSVG value={createdInvite.url} size={210} level="M" bgColor="#f4f5ed" fgColor="#13150f" /></div><div className="invite-result-copy"><span className="preview-label">READY TO SHARE</span><h2>{roomName}</h2><p>Scan the code or share the link. The person will sign in first, then return here to request access.</p><div className="invite-share-actions"><button className="button button-primary" onClick={() => void shareInvite()}><Share2 size={14} /> Share invitation</button><button className="button button-secondary" onClick={() => void copyInvite()}><Copy size={14} /> {copied ? 'Copied' : 'Copy link'}</button></div><code className="invite-url">{createdInvite.url}</code><small>Expires {new Date(createdInvite.expiresAt).toLocaleString()}</small></div></section>}
    <section className="invite-history"><header><div><span className="panel-step">INVITATIONS</span><h2>Issued links</h2></div></header>{invitations.length ? invitations.map((invitation) => { const expired = invitation.expires_at ? new Date(invitation.expires_at).getTime() <= Date.now() : false; const status = invitation.revoked_at ? 'Revoked' : expired ? 'Expired' : 'Active'; return <div className="invite-history-row" key={invitation.id}><span className={`member-status ${status === 'Active' ? 'status-active' : ''}`}>{status}</span><div><b>Room invitation</b><small>Created {new Date(invitation.created_at).toLocaleString()}{invitation.expires_at ? ` · expires ${new Date(invitation.expires_at).toLocaleString()}` : ''}</small></div>{status === 'Active' && <button className="button button-ghost member-remove" onClick={() => revoke(invitation) }>Revoke</button>}</div> }) : <p className="invite-history-empty">No invitation links have been issued for this room.</p>}</section></div>{invitationToRevoke && createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !revokingInvitation) setInvitationToRevoke(null) }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="invitation-revoke-title"><button type="button" className="org-delete-close" disabled={revokingInvitation} onClick={() => setInvitationToRevoke(null)} aria-label="Close invitation revocation"><X size={17} /></button><span className="org-member-confirm-icon"><QrCode size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> ROOM INVITATION</p><h2 id="invitation-revoke-title">Revoke this invitation?</h2><p>People will no longer be able to use this link to request access to <strong>{roomName}</strong>. Members who already joined will keep their room access.</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={revokingInvitation} onClick={() => setInvitationToRevoke(null)}>Keep invitation</button><button type="button" className="button button-danger" disabled={revokingInvitation} onClick={() => void confirmRevokeInvitation()}>{revokingInvitation ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}{revokingInvitation ? "Revoking…" : "Revoke invitation"}</button></div></section></div>, document.body)}</main>
}

export function JoinRoomInvitationPage() {
  const { token = '' } = useParams()
  const { user } = useAuth()
  const [status, setStatus] = useState<'loading' | 'active' | 'pending' | 'declined' | 'error'>('loading')
  const [roomId, setRoomId] = useState('')
  const [roomName, setRoomName] = useState('')
  const [serviceDetails, setServiceDetails] = useState<{ service_date: string | null; service_time: string | null; service_location: string | null } | null>(null)
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null)
  const [canControlSession, setCanControlSession] = useState(false)
  const [retryingRequest, setRetryingRequest] = useState(false)
  const [pendingCheckRetry, setPendingCheckRetry] = useState(0)
  const [invitationRetry, setInvitationRetry] = useState(0)
  const [retryingInvitation, setRetryingInvitation] = useState(false)
  const [error, setError] = useState('')
  const attemptedToken = useState(() => ({ current: '' }))[0]
  useEffect(() => {
    if (!token || attemptedToken.current === token) return
    attemptedToken.current = token
    let alive = true
    async function accept() {
      if (!supabase) { if (alive) { setStatus('error'); setError('Connect Supabase before accepting an invitation.') }; return }
      setRetryingInvitation(true)
      try {
        const { data, error: invokeError } = await supabase.functions.invoke<{ roomId: string; roomName: string; status: 'active' | 'pending' }>('accept-room-invitation', { body: { token } })
        if (!alive) return
        if (invokeError) {
          const detail = await edgeFunctionErrorMessage(invokeError)
          setStatus('error')
          setError(detail.toLowerCase().includes('failed to send a request')
            ? 'The room invitation service could not be reached. Ask the room host to deploy the accept-room-invitation function, then try this link again.'
            : detail)
          return
        }
        if (!data) { setStatus('error'); setError('The invitation service returned no response. Please try again.'); return }
        setRoomId(data.roomId); setRoomName(data.roomName); setStatus(data.status)
        try {
          const { data: schedule } = await supabase.from('rooms').select('service_date,service_time,service_location').eq('id', data.roomId).maybeSingle()
          if (alive && schedule) setServiceDetails(schedule)
        } catch { /* Optional service details must not undo a successful invitation acceptance. */ }
      } catch (acceptError) {
        if (alive) {
          setStatus('error')
          setError(acceptError instanceof Error ? acceptError.message : 'The invitation could not be accepted. Check your connection and try again.')
        }
      } finally {
        if (alive) setRetryingInvitation(false)
      }
    }
    void accept()
    return () => { alive = false }
  }, [token, attemptedToken, invitationRetry])
  useEffect(() => {
    if (status !== 'pending' || !roomId || !user?.id || !supabase) return
    const client = supabase
    const userId = user.id
    let alive = true
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    async function checkRequest() {
      try {
        const { data, error: checkError } = await client.from('room_memberships').select('status').eq('room_id', roomId).eq('user_id', userId).maybeSingle()
        if (!alive || checkError || !data) return
        if (data.status === 'active') setStatus('active')
        else if (data.status === 'revoked') setStatus('declined')
      } catch { /* A later realtime event or fallback check can recover. */ }
    }
    const refreshDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; void checkRequest() }, 150)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshDebounced()
        scheduleFallback()
      }, 12000 + Math.random() * 8000)
    }
    void checkRequest()
    const channel = client.channel(`join-request:${roomId}:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_memberships', filter: `user_id=eq.${userId}` }, refreshDebounced)
      .subscribe((channelStatus) => {
        if (channelStatus === 'SUBSCRIBED') {
          realtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
          refreshDebounced()
        } else if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT' || channelStatus === 'CLOSED') {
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
  }, [pendingCheckRetry, roomId, status, user?.id])
  useEffect(() => {
    if (status !== 'active' || !roomId || !user?.id || !supabase) return
    const client = supabase
    let alive = true
    void Promise.all([
      client.from('room_memberships').select('role,co_host_permissions').eq('room_id', roomId).eq('user_id', user.id).eq('status', 'active').maybeSingle(),
      client.from('rooms').select('owner_id').eq('id', roomId).maybeSingle(),
    ]).then(([membershipResult, roomResult]) => {
      if (!alive) return
      const membership = membershipResult.data
      setCanControlSession(Boolean(roomResult.data?.owner_id === user.id || membership?.role === 'host' || (membership?.role === 'co_host' && membership.co_host_permissions?.control_session)))
    })
    return () => { alive = false }
  }, [roomId, status, user?.id])
  useEffect(() => {
    if (status !== 'active' || !roomId || !supabase) return
    const client = supabase
    let alive = true
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refreshSession = async () => {
      try {
        const { data } = await client.from('room_sessions').select('id').eq('room_id', roomId).in('status', ['live', 'paused']).order('started_at', { ascending: false }).limit(1).maybeSingle()
        if (alive) setActiveSessionId(data?.id ?? null)
      } catch { /* Keep the current active-session card until the next update succeeds. */ }
    }
    const refreshDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; void refreshSession() }, 150)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshDebounced()
        scheduleFallback()
      }, 15000 + Math.random() * 15000)
    }
    void refreshSession()
    const channel = client.channel(`join-session:${roomId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_sessions', filter: `room_id=eq.${roomId}` }, refreshDebounced)
      .subscribe((channelStatus) => {
        if (channelStatus === 'SUBSCRIBED') {
          realtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
          refreshDebounced()
        } else if (channelStatus === 'CHANNEL_ERROR' || channelStatus === 'TIMED_OUT' || channelStatus === 'CLOSED') {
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
  }, [roomId, status])

  async function retryDeclinedRequest() {
    if (!supabase || !user?.id || !roomId || status !== 'declined' || retryingRequest) return
    setRetryingRequest(true); setError('')
    try {
      const { data: room, error: roomError } = await supabase.from('rooms').select('visibility,organization_id').eq('id', roomId).maybeSingle()
      if (roomError) { setError(roomError.message); return }
      if (room?.visibility === 'organization' && room.organization_id) {
        const { data, error: retryError } = await supabase.rpc('request_organization_room_access', { p_room_id: roomId })
        if (retryError) setError(retryError.message)
        else setStatus(data === 'active' ? 'active' : 'pending')
      } else {
        const { data, error: retryError } = await supabase.from('room_memberships').update({ status: 'pending' }).eq('room_id', roomId).eq('user_id', user.id).eq('status', 'revoked').select('id').maybeSingle()
        if (retryError) setError(retryError.message)
        else if (!data) {
          const { data: currentMembership, error: currentError } = await supabase.from('room_memberships').select('status').eq('room_id', roomId).eq('user_id', user.id).maybeSingle()
          if (currentError) setError(currentError.message)
          else if (currentMembership?.status === 'active') setStatus('active')
          else if (currentMembership?.status === 'pending') setStatus('pending')
          else setError('This request could not be resent. Open your rooms to check its current status.')
        }
        else setStatus('pending')
      }
    } catch (retryError) {
      setError(retryError instanceof Error ? retryError.message : 'Could not resend this room access request.')
    } finally { setRetryingRequest(false) }
  }

  function retryInvitation() {
    if (retryingInvitation) return
    attemptedToken.current = ''
    setError('')
    setStatus('loading')
    setInvitationRetry((current) => current + 1)
  }

  const serviceSummary = [serviceDetails?.service_date ? new Date(`${serviceDetails.service_date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'full' }) : '', serviceDetails?.service_time ? new Date(`1970-01-01T${serviceDetails.service_time.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', serviceDetails?.service_location || ''].filter(Boolean).join(' · ')
  return <main className="song-page"><RoomTopbar /><div className="song-content join-invite-content"><div className="foundation-mark"><UsersRound size={23} /></div><p className="eyebrow"><span className="eyebrow-dot" /> ROOM INVITATION</p>{serviceSummary && status !== 'error' && status !== 'loading' && <section className="join-service-details"><span className="panel-step">NEXT SERVICE</span><b>{serviceSummary}</b></section>}{status === 'loading' ? <><h1>Checking your invitation.</h1><p className="song-subtitle">We’re verifying this link and your signed-in account.</p><div className="song-loading"><LoaderCircle className="spin" size={18} /> Validating invitation…</div></> : status === 'error' ? <><h1>We couldn’t join this room.</h1><p className="song-subtitle">{error}</p><p className="invite-expired-note">If this was a temporary connection issue, retry this invitation. Expired or revoked links need a new invitation from the host.</p><button className="button button-primary" disabled={retryingInvitation} onClick={retryInvitation}>{retryingInvitation && <LoaderCircle className="spin" size={15} />} Try invitation again</button><ButtonLink to="/rooms" variant="secondary">Go to your rooms</ButtonLink></> : status === 'pending' ? <><h1>Request sent.</h1><p className="song-subtitle">Your request to join <strong>{roomName}</strong> is waiting for host approval. This page will update automatically when the host responds.</p><button type="button" className="button button-secondary" onClick={() => setPendingCheckRetry((current) => current + 1)}>Check approval status</button><ButtonLink to="/rooms" variant="secondary">Go to your rooms</ButtonLink></> : status === 'declined' ? <><h1>Request declined.</h1><p className="song-subtitle">The host declined your request to join <strong>{roomName}</strong>. You can send a new request for the host to review.</p>{error && <p className="song-error" role="alert">{error}</p>}<button className="button button-primary" disabled={retryingRequest} onClick={() => void retryDeclinedRequest()}>{retryingRequest ? <LoaderCircle className="spin" size={15} /> : null}{retryingRequest ? 'Sending request…' : 'Request again'}</button><ButtonLink to="/rooms" variant="secondary">Go to your rooms</ButtonLink></> : <><h1>You’re in.</h1><p className="song-subtitle">You joined <strong>{roomName}</strong>. Your team’s set is ready when the host starts a session.</p>{activeSessionId && <ButtonLink to={`/sessions/${activeSessionId}/${canControlSession ? 'host' : 'display'}`} size="lg">{canControlSession ? 'Open live session' : 'Join live session'} <ArrowUpRight size={15} /></ButtonLink>}<ButtonLink to={`/rooms/${roomId}`} variant="secondary">Open room <ArrowUpRight size={15} /></ButtonLink></>}</div></main>
}

export function RoomMembersPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const [roomName, setRoomName] = useState('Room members')
  const [roomOwnerId, setRoomOwnerId] = useState('')
  const [members, setMembers] = useState<RoomMember[]>([])
  const [memberQuery, setMemberQuery] = useState('')
  const [memberStatusFilter, setMemberStatusFilter] = useState<'all' | 'active' | 'pending' | 'revoked'>('all')
  const [loading, setLoading] = useState(true)
  const [removingMemberId, setRemovingMemberId] = useState('')
  const [memberToRemove, setMemberToRemove] = useState<RoomMember | null>(null)
  const [updatingMemberId, setUpdatingMemberId] = useState('')
  const [error, setError] = useState('')
  const loadSequence = useRef(0)
  const load = useCallback(async (showLoading = true) => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to manage members.'); setLoading(false); return }
    if (showLoading) setLoading(true)
    setError('')
    try {
      const [{ data: room, error: roomError }, { data, error: fetchError }] = await Promise.all([
        supabase.from('rooms').select('name,owner_id').eq('id', id).single(),
        supabase.from('room_memberships').select('id,user_id,role,status,created_at,co_host_permissions').eq('room_id', id).order('created_at'),
      ])
      if (requestId !== loadSequence.current) return
      if (fetchError || roomError || !room) { setError(fetchError?.message ?? roomError?.message ?? 'Room was not found.'); return }
      const roomMembers = (data ?? []) as RoomMember[]
      const memberIds = [...new Set(roomMembers.map((member) => member.user_id))]
      let profiles: Array<{ id: string; display_name: string | null; full_name: string | null; instrument_role: string | null; avatar_url: string | null }> = []
      let profileError = ''
      if (memberIds.length) {
        try {
          const result = await supabase.from('profiles').select('id,display_name,full_name,instrument_role,avatar_url').in('id', memberIds)
          profiles = result.data ?? []
          profileError = result.error?.message ?? ''
        } catch (loadProfilesError) {
          profileError = loadProfilesError instanceof Error ? loadProfilesError.message : 'Member profile details could not be loaded.'
        }
      }
      if (requestId !== loadSequence.current) return
      setRoomName(room.name)
      setRoomOwnerId(room.owner_id)
      setMembers(roomMembers.map((member) => {
        const profile = profiles.find((item) => item.id === member.user_id)
        return { ...member, display_name: profile?.display_name, full_name: profile?.full_name, instrument_role: profile?.instrument_role, avatar_url: profile?.avatar_url }
      }))
      if (profileError) setError(`Member list loaded, but profile details could not be refreshed: ${profileError}`)
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load room members. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [id])
  useEffect(() => {
    void load()
    return () => { loadSequence.current += 1 }
  }, [load])
  useEffect(() => {
    if (!supabase || !id) return
    const client = supabase
    let realtimeReady = false
    let alive = true
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refreshMembersDebounced = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; if (alive) void load(false) }, 200)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refreshMembersDebounced()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const channel = client.channel(`room-memberships:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_memberships', filter: `room_id=eq.${id}` }, refreshMembersDebounced)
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
  }, [id, load])
  const normalizedMemberQuery = memberQuery.trim().toLowerCase()
  const visibleMembers = members.filter((member) => {
    const name = member.display_name || member.full_name || ''
    const matchesQuery = !normalizedMemberQuery || `${name} ${member.instrument_role || ''} ${member.role}`.toLowerCase().includes(normalizedMemberQuery)
    return matchesQuery && (memberStatusFilter === 'all' || member.status === memberStatusFilter)
  })
  async function updateMember(memberId: string, update: { status?: string; role?: string; co_host_permissions?: CoHostPermissions }) {
    if (!supabase || updatingMemberId) return
    setUpdatingMemberId(memberId); setError('')
    try {
      const { error: updateError } = update.status === 'active'
        ? await supabase.rpc('approve_room_membership', { p_membership_id: memberId })
        : await supabase.from('room_memberships').update(update).eq('id', memberId)
      const staleRequestError = updateError?.message.toLowerCase().includes('no longer pending') || updateError?.message.toLowerCase().includes('could not be found')
      if (updateError && update.status === 'active' && staleRequestError) {
        const { data: currentMembership, error: currentError } = await supabase.from('room_memberships').select('status').eq('id', memberId).maybeSingle()
        void load(false)
        if (currentError) setError(currentError.message)
        else if (currentMembership?.status === 'active') setError('')
        else setError(currentMembership ? `This request was already handled (${currentMembership.status}). The member list has been refreshed.` : 'This request was already removed. The member list has been refreshed.')
      } else if (updateError) setError(updateError.message)
      else void load(false)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update this room member.')
    } finally { setUpdatingMemberId('') }
  }
  async function removeMember(memberId: string) {
    const member = members.find((item) => item.id === memberId)
    if (!supabase || !member || removingMemberId) return
    setMemberToRemove(member)
  }
  async function confirmRemoveMember() {
    const member = memberToRemove
    if (!supabase || !member || removingMemberId) return
    const memberId = member.id
    setRemovingMemberId(memberId); setError('')
    try {
      const { data: session, error: sessionError } = await supabase.from('room_sessions').select('id').eq('room_id', id).in('status', ['live', 'paused']).order('started_at', { ascending: false }).limit(1).maybeSingle()
      if (sessionError) { setError(sessionError.message); return }
      if (session) {
        const { data: participant, error: participantError } = await supabase.from('room_session_members').select('left_at').eq('session_id', session.id).eq('user_id', member.user_id).maybeSingle()
        if (participantError) { setError(participantError.message); return }
        if (participant && !participant.left_at) {
          const { error: sessionRemoveError } = await supabase.rpc('remove_room_session_member', { p_session_id: session.id, p_user_id: member.user_id })
          if (sessionRemoveError) { setError(sessionRemoveError.message); return }
        }
      }
      const { error: deleteError } = await supabase.from('room_memberships').delete().eq('id', memberId)
      if (deleteError) setError(deleteError.message)
      else { setMemberToRemove(null); await load(false) }
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'Could not remove this room member.')
    } finally { setRemovingMemberId('') }
  }
  const canAssignCoHosts = roomOwnerId === user?.id || members.some((member) => member.user_id === user?.id && member.role === 'host' && member.status === 'active')
  const canManageMembers = canAssignCoHosts || members.some((member) => member.user_id === user?.id && member.role === 'co_host' && member.status === 'active' && member.co_host_permissions?.manage_members)
  const permissionOptions: Array<{ key: keyof CoHostPermissions; label: string }> = [
    { key: 'manage_playlist', label: 'Edit playlist' },
    { key: 'manage_invitations', label: 'Manage invitations' },
    { key: 'manage_members', label: 'Approve and remove members' },
    { key: 'control_session', label: 'Start and control session' },
    { key: 'end_session', label: 'End session' },
    { key: 'send_cues', label: 'Send live musical cues' },
    { key: 'target_cues', label: 'Target cues to musicians or instruments' },
    { key: 'cancel_cues', label: 'Cancel live cues' },
  ]
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Loading members…</div>
  return <main className="song-page"><RoomTopbar>{canManageMembers && <ButtonLink to={`/rooms/${id}/invite`} variant="secondary"><QrCode size={14} /> Invite people</ButtonLink>}</RoomTopbar><div className="song-content members-content"><Link className="song-back" to={`/rooms/${id}`}><ArrowLeft size={14} /> {roomName}</Link><p className="eyebrow"><span className="eyebrow-dot" /> TEAM ACCESS</p><h1>Room members</h1><p className="song-subtitle">Membership here is separate from organization membership.</p>{error && <RoomError message={error} />}{error && !members.length && <button type="button" className="button button-secondary" onClick={() => void load()}>Try loading again</button>}{members.length > 0 && <div className="members-tools"><label className="song-search"><Search size={15} /><input value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} placeholder="Search members or roles" aria-label="Search room members" /></label><label><span>Status</span><select value={memberStatusFilter} onChange={(event) => setMemberStatusFilter(event.target.value as typeof memberStatusFilter)}><option value="all">All members</option><option value="active">Active</option><option value="pending">Pending requests</option><option value="revoked">Declined</option></select></label><small>{visibleMembers.length} of {members.length}</small></div>}{visibleMembers.length ? <div className="members-table">{visibleMembers.map((member) => <div className="member-row member-row-expanded" key={member.id}><span className="member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt={`${member.display_name || member.full_name || 'Room member'} profile`} /> : member.role === 'host' ? 'H' : member.role === 'co_host' ? 'C' : 'M'}</span><div className="member-identity"><b>{member.display_name || member.full_name || (member.role === 'host' ? 'Room host' : `Member ${member.user_id.slice(0, 8)}`)}</b><small>{member.instrument_role || `Account ${member.user_id.slice(0, 8)}`}</small></div><span className={`member-status status-${member.status}`}>{member.status}</span>{member.role === 'host' ? <span className="member-role">Host</span> : <>{canAssignCoHosts ? <select className="member-role-select" value={member.role} disabled={updatingMemberId === member.id} onChange={(event) => void updateMember(member.id, { role: event.target.value })} aria-label="Member role"><option value="member">Member</option><option value="co_host">Co-host</option></select> : <span className="member-role">{member.role === 'co_host' ? 'Co-host' : 'Member'}</span>}{canManageMembers && (member.status === 'pending' ? <div className="member-request-actions"><button className="button button-primary member-action" disabled={updatingMemberId === member.id} onClick={() => void updateMember(member.id, { status: 'active' })}>{updatingMemberId === member.id ? <LoaderCircle className="spin" size={13} /> : <Check size={13} />} Approve</button><button className="button button-ghost member-decline" disabled={updatingMemberId === member.id} onClick={() => void updateMember(member.id, { status: 'revoked' })}>{updatingMemberId === member.id ? null : <X size={13} />} Decline</button></div> : <button className="button button-ghost member-remove" disabled={removingMemberId === member.id} onClick={() => void removeMember(member.id)}>{removingMemberId === member.id ? <><LoaderCircle className="spin" size={13} /> Removing</> : 'Remove'}</button>)}</>}{member.role === 'co_host' && canAssignCoHosts && <div className="cohost-permissions"><b>Co-host permissions</b><div>{permissionOptions.map(({ key, label }) => <label key={key}><input type="checkbox" checked={member.co_host_permissions?.[key] ?? defaultCoHostPermissions[key]} onChange={(event) => void updateMember(member.id, { co_host_permissions: { ...defaultCoHostPermissions, ...member.co_host_permissions, [key]: event.target.checked } })} /><span>{label}</span></label>)}</div></div>}</div>)}</div> : members.length ? <div className="song-empty compact"><h2>No members match these filters.</h2><p>Try a different name, role, or status.</p><button className="button button-secondary" onClick={() => { setMemberQuery(''); setMemberStatusFilter('all') }}>Clear filters</button></div> : <div className="song-empty"><UsersRound size={22} /><h2>No members yet.</h2><p>Invite your team to request access to this room.</p></div>}<div className="members-note"><LockKeyhole size={15} /><span>Co-host capabilities are checked on the server and can be changed by the room host.</span></div></div><RoomMemberRemovalDialog memberName={memberToRemove ? memberToRemove.display_name || memberToRemove.full_name || 'this member' : null} roomName={roomName} busy={Boolean(removingMemberId)} onCancel={() => setMemberToRemove(null)} onConfirm={() => void confirmRemoveMember()} /></main>
}
