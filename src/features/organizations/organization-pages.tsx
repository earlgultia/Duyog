import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowUpRight, Building2, Check, ImagePlus, LockKeyhole, Music2, Plus, Radio, Search, Settings2, Trash2, UsersRound, X } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { z } from 'zod'
import { ButtonLink } from '../../components/ui/button'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'

type Organization = { id: string; name: string; description: string | null; location: string | null; logo_url?: string | null; owner_id?: string; created_at?: string }
type OrganizationMember = { id: string; user_id: string; role: string; created_at: string; full_name?: string | null; display_name?: string | null; avatar_url?: string | null }
type SharedSong = { id: string; owner_id: string; title: string; artist: string | null; original_key: string | null; bpm: number | null; owner_name?: string; owner_avatar_url?: string | null }
type LibrarySong = { id: string; title: string; artist: string | null; original_key: string | null; bpm: number | null; updated_at: string }
type SharedPlaylistTemplate = { id: string; owner_id: string; name: string; updated_at: string; songCount: number; owner_name: string; owner_avatar_url: string | null }
type OrganizationRoom = { id: string; name: string; service_date: string | null; service_time: string | null; service_location: string | null; owner_id: string; require_approval: boolean; membershipStatus: 'active' | 'pending' | 'revoked' | null }

function OrgTopbar({ organizationName }: { organizationName?: string }) {
  return <header className="song-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><nav><Link to="/dashboard">Workspace</Link><span>{organizationName || 'Organizations'}</span></nav></header>
}
function OrgError({ children }: { children: string }) { return <div className="song-error" role="alert">{children}</div> }

export function OrganizationListPage() {
  const { user } = useAuth()
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const loadSequence = useRef(0)
  const load = useCallback(async (showLoading = true) => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to load organizations.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    try {
      const { data, error: fetchError } = await supabase.from('organizations').select('id,name,description,location,logo_url,created_at').order('created_at', { ascending: false })
      if (requestId !== loadSequence.current) return
      if (fetchError) { setError(fetchError.message); return }
      setOrganizations(data ?? [])
      setError('')
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load organizations. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    void load(true)
    return () => { loadSequence.current += 1 }
  }, [load])
  useEffect(() => {
    if (!supabase || !user?.id) return
    const client = supabase
    let realtimeReady = false
    let alive = true
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refresh = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; if (alive) void load(false) }, 250)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refresh()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const channel = client.channel(`organizations:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_members', filter: `user_id=eq.${user.id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations' }, refresh)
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
  return <main className="song-page"><OrgTopbar /><div className="song-content"><div className="song-heading-row"><div><p className="eyebrow"><span className="eyebrow-dot" /> CHURCHES & TEAMS</p><h1>Organizations</h1><p className="song-subtitle">Share a song library and coordinate rooms with your organization.</p></div><ButtonLink to="/organizations/create" size="lg"><Plus size={16} /> New organization</ButtonLink></div>{error && <OrgError>{error}</OrgError>}{error && !organizations.length && <button type="button" className="button button-secondary" onClick={() => void load(true)}>Try loading again</button>}{loading ? <div className="song-loading"><LoaderCircle className="spin" size={18} /> Loading organizations...</div> : organizations.length ? <div className="room-grid">{organizations.map((organization) => <Link className="room-card org-card" key={organization.id} to={`/organizations/${organization.id}`}><div className="room-card-top"><span className="room-card-index">ORGANIZATION</span>{organization.logo_url ? <img className="org-card-logo" src={organization.logo_url} alt="" /> : <Building2 size={15} />}</div><h2>{organization.name}</h2><p>{organization.description || organization.location || 'Shared worship workspace'}</p><div className="room-card-bottom"><span>Open organization</span><ArrowUpRight size={15} /></div></Link>)}</div> : <div className="song-empty"><span className="empty-icon"><Building2 size={21} /></span><h2>Start an organization.</h2><p>Bring your church's songs and worship rooms into one shared space.</p><ButtonLink to="/organizations/create"><Plus size={15} /> Create an organization</ButtonLink></div>}</div></main>
}

const organizationSchema = z.object({ name: z.string().trim().min(2, 'Organization name needs at least 2 characters.'), description: z.string(), location: z.string() })
export function OrganizationCreatePage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const parsed = organizationSchema.safeParse({ name, description, location })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check organization details.'); return }
    if (!supabase || !user) { setError('Connect Supabase and sign in before creating an organization.'); return }
    setPending(true)
    const { data: organizationId, error: createError } = await supabase.rpc('create_organization_with_owner', {
      p_name: parsed.data.name,
      p_description: parsed.data.description || null,
      p_location: parsed.data.location || null,
    })
    setPending(false)
    if (createError || !organizationId) { setError(createError?.message ?? 'Organization could not be created.'); return }
    navigate(`/organizations/${organizationId}`, { replace: true })
  }
  return <main className="song-page"><OrgTopbar /><div className="song-content org-form-content"><Link className="song-back" to="/organizations"><ArrowLeft size={14} /> Organizations</Link><p className="eyebrow"><span className="eyebrow-dot" /> SHARED WORSHIP SPACE</p><h1>Create an organization.</h1><p className="song-subtitle">Organization membership and room membership remain separate.</p><form className="room-form" onSubmit={submit} noValidate><label className="editor-field"><span>Organization name <b>*</b></span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Church or worship team" /></label><label className="editor-field"><span>Description</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="A little about your community" /></label><label className="editor-field"><span>Location</span><input value={location} onChange={(event) => setLocation(event.target.value)} placeholder="City or area" /></label>{error && <OrgError>{error}</OrgError>}<div className="room-form-footer"><span>You’ll be the organization owner.</span><button className="button button-primary" disabled={pending}>{pending && <LoaderCircle className="spin" size={15} />} Create organization <ArrowUpRight size={14} /></button></div></form></div></main>
}

function OrganizationSettings({ organization, canManage, onSaved }: { organization: Organization; canManage: boolean; onSaved: (organization: Organization) => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(organization.name)
  const [description, setDescription] = useState(organization.description ?? '')
  const [location, setLocation] = useState(organization.location ?? '')
  const [logoUrl, setLogoUrl] = useState(organization.logo_url ?? '')
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const schema = z.object({ name: z.string().trim().min(2, 'Organization name needs at least 2 characters.'), description: z.string(), location: z.string(), logoUrl: z.string().trim().url('Enter a valid image URL.').or(z.literal('')) })
  if (!canManage) return null
  async function uploadLogo(file?: File) {
    if (!file) return
    setError(''); setMessage('')
    if (!supabase) { setError('Connect Supabase before uploading an organization logo.'); return }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    const supportedExtensions = ['jpg','jpeg','png','gif','webp','avif','heic','heif','bmp','tif','tiff','svg']
    if (!file.type.startsWith('image/') && !supportedExtensions.includes(extension)) { setError('Choose an image file, including an iPhone HEIC/HEIF photo.'); return }
    const safeExtension = /^[a-z0-9]{1,10}$/.test(extension) ? extension : 'img'
    const fallbackTypes: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif' }
    const contentType = file.type.startsWith('image/') ? file.type : fallbackTypes[safeExtension] || `image/${safeExtension}`
    const objectPath = `${organization.id}/logo.${safeExtension}`
    setUploadingLogo(true)
    try {
      const { error: uploadError } = await supabase.storage.from('organization-logos').upload(objectPath, file, { upsert: true, contentType, cacheControl: '0' })
      if (uploadError) {
        const storageSetupError = /bucket not found|row-level security|row level security/i.test(uploadError.message)
        setError(storageSetupError ? 'Supabase is blocking organization logo storage. Run supabase/migrations/202612270052_repair_organization_logo_storage_policies.sql in the Supabase SQL Editor, then try again.' : uploadError.message)
        return
      }
      const url = `${supabase.storage.from('organization-logos').getPublicUrl(objectPath).data.publicUrl}?v=${Date.now()}`
      setLogoUrl(url)
      setMessage('Logo uploaded. Save organization to apply it.')
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'Could not upload this organization logo. Check your connection and try again.')
    } finally {
      setUploadingLogo(false)
    }
  }
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage('')
    const parsed = schema.safeParse({ name, description, location, logoUrl })
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check organization details.'); return }
    if (!supabase) { setError('Connect Supabase before saving organization details.'); return }
    setSaving(true)
    const values = { name: parsed.data.name, description: parsed.data.description.trim() || null, location: parsed.data.location.trim() || null, logo_url: parsed.data.logoUrl || null }
    const { error: saveError } = await supabase.from('organizations').update(values).eq('id', organization.id)
    setSaving(false)
    if (saveError) setError(saveError.message)
    else { onSaved({ ...organization, ...values }); setMessage('Organization details saved.'); setEditing(false) }
  }
  return <section className="org-settings-panel"><header><span className="org-settings-avatar">{organization.logo_url ? <img src={organization.logo_url} alt="" /> : <Building2 size={17} />}</span><div><span className="panel-step">ORGANIZATION DETAILS</span><h2>Profile and identity</h2></div><button className="button button-ghost" onClick={() => { setEditing((current) => !current); setError(''); setMessage('') }}><Settings2 size={14} /> {editing ? 'Cancel edit' : 'Edit details'}</button></header>{editing && <form className="org-settings-form" onSubmit={(event) => void save(event)}><label className="editor-field"><span>Organization name</span><input required value={name} onChange={(event) => setName(event.target.value)} /></label><label className="editor-field"><span>Description</span><textarea rows={3} value={description} onChange={(event) => setDescription(event.target.value)} /></label><label className="editor-field"><span>Location</span><input value={location} onChange={(event) => setLocation(event.target.value)} /></label><div className="org-logo-upload"><input ref={logoInputRef} className="profile-image-input" type="file" accept="image/*,.heic,.heif,.avif" aria-label="Choose an organization logo" onChange={(event) => { void uploadLogo(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} /><button type="button" className="button button-secondary" disabled={uploadingLogo} onClick={() => logoInputRef.current?.click()}>{uploadingLogo ? <LoaderCircle className="spin" size={14} /> : <ImagePlus size={14} />} {uploadingLogo ? 'Uploading logo…' : 'Upload organization logo'}</button><small>Choose an image from your device, including iPhone HEIC/HEIF. Save organization after upload.</small></div>{logoUrl && <img className="org-logo-preview" src={logoUrl} alt="Organization logo preview" />}{error && <OrgError>{error}</OrgError>}<footer><button className="button button-primary" disabled={saving || uploadingLogo}>{saving ? <LoaderCircle className="spin" size={14} /> : null} Save organization</button></footer></form>}{message && <small className="org-settings-message">{message}</small>}</section>
}

export function OrganizationDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [members, setMembers] = useState<OrganizationMember[]>([])
  const [songs, setSongs] = useState<SharedSong[]>([])
  const [songLibraryQuery, setSongLibraryQuery] = useState('')
  const [playlists, setPlaylists] = useState<SharedPlaylistTemplate[]>([])
  const [playlistToRemove, setPlaylistToRemove] = useState<SharedPlaylistTemplate | null>(null)
  const [playlistToUse, setPlaylistToUse] = useState<SharedPlaylistTemplate | null>(null)
  const [removingPlaylistId, setRemovingPlaylistId] = useState('')
  const [organizationRooms, setOrganizationRooms] = useState<OrganizationRoom[]>([])
  const [requestingOrganizationRoom, setRequestingOrganizationRoom] = useState('')
  const [cancelingOrganizationRoom, setCancelingOrganizationRoom] = useState('')
  const [organizationRoomToCancel, setOrganizationRoomToCancel] = useState<OrganizationRoom | null>(null)
  const [roomCount, setRoomCount] = useState(0)
  const [canManage, setCanManage] = useState(false)
  const [canShareSongs, setCanShareSongs] = useState(false)
  const [songPickerOpen, setSongPickerOpen] = useState(false)
  const [librarySongs, setLibrarySongs] = useState<LibrarySong[]>([])
  const [librarySongsLoading, setLibrarySongsLoading] = useState(false)
  const [librarySongQuery, setLibrarySongQuery] = useState('')
  const [addingSongId, setAddingSongId] = useState('')
  const [songPickerError, setSongPickerError] = useState('')
  const [songAddedMessage, setSongAddedMessage] = useState('')
  const [unshareSong, setUnshareSong] = useState<SharedSong | null>(null)
  const [unsharingSongId, setUnsharingSongId] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteStep, setDeleteStep] = useState<'confirm' | 'password' | null>(null)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const loadSequence = useRef(0)
  const load = useCallback(async (showLoading = true) => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to open this organization.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    try {
      const [{ data: org, error: orgError }, { data: memberRows, error: membersError }, { data: songRows, error: songsError }, { data: roomRows, error: roomsError }, { data: playlistRows, error: playlistsError }] = await Promise.all([
        supabase.from('organizations').select('id,owner_id,name,description,location,logo_url,created_at').eq('id', id).single(),
        supabase.from('organization_members').select('id,user_id,role,created_at').eq('organization_id', id).order('created_at'),
        supabase.from('songs').select('id,owner_id,title,artist,original_key,bpm').eq('organization_id', id).is('deleted_at', null).order('title'),
        supabase.from('rooms').select('id,name,service_date,service_time,service_location,owner_id,require_approval').eq('organization_id', id).is('archived_at', null).order('created_at', { ascending: false }),
        supabase.from('playlist_templates').select('id,owner_id,name,updated_at').eq('organization_id', id).order('updated_at', { ascending: false }),
      ])
      if (requestId !== loadSequence.current) return
      if (orgError || membersError || songsError || roomsError || playlistsError || !org) { setError(orgError?.message ?? membersError?.message ?? songsError?.message ?? roomsError?.message ?? playlistsError?.message ?? 'Organization was not found.'); return }
      const profileIds = [...new Set([...(memberRows ?? []).map((member) => member.user_id), ...(songRows ?? []).map((song) => song.owner_id), ...(playlistRows ?? []).map((template) => template.owner_id)])]
      let profiles: Array<{ id: string; full_name: string | null; display_name: string | null; avatar_url: string | null }> = []
      let profileError = ''
      if (profileIds.length) {
        try {
          const result = await supabase.from('profiles').select('id,full_name,display_name,avatar_url').in('id', profileIds)
          profiles = result.data ?? []
          profileError = result.error?.message ?? ''
        } catch (loadProfilesError) {
          profileError = loadProfilesError instanceof Error ? loadProfilesError.message : 'Organization profiles could not be loaded.'
        }
      }
      const templateIds = (playlistRows ?? []).map((template) => template.id)
      const { data: playlistItems } = templateIds.length ? await supabase.from('playlist_template_songs').select('playlist_id').in('playlist_id', templateIds) : { data: [] }
      const organizationRoomIds = (roomRows ?? []).map((room) => room.id)
      const { data: ownRoomMemberships, error: ownMembershipError } = user?.id && organizationRoomIds.length
        ? await supabase.from('room_memberships').select('room_id,status').in('room_id', organizationRoomIds).eq('user_id', user.id)
        : { data: [], error: null }
      if (requestId !== loadSequence.current) return
      const roomStatus = new Map((ownRoomMemberships ?? []).map((membership) => [membership.room_id, membership.status as OrganizationRoom['membershipStatus']]))
      const songCounts = new Map<string, number>()
      for (const item of playlistItems ?? []) songCounts.set(item.playlist_id, (songCounts.get(item.playlist_id) ?? 0) + 1)
      setOrganization(org); setSongs((songRows ?? []).map((song) => {
        const owner = profiles.find((profile) => profile.id === song.owner_id)
        return { ...song, owner_name: owner?.display_name || owner?.full_name || 'Organization member', owner_avatar_url: owner?.avatar_url ?? null }
      })); setRoomCount(roomRows?.length ?? 0)
      setOrganizationRooms((roomRows ?? []).map((room) => ({ ...room, membershipStatus: room.owner_id === user?.id ? 'active' : roomStatus.get(room.id) ?? null })))
      setPlaylists((playlistRows ?? []).map((template) => {
        const owner = profiles.find((profile) => profile.id === template.owner_id)
        return { ...template, songCount: songCounts.get(template.id) ?? 0, owner_name: owner?.display_name || owner?.full_name || 'Organization member', owner_avatar_url: owner?.avatar_url ?? null }
      }))
      setMembers((memberRows ?? []).map((member) => ({ ...member, ...profiles.find((profile) => profile.id === member.user_id) })))
      const ownRole = memberRows?.find((member) => member.user_id === user?.id)?.role
      setCanManage(org.owner_id === user?.id || ['owner','admin','music_director'].includes(ownRole ?? ''))
      setCanShareSongs(org.owner_id === user?.id || Boolean(ownRole))
      setError(ownMembershipError?.message ?? profileError)
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load this organization. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [id, user])
  useEffect(() => {
    void load(true)
    return () => { loadSequence.current += 1 }
  }, [load])
  useEffect(() => {
    if (!supabase || !id) return
    const client = supabase
    let realtimeReady = false
    let alive = true
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refresh = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; if (alive) void load(false) }, 250)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refresh()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const channel = client.channel(`organization-detail-members:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_members', filter: `organization_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations', filter: `id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'songs', filter: `organization_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `organization_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlist_templates', filter: `organization_id=eq.${id}` }, refresh)
    if (user?.id) channel.on('postgres_changes', { event: '*', schema: 'public', table: 'room_memberships', filter: `user_id=eq.${user.id}` }, refresh)
    channel.subscribe((status) => {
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
  }, [id, load, user?.id])
  useEffect(() => {
    if (!deleteStep) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deleting) { setDeleteStep(null); setDeletePassword(''); setDeleteError('') }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [deleteStep, deleting])
  useEffect(() => {
    if (!songPickerOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !addingSongId) setSongPickerOpen(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [songPickerOpen, addingSongId])
  useEffect(() => {
    if (!unshareSong) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !unsharingSongId) setUnshareSong(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [unshareSong, unsharingSongId])
  async function openSongPicker() {
    setSongPickerOpen(true); setSongPickerError(''); setSongAddedMessage(''); setLibrarySongQuery(''); setLibrarySongsLoading(true)
    if (!supabase || !user) { setSongPickerError('Sign in to choose a song from your library.'); setLibrarySongsLoading(false); return }
    const { data, error: fetchError } = await supabase.from('songs').select('id,title,artist,original_key,bpm,updated_at').eq('owner_id', user.id).is('organization_id', null).is('deleted_at', null).order('title')
    if (fetchError) setSongPickerError(fetchError.message)
    else setLibrarySongs(data ?? [])
    setLibrarySongsLoading(false)
  }
  async function addLibrarySong(song: LibrarySong) {
    if (!supabase || !user || !organization || addingSongId) return
    setAddingSongId(song.id); setSongPickerError('')
    const { error: saveError } = await supabase.rpc('share_song_with_organization', { p_song_id: song.id, p_organization_id: organization.id })
    setAddingSongId('')
    if (saveError) setSongPickerError(saveError.message)
    else {
      setLibrarySongs((current) => current.filter((item) => item.id !== song.id))
      setError('')
      setSongAddedMessage(`${song.title} was added to the shared song library.`)
      setSongPickerOpen(false)
      await load(false)
    }
  }
  async function removeSharedSong(song: SharedSong) {
    if (!supabase || !organization || unsharingSongId) return
    setUnsharingSongId(song.id)
    const { error: unshareError } = await supabase.rpc('unshare_song_from_organization', { p_song_id: song.id, p_organization_id: organization.id })
    setUnsharingSongId('')
    if (unshareError) { setError(unshareError.message); setUnshareSong(null); return }
    setSongs((current) => current.filter((item) => item.id !== song.id))
    setSongAddedMessage(`${song.title} was removed from this organization and remains in its owner’s song library.`)
    setUnshareSong(null)
  }
  async function requestOrganizationRoom(room: OrganizationRoom) {
    if (!supabase || requestingOrganizationRoom || room.membershipStatus === 'active' || room.membershipStatus === 'pending') return
    setRequestingOrganizationRoom(room.id); setError('')
    const { error: requestError } = await supabase.rpc('request_organization_room_access', { p_room_id: room.id })
    setRequestingOrganizationRoom('')
    if (requestError) setError(requestError.message)
    else await load(false)
  }
  async function cancelOrganizationRoomRequest(room: OrganizationRoom) {
    if (!supabase || !user || cancelingOrganizationRoom || room.membershipStatus !== 'pending') return
    setError('')
    setOrganizationRoomToCancel(room)
  }
  async function confirmCancelOrganizationRoomRequest() {
    const room = organizationRoomToCancel
    if (!supabase || !user || !room || cancelingOrganizationRoom || room.membershipStatus !== 'pending') return
    setCancelingOrganizationRoom(room.id); setError('')
    try {
      const { data, error: cancelError } = await supabase.from('room_memberships').delete().eq('room_id', room.id).eq('user_id', user.id).eq('status', 'pending').select('room_id').maybeSingle()
      if (cancelError) setError(cancelError.message)
      else if (!data) setError('This room request changed before it could be canceled. Refresh the page and try again.')
      else { setOrganizationRoomToCancel(null); await load(false) }
    } catch (cancelError) { setError(cancelError instanceof Error ? cancelError.message : 'Could not cancel this room request.') }
    finally { setCancelingOrganizationRoom('') }
  }
  async function removeSharedPlaylistTemplate() {
    const template = playlistToRemove
    if (!supabase || !template || removingPlaylistId || (template.owner_id !== user?.id && !canManage)) return
    setRemovingPlaylistId(template.id); setError('')
    try {
      const { data, error: removeError } = await supabase.from('playlist_templates').delete().eq('id', template.id).eq('organization_id', organization?.id ?? '').select('id').maybeSingle()
      if (removeError) setError(removeError.message)
      else if (!data) setError('This playlist template changed before it could be removed. Refresh the organization and try again.')
      else { setPlaylistToRemove(null); await load(false) }
    } catch (removeError) { setError(removeError instanceof Error ? removeError.message : 'Could not remove this shared playlist template.') }
    finally { setRemovingPlaylistId('') }
  }
  async function deleteOrganization() {
    if (!supabase || !organization || !user || organization.owner_id !== user.id || !user.email || deleting || !deletePassword) return
    setDeleting(true)
    setDeleteError('')
    try {
      const { data: verified, error: verificationError } = await supabase.auth.signInWithPassword({ email: user.email, password: deletePassword })
      if (verificationError || verified.user?.id !== user.id) {
        setDeleteError('Password verification failed. Check your password and try again. Google-only accounts need a password set on the Profile page first.')
        return
      }
      const { error: deleteError } = await supabase.from('organizations').delete().eq('id', organization.id)
      if (deleteError) setDeleteError(deleteError.message)
      else navigate('/organizations', { replace: true })
    } catch (deleteError) {
      setDeleteError(deleteError instanceof Error ? deleteError.message : 'Could not verify your password or delete the organization. Try again.')
    } finally {
      setDeleting(false)
    }
  }
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={18} /> Loading organization...</div>
  const visibleLibrarySongs = librarySongs.filter((song) => `${song.title} ${song.artist ?? ''}`.toLowerCase().includes(librarySongQuery.trim().toLowerCase()))
  const visibleOrganizationSongs = songs.filter((song) => `${song.title} ${song.artist ?? ''} ${song.original_key ?? ''} ${song.owner_name ?? ''}`.toLowerCase().includes(songLibraryQuery.trim().toLowerCase()))
  if (!organization) return <main className="song-page"><OrgTopbar /><div className="song-content"><OrgError>{error || 'Organization was not found.'}</OrgError><button type="button" className="button button-secondary" onClick={() => void load(true)}>Try loading again</button><ButtonLink to="/organizations" variant="secondary">Back to organizations</ButtonLink></div></main>
  return <main className="song-page"><OrgTopbar organizationName={organization.name} /><div className="song-content org-detail-content"><Link className="song-back" to="/organizations"><ArrowLeft size={14} /> Organizations</Link><p className="eyebrow"><span className="eyebrow-dot" /> SHARED WORSHIP SPACE</p><div className="org-detail-brand">{organization.logo_url && <img src={organization.logo_url} alt="" />}<h1 className="room-detail-title">{organization.name}</h1></div><p className="song-subtitle">{organization.description || organization.location || 'Your shared worship community.'}</p>{error && <OrgError>{error}</OrgError>}{songAddedMessage && <p className="org-song-added" role="status"><Check size={14} /> {songAddedMessage}</p>}<div className="room-stats"><div><span>MEMBERS</span><b>{members.length}</b></div><div><span>SHARED SONGS</span><b>{songs.length}</b></div><div><span>ROOMS</span><b>{roomCount}</b></div></div><div className="org-actions">{canShareSongs && <button className="button button-primary" type="button" onClick={() => void openSongPicker()}><Plus size={14} /> Add shared song</button>}<ButtonLink to={`/organizations/${organization.id}/members`} variant="secondary"><UsersRound size={14} /> Manage members</ButtonLink>{canManage && <ButtonLink to={`/rooms/create?organizationId=${organization.id}`} variant="secondary"><Plus size={14} /> Create organization room</ButtonLink>}</div><OrganizationSettings organization={organization} canManage={canManage} onSaved={setOrganization} /><div className="org-detail-grid"><details className="org-detail-dropdown"><summary><span><b>Shared song library</b><small>{songs.length} {songs.length === 1 ? "song" : "songs"} shared</small></span></summary><section className="room-overview-panel"><header><div><span className="panel-step">01</span><h2>Shared song library</h2></div></header>{songs.length > 0 && <label className="org-song-search"><Search size={14} /><input value={songLibraryQuery} onChange={(event) => setSongLibraryQuery(event.target.value)} placeholder="Search title, artist, key, or contributor" aria-label="Search organization songs" /><span>{visibleOrganizationSongs.length} / {songs.length}</span></label>}{visibleOrganizationSongs.length ? <ul className="org-song-list">{visibleOrganizationSongs.map((song) => <li key={song.id}><Link to={`/songs/${song.id}`}><span className="org-song-icon"><Music2 size={14} /></span><span className="org-song-copy"><b>{song.title}</b><small>{song.artist || 'Artist not listed'}{song.original_key ? ` · ${song.original_key}` : ''}</small><small className="org-song-contributor">{song.owner_avatar_url ? <img src={song.owner_avatar_url} alt="" /> : <span>{song.owner_name?.slice(0, 1).toUpperCase()}</span>} Shared by {song.owner_name}</small></span><ArrowUpRight size={14} /></Link>{(song.owner_id === user?.id || canManage) && <button type="button" className="org-unshare-trigger" disabled={Boolean(unsharingSongId)} onClick={() => setUnshareSong(song)} aria-label={`Remove ${song.title} from this organization`}>{unsharingSongId === song.id ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}</button>}</li>)}</ul> : songs.length ? <div className="room-panel-empty"><Search size={17} /><span>No shared songs match that search.</span><button className="button button-secondary" type="button" onClick={() => setSongLibraryQuery("")}>Clear search</button></div> : <div className="room-panel-empty"><Music2 size={17} /><span>No songs are shared yet.</span>{canShareSongs && <button className="button button-secondary" type="button" onClick={() => void openSongPicker()}>Add shared song</button>}</div>}</section></details><details className="org-detail-dropdown"><summary><span><b>Organization members</b><small>{members.length} {members.length === 1 ? "member" : "members"}</small></span></summary><section className="room-overview-panel"><header><div><span className="panel-step">02</span><h2>Organization members</h2></div><ButtonLink to={`/organizations/${organization.id}/members`} variant="ghost">Manage <ArrowUpRight size={13} /></ButtonLink></header><ul className="room-member-preview">{members.slice(0, 5).map((member) => <li key={member.id}><span className="member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt={`${member.display_name || member.full_name || 'Member'} profile`} /> : member.role === 'owner' ? 'O' : 'M'}</span><div><b>{member.display_name || member.full_name || 'PRAISELY member'}</b><small>{member.role.replace('_',' ')}</small></div>{member.user_id === organization.owner_id && <Check size={14} />}</li>)}</ul></section></details><section className="room-overview-panel org-room-list-panel"><header><div><span className="panel-step">03</span><h2>Organization rooms</h2></div></header>{organizationRooms.length ? <ul>{organizationRooms.map((room) => { const roomAccess = room.membershipStatus; const serviceDetails = [room.service_date ? `Service ${new Date(`${room.service_date}T12:00:00`).toLocaleDateString()}` : '', room.service_time ? new Date(`1970-01-01T${room.service_time.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', room.service_location || ''].filter(Boolean).join(' · '); return <li key={room.id}><span className="org-room-icon"><Radio size={15} /></span>{roomAccess === 'active' ? <Link to={`/rooms/${room.id}`}><b>{room.name}</b><small>{serviceDetails || 'Room access active'}</small></Link> : <div><b>{room.name}</b><small>{serviceDetails || 'Organization room'}</small></div>}{roomAccess === 'active' ? <Link className="org-room-access" to={`/rooms/${room.id}`}>Open room <ArrowUpRight size={13} /></Link> : roomAccess === 'pending' ? <span className="org-room-pending-actions"><span className="org-room-access status-pending">Request pending</span><button type="button" className="org-room-access org-room-request-action" disabled={cancelingOrganizationRoom === room.id} onClick={() => void cancelOrganizationRoomRequest(room)}>{cancelingOrganizationRoom === room.id ? 'Canceling…' : 'Cancel request'}</button></span> : <button type="button" className="org-room-access org-room-request-action" disabled={requestingOrganizationRoom === room.id} onClick={() => void requestOrganizationRoom(room)}>{requestingOrganizationRoom === room.id ? <><LoaderCircle className="spin" size={13} /> Sending…</> : roomAccess === 'revoked' ? <>Request again <ArrowUpRight size={13} /></> : room.require_approval ? <>Request access <ArrowUpRight size={13} /></> : <>Join room <ArrowUpRight size={13} /></>}</button>}</li>})}</ul> : <div className="room-panel-empty"><Radio size={17} /><span>No rooms have been added to this organization.</span>{canManage && <ButtonLink to={`/rooms/create?organizationId=${organization.id}`} variant="secondary">Create organization room</ButtonLink>}</div>}<p className="org-room-access-note">Organization membership and room access are separate. Ask a room manager for an invitation to join a room.</p></section><section className="room-overview-panel org-playlist-panel"><header><div><span className="panel-step">04</span><h2>Shared playlist templates</h2></div></header>{playlists.length ? <ul className="org-song-list">{playlists.map((playlist) => <li key={playlist.id}><span className="org-song-icon"><Music2 size={14} /></span><span className="org-song-copy"><b>{playlist.name}</b><small>{playlist.songCount} songs · Updated {new Date(playlist.updated_at).toLocaleDateString()}</small><small className="org-song-contributor">{playlist.owner_avatar_url ? <img src={playlist.owner_avatar_url} alt="" /> : <span>{playlist.owner_name.slice(0, 1).toUpperCase()}</span>} Shared by {playlist.owner_name}</small></span>{organizationRooms.some((room) => room.membershipStatus === "active") && <button type="button" className="org-room-access" onClick={() => setPlaylistToUse(playlist)} aria-label={`Use ${playlist.name} in a room`}>Use in room <ArrowUpRight size={13} /></button>}{(playlist.owner_id === user?.id || canManage) && <button type="button" className="org-unshare-trigger" disabled={Boolean(removingPlaylistId)} onClick={() => { setError(""); setPlaylistToRemove(playlist) }} aria-label={`Remove ${playlist.name} shared playlist template`}>{removingPlaylistId === playlist.id ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}</button>}</li>)}</ul> : <div className="room-panel-empty"><Music2 size={17} /><span>No organization playlist templates yet.</span>{canManage && <small>Save a room set as a shared template from its playlist editor.</small>}</div>}<p className="org-playlist-note">Templates keep their own song snapshots and can be loaded when preparing a room set.</p></section></div>{organization.owner_id === user?.id && <section className="org-danger-zone"><div><span className="panel-step">DANGER ZONE</span><h2>Delete this organization</h2><p>Members and shared templates are removed. Songs and rooms remain as personal items.</p></div><button type="button" className="button button-ghost danger-text" disabled={deleting} onClick={() => { setDeleteStep('confirm'); setDeleteError('') }}>{deleting ? <LoaderCircle className="spin" size={14} /> : <Trash2 size={14} />}{deleting ? " Deleting..." : " Delete organization"}</button></section>}{songPickerOpen && createPortal(<div className="org-song-picker-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !addingSongId) setSongPickerOpen(false) }}><section className="org-song-picker" role="dialog" aria-modal="true" aria-labelledby="org-song-picker-title"><button className="org-delete-close" type="button" disabled={Boolean(addingSongId)} onClick={() => setSongPickerOpen(false)} aria-label="Close song picker"><X size={17} /></button><span className="org-song-picker-icon"><Music2 size={19} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SHARE FROM YOUR LIBRARY</p><h2 id="org-song-picker-title">Choose a song to add.</h2><p className="org-song-picker-copy">Add one of your personal songs to {organization.name}. Its lyrics and chords will be shared with organization members.</p><label className="org-song-picker-search"><Search size={15} /><input type="search" value={librarySongQuery} onChange={(event) => setLibrarySongQuery(event.target.value)} placeholder="Search your songs" aria-label="Search songs in your library" /></label>{songPickerError && <OrgError>{songPickerError}</OrgError>}{librarySongsLoading ? <div className="org-song-picker-loading"><LoaderCircle className="spin" size={18} /> Loading your library…</div> : visibleLibrarySongs.length ? <ul className="org-song-picker-list">{visibleLibrarySongs.map((song) => <li key={song.id}><span className="org-song-picker-note"><Music2 size={15} /></span><span className="org-song-picker-details"><b>{song.title}</b><small>{song.artist || 'Artist not listed'}{song.original_key ? ` · ${song.original_key}` : ''}{song.bpm ? ` · ${song.bpm} BPM` : ''}</small></span><button type="button" className="button button-primary" disabled={Boolean(addingSongId)} onClick={() => void addLibrarySong(song)}>{addingSongId === song.id ? <><LoaderCircle className="spin" size={14} /> Adding</> : <><Plus size={14} /> Add</>}</button></li>)}</ul> : <div className="org-song-picker-empty"><Music2 size={18} /><b>{librarySongs.length ? 'No songs match your search.' : 'No personal songs to add yet.'}</b><span>{librarySongs.length ? 'Try another title or artist.' : 'Create a song first, then return here to share it with the organization.'}</span></div>}<footer className="org-song-picker-footer"><span>Choose a personal song you own. Organization members can add their songs here.</span><ButtonLink to={`/songs/create?organizationId=${organization.id}`} variant="secondary"><Plus size={14} /> Create a new song</ButtonLink></footer></section></div>, document.body)}{unshareSong && createPortal(<div className="org-song-unshare-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !unsharingSongId) setUnshareSong(null) }}><section className="org-song-unshare-dialog" role="dialog" aria-modal="true" aria-labelledby="org-song-unshare-title"><button className="org-delete-close" type="button" disabled={Boolean(unsharingSongId)} onClick={() => setUnshareSong(null)} aria-label="Close remove shared song confirmation"><X size={17} /></button><span className="org-song-unshare-icon"><Music2 size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SHARED SONG</p><h2 id="org-song-unshare-title">Remove this song from the organization?</h2><p><strong>{unshareSong.title}</strong> will leave {organization.name}’s shared library. Its owner will still have it in their personal song library.</p><div className="org-song-unshare-actions"><button className="button button-secondary" type="button" disabled={Boolean(unsharingSongId)} onClick={() => setUnshareSong(null)}>Keep song shared</button><button className="button button-primary" type="button" disabled={Boolean(unsharingSongId)} onClick={() => void removeSharedSong(unshareSong)}>{unsharingSongId === unshareSong.id ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}{unsharingSongId === unshareSong.id ? 'Removing…' : 'Remove from organization'}</button></div></section></div>, document.body)}{playlistToUse && createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setPlaylistToUse(null) }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="org-template-use-title"><button type="button" className="org-delete-close" onClick={() => setPlaylistToUse(null)} aria-label="Close room selection"><X size={17} /></button><span className="org-member-confirm-icon"><Music2 size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SHARED PLAYLIST</p><h2 id="org-template-use-title">Choose a room.</h2><p>Open a room playlist editor with <strong>{playlistToUse.name}</strong> selected. You can review the set before loading it.</p><div style={{ display: "grid", gap: 8, marginTop: 18 }}>{organizationRooms.filter((room) => room.membershipStatus === "active").map((room) => <button key={room.id} type="button" className="button button-secondary" style={{ justifyContent: "space-between", minHeight: 46 }} onClick={() => { navigate(`/rooms/${room.id}/playlist?templateId=${encodeURIComponent(playlistToUse.id)}`); setPlaylistToUse(null) }}><span>{room.name}</span><ArrowUpRight size={14} /></button>)}</div></section></div>, document.body)}{playlistToRemove && createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !removingPlaylistId) setPlaylistToRemove(null) }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="org-template-remove-title"><button type="button" className="org-delete-close" disabled={Boolean(removingPlaylistId)} onClick={() => setPlaylistToRemove(null)} aria-label="Close shared template removal"><X size={17} /></button><span className="org-member-confirm-icon"><Music2 size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SHARED PLAYLIST</p><h2 id="org-template-remove-title">Remove this shared template?</h2><p><strong>{playlistToRemove.name}</strong> will no longer be available to organization members. Room playlists already prepared from it keep their own song snapshots.</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={Boolean(removingPlaylistId)} onClick={() => setPlaylistToRemove(null)}>Keep template</button><button type="button" className="button button-danger" disabled={Boolean(removingPlaylistId)} onClick={() => void removeSharedPlaylistTemplate()}>{removingPlaylistId === playlistToRemove.id ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}{removingPlaylistId === playlistToRemove.id ? "Removing template…" : "Remove template"}</button></div></section></div>, document.body)}{deleteStep && createPortal(<div className="org-delete-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) { setDeleteStep(null); setDeletePassword(''); setDeleteError('') } }}><section className="org-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="org-delete-title"><button className="org-delete-close" type="button" disabled={deleting} onClick={() => { setDeleteStep(null); setDeletePassword(''); setDeleteError('') }} aria-label="Close delete organization confirmation"><X size={17} /></button><span className="org-delete-icon"><LockKeyhole size={19} /></span><p className="eyebrow"><span className="eyebrow-dot" /> DANGER ZONE</p>{deleteStep === 'confirm' ? <><h2 id="org-delete-title">Are you sure you want to delete this organization?</h2><p>Delete <strong>{organization.name}</strong>? Members and shared playlist templates will be removed. Its songs and rooms will remain as personal items without an organization. This cannot be undone.</p><div className="org-delete-actions"><button className="button button-secondary" type="button" onClick={() => setDeleteStep(null)}>No, keep it</button><button className="button button-danger" type="button" onClick={() => { setDeleteStep('password'); setDeletePassword(''); setDeleteError('') }}>Yes, continue</button></div></> : <form onSubmit={(event) => { event.preventDefault(); void deleteOrganization() }}><h2 id="org-delete-title">Verify your account password.</h2><p>Enter the password for <strong>{user?.email}</strong> to permanently delete this organization.</p><label className="org-delete-password"><span>Account password</span><input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => { setDeletePassword(event.target.value); setDeleteError('') }} autoFocus required /></label>{deleteError && <p className="org-delete-error" role="alert">{deleteError}</p>}<div className="org-delete-actions"><button className="button button-secondary" type="button" disabled={deleting} onClick={() => { setDeleteStep('confirm'); setDeletePassword(''); setDeleteError('') }}>Back</button><button className="button button-danger" type="submit" disabled={deleting || !deletePassword}>{deleting ? <LoaderCircle className="spin" size={14} /> : null}{deleting ? 'Verifying and deleting…' : 'Confirm delete'}</button></div></form>}</section></div>, document.body)}</div>{organizationRoomToCancel && createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !cancelingOrganizationRoom) setOrganizationRoomToCancel(null) }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="org-room-request-cancel-title"><button type="button" className="org-delete-close" disabled={Boolean(cancelingOrganizationRoom)} onClick={() => setOrganizationRoomToCancel(null)} aria-label="Close room request cancellation"><X size={17} /></button><span className="org-member-confirm-icon"><Radio size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> ROOM ACCESS</p><h2 id="org-room-request-cancel-title">Cancel this room request?</h2><p>Your request to join <strong>{organizationRoomToCancel.name}</strong> will be removed. You can request access again later.</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={Boolean(cancelingOrganizationRoom)} onClick={() => setOrganizationRoomToCancel(null)}>Keep request</button><button type="button" className="button button-danger" disabled={Boolean(cancelingOrganizationRoom)} onClick={() => void confirmCancelOrganizationRoomRequest()}>{cancelingOrganizationRoom ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}{cancelingOrganizationRoom ? "Canceling request…" : "Cancel request"}</button></div></section></div>, document.body)}</main>
}

export function OrganizationMembersPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [organization, setOrganization] = useState<Organization | null>(null)
  const [members, setMembers] = useState<OrganizationMember[]>([])
  const [memberQuery, setMemberQuery] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('member')
  const [canManage, setCanManage] = useState(false)
  const [canAdmin, setCanAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [pending, setPending] = useState(false)
  const [updatingMemberId, setUpdatingMemberId] = useState('')
  const [removingMemberId, setRemovingMemberId] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [memberConfirm, setMemberConfirm] = useState<{ kind: 'leave' } | { kind: 'remove'; member: OrganizationMember } | null>(null)
  const [error, setError] = useState('')
  const loadSequence = useRef(0)
  const load = useCallback(async (showLoading = true) => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to manage organization members.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    try {
      const [{ data: org, error: orgError }, { data, error: membersError }] = await Promise.all([
        supabase.from('organizations').select('id,owner_id,name,description,location').eq('id', id).single(),
        supabase.from('organization_members').select('id,user_id,role,created_at').eq('organization_id', id).order('created_at'),
      ])
      if (requestId !== loadSequence.current) return
      if (orgError || membersError || !org) { setError(orgError?.message ?? membersError?.message ?? 'Organization was not found.'); return }
      const memberships = data ?? []
      let profiles: Array<{ id: string; full_name: string | null; display_name: string | null; avatar_url: string | null }> = []
      const ids = memberships.map((member) => member.user_id)
      if (ids.length) {
        try {
          const { data: profileData } = await supabase.from('profiles').select('id,full_name,display_name,avatar_url').in('id', ids)
          profiles = profileData ?? []
        } catch { /* Memberships remain useful when profile details are unavailable. */ }
      }
      if (requestId !== loadSequence.current) return
      setOrganization(org)
      setMembers(memberships.map((member) => ({ ...member, ...profiles.find((profile) => profile.id === member.user_id) })))
      const ownRole = memberships.find((member) => member.user_id === user?.id)?.role
      setCanManage(org.owner_id === user?.id || ['owner','admin','music_director'].includes(ownRole ?? ''))
      setCanAdmin(org.owner_id === user?.id || ['owner','admin'].includes(ownRole ?? ''))
      setError('')
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load organization members. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [id, user])
  useEffect(() => { void load(true) }, [load])
  useEffect(() => {
    if (!supabase || !id) return
    const client = supabase
    let realtimeReady = false
    let alive = true
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refresh = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => { refreshTimer = undefined; if (alive) void load(false) }, 200)
    }
    const scheduleFallback = () => {
      if (!alive || realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (alive && !realtimeReady && document.visibilityState === 'visible' && navigator.onLine) refresh()
        scheduleFallback()
      }, 30000 + Math.random() * 15000)
    }
    const channel = client.channel(`organization-members:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_members', filter: `organization_id=eq.${id}` }, refresh)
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
  useEffect(() => {
    if (!memberConfirm) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !leaving && !removingMemberId && !updatingMemberId) setMemberConfirm(null)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [memberConfirm, leaving, removingMemberId, updatingMemberId])
  const normalizedQuery = memberQuery.trim().toLowerCase()
  const visibleMembers = members.filter((member) => {
    const matchesText = !normalizedQuery || `${member.display_name || ''} ${member.full_name || ''} ${member.role}`.toLowerCase().includes(normalizedQuery)
    return matchesText && (roleFilter === 'all' || member.role === roleFilter)
  })
  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    if (!supabase) return
    setPending(true)
    try {
      const { error: addError } = await supabase.rpc('add_organization_member_by_email', { p_organization_id: id, p_email: email.trim(), p_role: role })
      if (addError) setError(addError.message)
      else { setEmail(''); await load() }
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : 'Could not add this member. Check your connection and try again.')
    } finally { setPending(false) }
  }
  async function updateRole(memberId: string, nextRole: string) {
    if (!supabase || updatingMemberId) return
    setUpdatingMemberId(memberId); setError('')
    try {
      const { data, error: updateError } = await supabase.from('organization_members').update({ role: nextRole }).eq('id', memberId).select('id').maybeSingle()
      if (updateError) setError(updateError.message)
      else if (!data) setError('This membership changed before the role could be saved. Refresh and try again.')
      else await load(false)
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'Could not update this member role. Try again.')
    } finally { setUpdatingMemberId('') }
  }
  function removeMember(memberId: string) {
    const member = members.find((item) => item.id === memberId)
    if (!supabase || !member || !canAdmin || removingMemberId || member.user_id === organization?.owner_id) return
    setMemberConfirm({ kind: 'remove', member })
  }
  function leaveOrganization() {
    const ownMembership = members.find((member) => member.user_id === user?.id)
    if (!supabase || !ownMembership || organization?.owner_id === user?.id || leaving) return
    setMemberConfirm({ kind: 'leave' })
  }
  async function confirmMemberAction() {
    if (!supabase || !memberConfirm || !user || !organization) return
    const action = memberConfirm
    if (action.kind === 'leave') {
      const ownMembership = members.find((member) => member.user_id === user.id)
      if (!ownMembership) { setMemberConfirm(null); setError('Your organization membership could not be found.'); return }
      setLeaving(true); setError('')
      try {
        const { data, error: leaveError } = await supabase.from('organization_members').delete().eq('id', ownMembership.id).eq('user_id', user.id).select('id').maybeSingle()
        if (leaveError) setError(leaveError.message)
        else if (!data) setError('Your organization membership has already changed. Refresh the page to update access.')
        else { navigate('/organizations', { replace: true }); return }
      } catch (leaveError) {
        setError(leaveError instanceof Error ? leaveError.message : 'Could not leave this organization. Try again.')
      } finally { setLeaving(false) }
    } else {
      setRemovingMemberId(action.member.id); setError('')
      try {
        const { data, error: removeError } = await supabase.from('organization_members').delete().eq('id', action.member.id).select('id').maybeSingle()
        if (removeError) setError(removeError.message)
        else if (!data) setError('This membership has already changed. Refresh the page and try again.')
        else { setMemberConfirm(null); await load(); return }
      } catch (removeError) {
        setError(removeError instanceof Error ? removeError.message : 'Could not remove this member. Try again.')
      } finally { setRemovingMemberId('') }
    }
    setMemberConfirm(null)
  }
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={18} /> Loading members...</div>
  if (!organization) return <main className="song-page"><OrgTopbar /><div className="song-content org-members-content"><Link className="song-back" to="/organizations"><ArrowLeft size={14} /> Organizations</Link><p className="eyebrow"><span className="eyebrow-dot" /> PEOPLE & PERMISSIONS</p><h1>Organization members.</h1><p className="song-subtitle">Organization access does not grant room membership.</p><OrgError>{error || 'Organization was not found.'}</OrgError><button type="button" className="button button-secondary" onClick={() => void load(true)}>Try loading again</button></div></main>
  return <main className="song-page"><OrgTopbar organizationName={organization?.name} /><div className="song-content org-members-content"><Link className="song-back" to={`/organizations/${id}`}><ArrowLeft size={14} /> {organization?.name || 'Organization'}</Link><p className="eyebrow"><span className="eyebrow-dot" /> PEOPLE & PERMISSIONS</p><h1>Organization members.</h1><p className="song-subtitle">Organization access does not grant room membership.</p>{error && <OrgError>{error}</OrgError>}{canManage && <form className="org-add-member" onSubmit={(event) => void addMember(event)}><label className="editor-field"><span>Registered member email</span><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com" /></label><label className="editor-field"><span>Organization role</span><select value={role} onChange={(event) => setRole(event.target.value)}><option value="member">Member</option><option value="music_director">Music Director</option></select></label><button className="button button-primary" disabled={pending}>{pending && <LoaderCircle className="spin" size={14} />} Add member <Plus size={14} /></button></form>}{members.length > 0 && <div className="org-member-tools"><label className="song-search"><Search size={15} /><input value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} placeholder="Search names or roles" aria-label="Search organization members" /></label><label><span>Role</span><select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="all">All roles</option><option value="owner">Owner</option><option value="admin">Administrator</option><option value="music_director">Music Director</option><option value="member">Member</option></select></label><small>{visibleMembers.length} of {members.length}</small></div>}<div className="members-table">{visibleMembers.map((member) => { const owner = member.user_id === organization?.owner_id; const memberName = member.display_name || member.full_name || 'PRAISELY member'; return <div className="member-row" key={member.id}><span className="member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt={`${memberName} profile`} /> : owner ? 'O' : 'M'}</span><div className="member-identity"><b>{memberName}</b><small>{member.full_name || member.user_id}</small></div>{owner ? <span className="member-role">Owner</span> : canAdmin ? <><select className="member-role-select" value={member.role} onChange={(event) => void updateRole(member.id, event.target.value)} aria-label="Organization member role"><option value="member">Member</option><option value="music_director">Music Director</option><option value="admin">Administrator</option></select><button className="button button-ghost member-remove" disabled={removingMemberId === member.id} onClick={() => void removeMember(member.id)}>{removingMemberId === member.id ? <><LoaderCircle className="spin" size={13} /> Removing</> : 'Remove'}</button></> : <span className="member-role">{member.role.replace('_',' ')}</span>}</div> })}</div>{members.length > 0 && visibleMembers.length === 0 && <div className="song-empty compact org-member-empty"><h2>No members match this search.</h2><button className="button button-secondary" onClick={() => { setMemberQuery(''); setRoleFilter('all') }}>Clear filters</button></div>}<p className="org-members-note">New members must already have a confirmed PRAISELY account. They receive organization access only; room access is managed separately.</p>{organization?.owner_id !== user?.id && members.some((member) => member.user_id === user?.id) && <section className="org-danger-zone"><div><span className="panel-step">LEAVE ORGANIZATION</span><h2>Leave this organization</h2><p>Your room memberships will remain unchanged.</p></div><button type="button" className="button button-ghost danger-text" disabled={leaving} onClick={() => void leaveOrganization()}>{leaving ? <LoaderCircle className="spin" size={14} /> : <ArrowLeft size={14} />}{leaving ? " Leaving..." : " Leave organization"}</button></section>}{memberConfirm && createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !leaving && !removingMemberId) setMemberConfirm(null) }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="org-member-confirm-title"><button type="button" className="org-delete-close" disabled={leaving || Boolean(removingMemberId)} onClick={() => setMemberConfirm(null)} aria-label="Close confirmation"><X size={17} /></button><span className="org-member-confirm-icon">{memberConfirm.kind === 'leave' ? <ArrowLeft size={18} /> : <UsersRound size={18} />}</span><p className="eyebrow"><span className="eyebrow-dot" /> ORGANIZATION ACCESS</p><h2 id="org-member-confirm-title">{memberConfirm.kind === 'leave' ? 'Leave this organization?' : 'Remove this member?'}</h2><p>{memberConfirm.kind === 'leave' ? <>You will lose access to <strong>{organization?.name}</strong>, its shared songs, and playlist templates. Your room memberships will stay unchanged.</> : <><strong>{memberConfirm.member.display_name || memberConfirm.member.full_name || 'This member'}</strong> will lose access to {organization?.name}, its shared songs, and playlist templates. Room memberships stay unchanged.</>}</p><div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={leaving || Boolean(removingMemberId)} onClick={() => setMemberConfirm(null)}>Keep access</button><button type="button" className="button button-danger" disabled={leaving || Boolean(removingMemberId)} onClick={() => void confirmMemberAction()}>{leaving || removingMemberId ? <LoaderCircle className="spin" size={14} /> : <X size={14} />}{leaving || removingMemberId ? 'Updating access…' : memberConfirm.kind === 'leave' ? 'Leave organization' : 'Remove member'}</button></div></section></div>, document.body)}</div></main>
}
