import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowUpRight, Building2, Check, ImagePlus, LoaderCircle, LockKeyhole, Music2, Plus, Radio, Search, Settings2, Trash2, UsersRound, X } from 'lucide-react'
import { z } from 'zod'
import { ButtonLink } from '../../components/ui/button'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'

type Organization = { id: string; name: string; description: string | null; location: string | null; logo_url?: string | null; owner_id?: string; created_at?: string }
type OrganizationMember = { id: string; user_id: string; role: string; created_at: string; full_name?: string; display_name?: string; avatar_url?: string | null }
type SharedSong = { id: string; title: string; artist: string | null; original_key: string | null; bpm: number | null }
type LibrarySong = SharedSong & { updated_at: string }
type SharedPlaylistTemplate = { id: string; name: string; updated_at: string; songCount: number }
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
  const load = useCallback(async (showLoading = true) => {
    if (!supabase) { setError('Connect Supabase to load organizations.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    const { data, error: fetchError } = await supabase.from('organizations').select('id,name,description,location,logo_url,created_at').order('created_at', { ascending: false })
    if (fetchError) setError(fetchError.message)
    else setOrganizations(data ?? [])
    setLoading(false)
  }, [])
  useEffect(() => { void load(true) }, [load])
  useEffect(() => {
    if (!supabase || !user?.id) return
    const client = supabase
    let realtimeReady = false
    const refresh = () => { void load(false) }
    const channel = client.channel(`organizations:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_members' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations' }, refresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { realtimeReady = true; refresh() }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') realtimeReady = false
      })
    const timer = window.setInterval(() => { if (!realtimeReady) refresh() }, 5000)
    return () => { window.clearInterval(timer); void client.removeChannel(channel) }
  }, [load, user?.id])
  return <main className="song-page"><OrgTopbar /><div className="song-content"><div className="song-heading-row"><div><p className="eyebrow"><span className="eyebrow-dot" /> CHURCHES & TEAMS</p><h1>Organizations</h1><p className="song-subtitle">Share a song library and coordinate rooms with your organization.</p></div><ButtonLink to="/organizations/create" size="lg"><Plus size={16} /> New organization</ButtonLink></div>{error && <OrgError>{error}</OrgError>}{loading ? <div className="song-loading"><LoaderCircle className="spin" size={18} /> Loading organizations...</div> : organizations.length ? <div className="room-grid">{organizations.map((organization) => <Link className="room-card org-card" key={organization.id} to={`/organizations/${organization.id}`}><div className="room-card-top"><span className="room-card-index">ORGANIZATION</span>{organization.logo_url ? <img className="org-card-logo" src={organization.logo_url} alt="" /> : <Building2 size={15} />}</div><h2>{organization.name}</h2><p>{organization.description || organization.location || 'Shared worship workspace'}</p><div className="room-card-bottom"><span>Open organization</span><ArrowUpRight size={15} /></div></Link>)}</div> : <div className="song-empty"><span className="empty-icon"><Building2 size={21} /></span><h2>Start an organization.</h2><p>Bring your church's songs and worship rooms into one shared space.</p><ButtonLink to="/organizations/create"><Plus size={15} /> Create an organization</ButtonLink></div>}</div></main>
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
    const { error: uploadError } = await supabase.storage.from('organization-logos').upload(objectPath, file, { upsert: true, contentType, cacheControl: '0' })
    if (uploadError) {
      setError(uploadError.message.includes('Bucket not found') ? 'Organization logo storage is not set up yet. Run the organization logo SQL from the Supabase folder first.' : uploadError.message)
      setUploadingLogo(false)
      return
    }
    const url = `${supabase.storage.from('organization-logos').getPublicUrl(objectPath).data.publicUrl}?v=${Date.now()}`
    setLogoUrl(url)
    setUploadingLogo(false)
    setMessage('Logo uploaded. Save organization to apply it.')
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
  const [playlists, setPlaylists] = useState<SharedPlaylistTemplate[]>([])
  const [organizationRooms, setOrganizationRooms] = useState<OrganizationRoom[]>([])
  const [roomCount, setRoomCount] = useState(0)
  const [canManage, setCanManage] = useState(false)
  const [songPickerOpen, setSongPickerOpen] = useState(false)
  const [librarySongs, setLibrarySongs] = useState<LibrarySong[]>([])
  const [librarySongsLoading, setLibrarySongsLoading] = useState(false)
  const [librarySongQuery, setLibrarySongQuery] = useState('')
  const [addingSongId, setAddingSongId] = useState('')
  const [songPickerError, setSongPickerError] = useState('')
  const [songAddedMessage, setSongAddedMessage] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [deleteStep, setDeleteStep] = useState<'confirm' | 'password' | null>(null)
  const [deletePassword, setDeletePassword] = useState('')
  const [deleteError, setDeleteError] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const load = useCallback(async (showLoading = true) => {
    if (!supabase) { setError('Connect Supabase to open this organization.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    const [{ data: org, error: orgError }, { data: memberRows, error: membersError }, { data: songRows, error: songsError }, { data: roomRows, error: roomsError }, { data: playlistRows, error: playlistsError }] = await Promise.all([
      supabase.from('organizations').select('id,owner_id,name,description,location,logo_url,created_at').eq('id', id).single(),
      supabase.from('organization_members').select('id,user_id,role,created_at').eq('organization_id', id).order('created_at'),
      supabase.from('songs').select('id,title,artist,original_key,bpm').eq('organization_id', id).is('deleted_at', null).order('title'),
      supabase.from('rooms').select('id,name,service_date,service_time,service_location,owner_id,require_approval').eq('organization_id', id).is('archived_at', null).order('created_at', { ascending: false }),
      supabase.from('playlist_templates').select('id,name,updated_at').eq('organization_id', id).order('updated_at', { ascending: false }),
    ])
    if (orgError || membersError || songsError || roomsError || playlistsError || !org) setError(orgError?.message ?? membersError?.message ?? songsError?.message ?? roomsError?.message ?? playlistsError?.message ?? 'Organization was not found.')
    else {
      const memberIds = (memberRows ?? []).map((member) => member.user_id)
      const { data: profiles } = memberIds.length ? await supabase.from('profiles').select('id,full_name,display_name,avatar_url').in('id', memberIds) : { data: [] }
      const templateIds = (playlistRows ?? []).map((template) => template.id)
      const { data: playlistItems } = templateIds.length ? await supabase.from('playlist_template_songs').select('playlist_id').in('playlist_id', templateIds) : { data: [] }
      const organizationRoomIds = (roomRows ?? []).map((room) => room.id)
      const { data: ownRoomMemberships, error: ownMembershipError } = user?.id && organizationRoomIds.length
        ? await supabase.from('room_memberships').select('room_id,status').in('room_id', organizationRoomIds).eq('user_id', user.id)
        : { data: [], error: null }
      if (ownMembershipError) setError(ownMembershipError.message)
      const roomStatus = new Map((ownRoomMemberships ?? []).map((membership) => [membership.room_id, membership.status as OrganizationRoom['membershipStatus']]))
      const songCounts = new Map<string, number>()
      for (const item of playlistItems ?? []) songCounts.set(item.playlist_id, (songCounts.get(item.playlist_id) ?? 0) + 1)
      setOrganization(org); setSongs(songRows ?? []); setRoomCount(roomRows?.length ?? 0)
      setOrganizationRooms((roomRows ?? []).map((room) => ({ ...room, membershipStatus: room.owner_id === user?.id ? 'active' : roomStatus.get(room.id) ?? null })))
      setPlaylists((playlistRows ?? []).map((template) => ({ ...template, songCount: songCounts.get(template.id) ?? 0 })))
      setMembers((memberRows ?? []).map((member) => ({ ...member, ...profiles?.find((profile) => profile.id === member.user_id) })))
      const ownRole = memberRows?.find((member) => member.user_id === user?.id)?.role
      setCanManage(org.owner_id === user?.id || ['owner','admin','music_director'].includes(ownRole ?? ''))
    }
    setLoading(false)
  }, [id, user])
  useEffect(() => { void load(true) }, [load])
  useEffect(() => {
    if (!supabase || !id) return
    const client = supabase
    let realtimeReady = false
    const refresh = () => { void load(false) }
    const channel = client.channel(`organization-detail-members:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_members' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations', filter: `id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'songs', filter: `organization_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms', filter: `organization_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'playlist_templates', filter: `organization_id=eq.${id}` }, refresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { realtimeReady = true; refresh() }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') realtimeReady = false
      })
    const timer = window.setInterval(() => { if (!realtimeReady) refresh() }, 5000)
    return () => { window.clearInterval(timer); void client.removeChannel(channel) }
  }, [id, load])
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
    const { data: source, error: sourceError } = await supabase.from('songs').select('id,title,artist,composer,original_key,bpm,time_signature,genre,description,copyright_info').eq('id', song.id).eq('owner_id', user.id).is('organization_id', null).is('deleted_at', null).single()
    if (sourceError || !source) { setSongPickerError(sourceError?.message ?? 'That song is no longer available in your library.'); setAddingSongId(''); return }
    const { data: sections, error: sectionsError } = await supabase.from('song_sections').select('name,position,chordpro').eq('song_id', song.id).order('position')
    if (sectionsError) { setSongPickerError(sectionsError.message); setAddingSongId(''); return }
    const { error: saveError } = await supabase.rpc('save_song_with_sections', {
      p_song_id: source.id,
      p_title: source.title,
      p_artist: source.artist,
      p_composer: source.composer,
      p_original_key: source.original_key,
      p_bpm: source.bpm,
      p_time_signature: source.time_signature,
      p_genre: source.genre,
      p_description: source.description,
      p_copyright_info: source.copyright_info,
      p_sections: (sections ?? []).map((section) => ({ name: section.name, chordpro: section.chordpro })),
      p_organization_id: organization.id,
    })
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
  if (!organization) return <main className="song-page"><OrgTopbar /><div className="song-content"><OrgError>{error || 'Organization was not found.'}</OrgError><ButtonLink to="/organizations" variant="secondary">Back to organizations</ButtonLink></div></main>
  return <main className="song-page"><OrgTopbar organizationName={organization.name} /><div className="song-content org-detail-content"><Link className="song-back" to="/organizations"><ArrowLeft size={14} /> Organizations</Link><p className="eyebrow"><span className="eyebrow-dot" /> SHARED WORSHIP SPACE</p><div className="org-detail-brand">{organization.logo_url && <img src={organization.logo_url} alt="" />}<h1 className="room-detail-title">{organization.name}</h1></div><p className="song-subtitle">{organization.description || organization.location || 'Your shared worship community.'}</p>{error && <OrgError>{error}</OrgError>}{songAddedMessage && <p className="org-song-added" role="status"><Check size={14} /> {songAddedMessage}</p>}<div className="room-stats"><div><span>MEMBERS</span><b>{members.length}</b></div><div><span>SHARED SONGS</span><b>{songs.length}</b></div><div><span>ROOMS</span><b>{roomCount}</b></div></div><div className="org-actions">{canManage && <button className="button button-primary" type="button" onClick={() => void openSongPicker()}><Plus size={14} /> Add shared song</button>}<ButtonLink to={`/organizations/${organization.id}/members`} variant="secondary"><UsersRound size={14} /> Manage members</ButtonLink>{canManage && <ButtonLink to={`/rooms/create?organizationId=${organization.id}`} variant="secondary"><Plus size={14} /> Create organization room</ButtonLink>}</div><OrganizationSettings organization={organization} canManage={canManage} onSaved={setOrganization} /><div className="org-detail-grid"><section className="room-overview-panel"><header><div><span className="panel-step">01</span><h2>Shared song library</h2></div></header>{songs.length ? <ul className="org-song-list">{songs.map((song) => <li key={song.id}><Link to={`/songs/${song.id}`}><span className="org-song-icon"><Music2 size={14} /></span><span><b>{song.title}</b><small>{song.artist || 'Artist not listed'}</small></span><ArrowUpRight size={14} /></Link></li>)}</ul> : <div className="room-panel-empty"><Music2 size={17} /><span>No songs are shared yet.</span>{canManage && <button className="button button-secondary" type="button" onClick={() => void openSongPicker()}>Add shared song</button>}</div>}</section><section className="room-overview-panel"><header><div><span className="panel-step">02</span><h2>Organization members</h2></div><ButtonLink to={`/organizations/${organization.id}/members`} variant="ghost">Manage <ArrowUpRight size={13} /></ButtonLink></header><ul className="room-member-preview">{members.slice(0, 5).map((member) => <li key={member.id}><span className="member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt={`${member.display_name || member.full_name || 'Member'} profile`} /> : member.role === 'owner' ? 'O' : 'M'}</span><div><b>{member.display_name || member.full_name || 'PRAISELY member'}</b><small>{member.role.replace('_',' ')}</small></div>{member.user_id === organization.owner_id && <Check size={14} />}</li>)}</ul></section><section className="room-overview-panel org-room-list-panel"><header><div><span className="panel-step">03</span><h2>Organization rooms</h2></div></header>{organizationRooms.length ? <ul>{organizationRooms.map((room) => { const roomAccess = room.membershipStatus; const serviceDetails = [room.service_date ? `Service ${new Date(`${room.service_date}T12:00:00`).toLocaleDateString()}` : '', room.service_time ? new Date(`1970-01-01T${room.service_time.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', room.service_location || ''].filter(Boolean).join(' · '); return <li key={room.id}><span className="org-room-icon"><Radio size={15} /></span>{roomAccess === 'active' ? <Link to={`/rooms/${room.id}`}><b>{room.name}</b><small>{serviceDetails || 'Room access active'}</small></Link> : <div><b>{room.name}</b><small>{serviceDetails || 'Organization room'}</small></div>}{roomAccess === 'active' ? <Link className="org-room-access" to={`/rooms/${room.id}`}>Open room <ArrowUpRight size={13} /></Link> : roomAccess === 'pending' ? <Link className="org-room-access" to="/rooms">Request pending</Link> : roomAccess === 'revoked' ? <Link className="org-room-access" to="/rooms">Request declined</Link> : <span className="org-room-access">Invite required</span>}</li>})}</ul> : <div className="room-panel-empty"><Radio size={17} /><span>No rooms have been added to this organization.</span>{canManage && <ButtonLink to={`/rooms/create?organizationId=${organization.id}`} variant="secondary">Create organization room</ButtonLink>}</div>}<p className="org-room-access-note">Organization membership and room access are separate. Ask a room manager for an invitation to join a room.</p></section><section className="room-overview-panel org-playlist-panel"><header><div><span className="panel-step">04</span><h2>Shared playlist templates</h2></div></header>{playlists.length ? <ul className="org-song-list">{playlists.map((playlist) => <li key={playlist.id}><span className="org-song-icon"><Music2 size={14} /></span><span><b>{playlist.name}</b><small>{playlist.songCount} songs · Updated {new Date(playlist.updated_at).toLocaleDateString()}</small></span></li>)}</ul> : <div className="room-panel-empty"><Music2 size={17} /><span>No organization playlist templates yet.</span>{canManage && <small>Save a room set as a shared template from its playlist editor.</small>}</div>}<p className="org-playlist-note">Templates keep their own song snapshots and can be loaded when preparing a room set.</p></section></div>{organization.owner_id === user?.id && <section className="org-danger-zone"><div><span className="panel-step">DANGER ZONE</span><h2>Delete this organization</h2><p>Members and shared templates are removed. Songs and rooms remain as personal items.</p></div><button type="button" className="button button-ghost danger-text" disabled={deleting} onClick={() => { setDeleteStep('confirm'); setDeleteError('') }}>{deleting ? <LoaderCircle className="spin" size={14} /> : <Trash2 size={14} />}{deleting ? " Deleting..." : " Delete organization"}</button></section>}{songPickerOpen && createPortal(<div className="org-song-picker-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !addingSongId) setSongPickerOpen(false) }}><section className="org-song-picker" role="dialog" aria-modal="true" aria-labelledby="org-song-picker-title"><button className="org-delete-close" type="button" disabled={Boolean(addingSongId)} onClick={() => setSongPickerOpen(false)} aria-label="Close song picker"><X size={17} /></button><span className="org-song-picker-icon"><Music2 size={19} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SHARE FROM YOUR LIBRARY</p><h2 id="org-song-picker-title">Choose a song to add.</h2><p className="org-song-picker-copy">Add one of your personal songs to {organization.name}. Its lyrics and chords will be shared with organization members.</p><label className="org-song-picker-search"><Search size={15} /><input type="search" value={librarySongQuery} onChange={(event) => setLibrarySongQuery(event.target.value)} placeholder="Search your songs" aria-label="Search songs in your library" /></label>{songPickerError && <OrgError>{songPickerError}</OrgError>}{librarySongsLoading ? <div className="org-song-picker-loading"><LoaderCircle className="spin" size={18} /> Loading your library…</div> : visibleLibrarySongs.length ? <ul className="org-song-picker-list">{visibleLibrarySongs.map((song) => <li key={song.id}><span className="org-song-picker-note"><Music2 size={15} /></span><span className="org-song-picker-details"><b>{song.title}</b><small>{song.artist || 'Artist not listed'}{song.original_key ? ` · ${song.original_key}` : ''}{song.bpm ? ` · ${song.bpm} BPM` : ''}</small></span><button type="button" className="button button-primary" disabled={Boolean(addingSongId)} onClick={() => void addLibrarySong(song)}>{addingSongId === song.id ? <><LoaderCircle className="spin" size={14} /> Adding</> : <><Plus size={14} /> Add</>}</button></li>)}</ul> : <div className="org-song-picker-empty"><Music2 size={18} /><b>{librarySongs.length ? 'No songs match your search.' : 'No personal songs to add yet.'}</b><span>{librarySongs.length ? 'Try another title or artist.' : 'Create a song first, then return here to share it with the organization.'}</span></div>}<footer className="org-song-picker-footer"><span>Only songs you own and that are not already shared are listed.</span><ButtonLink to={`/songs/create?organizationId=${organization.id}`} variant="secondary"><Plus size={14} /> Create a new song</ButtonLink></footer></section></div>, document.body)}{deleteStep && createPortal(<div className="org-delete-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) { setDeleteStep(null); setDeletePassword(''); setDeleteError('') } }}><section className="org-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="org-delete-title"><button className="org-delete-close" type="button" disabled={deleting} onClick={() => { setDeleteStep(null); setDeletePassword(''); setDeleteError('') }} aria-label="Close delete organization confirmation"><X size={17} /></button><span className="org-delete-icon"><LockKeyhole size={19} /></span><p className="eyebrow"><span className="eyebrow-dot" /> DANGER ZONE</p>{deleteStep === 'confirm' ? <><h2 id="org-delete-title">Are you sure you want to delete this organization?</h2><p>Delete <strong>{organization.name}</strong>? Members and shared playlist templates will be removed. Its songs and rooms will remain as personal items without an organization. This cannot be undone.</p><div className="org-delete-actions"><button className="button button-secondary" type="button" onClick={() => setDeleteStep(null)}>No, keep it</button><button className="button button-danger" type="button" onClick={() => { setDeleteStep('password'); setDeletePassword(''); setDeleteError('') }}>Yes, continue</button></div></> : <form onSubmit={(event) => { event.preventDefault(); void deleteOrganization() }}><h2 id="org-delete-title">Verify your account password.</h2><p>Enter the password for <strong>{user?.email}</strong> to permanently delete this organization.</p><label className="org-delete-password"><span>Account password</span><input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => { setDeletePassword(event.target.value); setDeleteError('') }} autoFocus required /></label>{deleteError && <p className="org-delete-error" role="alert">{deleteError}</p>}<div className="org-delete-actions"><button className="button button-secondary" type="button" disabled={deleting} onClick={() => { setDeleteStep('confirm'); setDeletePassword(''); setDeleteError('') }}>Back</button><button className="button button-danger" type="submit" disabled={deleting || !deletePassword}>{deleting ? <LoaderCircle className="spin" size={14} /> : null}{deleting ? 'Verifying and deleting…' : 'Confirm delete'}</button></div></form>}</section></div>, document.body)}</div></main>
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
  const [removingMemberId, setRemovingMemberId] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [error, setError] = useState('')
  const load = useCallback(async (showLoading = true) => {
    if (!supabase) { setError('Connect Supabase to manage organization members.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    const [{ data: org, error: orgError }, { data, error: membersError }] = await Promise.all([
      supabase.from('organizations').select('id,owner_id,name,description,location').eq('id', id).single(),
      supabase.from('organization_members').select('id,user_id,role,created_at').eq('organization_id', id).order('created_at'),
    ])
    if (orgError || membersError || !org) setError(orgError?.message ?? membersError?.message ?? 'Organization was not found.')
    else {
      const ids = (data ?? []).map((member) => member.user_id)
      const { data: profiles } = ids.length ? await supabase.from('profiles').select('id,full_name,display_name,avatar_url').in('id', ids) : { data: [] }
      setOrganization(org); setMembers((data ?? []).map((member) => ({ ...member, ...profiles?.find((profile) => profile.id === member.user_id) })))
      const ownRole = data?.find((member) => member.user_id === user?.id)?.role
      setCanManage(org.owner_id === user?.id || ['owner','admin','music_director'].includes(ownRole ?? ''))
      setCanAdmin(org.owner_id === user?.id || ['owner','admin'].includes(ownRole ?? ''))
    }
    setLoading(false)
  }, [id, user])
  useEffect(() => { void load(true) }, [load])
  useEffect(() => {
    if (!supabase || !id) return
    const client = supabase
    let realtimeReady = false
    const refresh = () => { void load(false) }
    const channel = client.channel(`organization-members:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organization_members' }, refresh)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') { realtimeReady = true; refresh() }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') realtimeReady = false
      })
    const timer = window.setInterval(() => { if (!realtimeReady) refresh() }, 5000)
    return () => { window.clearInterval(timer); void client.removeChannel(channel) }
  }, [id, load])
  const normalizedQuery = memberQuery.trim().toLowerCase()
  const visibleMembers = members.filter((member) => {
    const matchesText = !normalizedQuery || `${member.display_name || ''} ${member.full_name || ''} ${member.role}`.toLowerCase().includes(normalizedQuery)
    return matchesText && (roleFilter === 'all' || member.role === roleFilter)
  })
  async function addMember(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    if (!supabase) return
    setPending(true)
    const { error: addError } = await supabase.rpc('add_organization_member_by_email', { p_organization_id: id, p_email: email.trim(), p_role: role })
    setPending(false)
    if (addError) setError(addError.message)
    else { setEmail(''); await load() }
  }
  async function updateRole(memberId: string, nextRole: string) {
    if (!supabase) return
    const { error: updateError } = await supabase.from('organization_members').update({ role: nextRole }).eq('id', memberId)
    if (updateError) setError(updateError.message)
    else void load()
  }
  async function removeMember(memberId: string) {
    const member = members.find((item) => item.id === memberId)
    if (!supabase || !member || !canAdmin || removingMemberId || member.user_id === organization?.owner_id) return
    const memberName = member.display_name || member.full_name || 'this member'
    if (!window.confirm(`Remove ${memberName} from ${organization?.name || 'this organization'}? They will lose access to its shared songs and playlist templates.`)) return
    setRemovingMemberId(memberId); setError('')
    const { error: removeError } = await supabase.from('organization_members').delete().eq('id', memberId)
    setRemovingMemberId('')
    if (removeError) setError(removeError.message)
    else void load()
  }
  async function leaveOrganization() {
    const ownMembership = members.find((member) => member.user_id === user?.id)
    if (!supabase || !ownMembership || organization?.owner_id === user?.id || leaving) return
    if (!window.confirm(`Leave "${organization?.name || 'this organization'}"? You will lose access to shared songs and templates. Your room memberships will remain unchanged.`)) return
    setLeaving(true)
    const { error: leaveError } = await supabase.from('organization_members').delete().eq('id', ownMembership.id).eq('user_id', user?.id ?? '')
    setLeaving(false)
    if (leaveError) setError(leaveError.message)
    else navigate('/organizations', { replace: true })
  }
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={18} /> Loading members...</div>
  return <main className="song-page"><OrgTopbar organizationName={organization?.name} /><div className="song-content org-members-content"><Link className="song-back" to={`/organizations/${id}`}><ArrowLeft size={14} /> {organization?.name || 'Organization'}</Link><p className="eyebrow"><span className="eyebrow-dot" /> PEOPLE & PERMISSIONS</p><h1>Organization members.</h1><p className="song-subtitle">Organization access does not grant room membership.</p>{error && <OrgError>{error}</OrgError>}{canManage && <form className="org-add-member" onSubmit={(event) => void addMember(event)}><label className="editor-field"><span>Registered member email</span><input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="teammate@example.com" /></label><label className="editor-field"><span>Organization role</span><select value={role} onChange={(event) => setRole(event.target.value)}><option value="member">Member</option><option value="music_director">Music Director</option></select></label><button className="button button-primary" disabled={pending}>{pending && <LoaderCircle className="spin" size={14} />} Add member <Plus size={14} /></button></form>}{members.length > 0 && <div className="org-member-tools"><label className="song-search"><Search size={15} /><input value={memberQuery} onChange={(event) => setMemberQuery(event.target.value)} placeholder="Search names or roles" aria-label="Search organization members" /></label><label><span>Role</span><select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="all">All roles</option><option value="owner">Owner</option><option value="admin">Administrator</option><option value="music_director">Music Director</option><option value="member">Member</option></select></label><small>{visibleMembers.length} of {members.length}</small></div>}<div className="members-table">{visibleMembers.map((member) => { const owner = member.user_id === organization?.owner_id; const memberName = member.display_name || member.full_name || 'PRAISELY member'; return <div className="member-row" key={member.id}><span className="member-avatar">{member.avatar_url ? <img src={member.avatar_url} alt={`${memberName} profile`} /> : owner ? 'O' : 'M'}</span><div className="member-identity"><b>{memberName}</b><small>{member.full_name || member.user_id}</small></div>{owner ? <span className="member-role">Owner</span> : canAdmin ? <><select className="member-role-select" value={member.role} onChange={(event) => void updateRole(member.id, event.target.value)} aria-label="Organization member role"><option value="member">Member</option><option value="music_director">Music Director</option><option value="admin">Administrator</option></select><button className="button button-ghost member-remove" disabled={removingMemberId === member.id} onClick={() => void removeMember(member.id)}>{removingMemberId === member.id ? <><LoaderCircle className="spin" size={13} /> Removing</> : 'Remove'}</button></> : <span className="member-role">{member.role.replace('_',' ')}</span>}</div> })}</div>{members.length > 0 && visibleMembers.length === 0 && <div className="song-empty compact org-member-empty"><h2>No members match this search.</h2><button className="button button-secondary" onClick={() => { setMemberQuery(''); setRoleFilter('all') }}>Clear filters</button></div>}<p className="org-members-note">New members must already have a confirmed PRAISELY account. They receive organization access only; room access is managed separately.</p>{organization?.owner_id !== user?.id && members.some((member) => member.user_id === user?.id) && <section className="org-danger-zone"><div><span className="panel-step">LEAVE ORGANIZATION</span><h2>Leave this organization</h2><p>Your room memberships will remain unchanged.</p></div><button type="button" className="button button-ghost danger-text" disabled={leaving} onClick={() => void leaveOrganization()}>{leaving ? <LoaderCircle className="spin" size={14} /> : <ArrowLeft size={14} />}{leaving ? " Leaving..." : " Leave organization"}</button></section>}</div></main>
}
