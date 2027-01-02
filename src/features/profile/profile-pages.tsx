import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowUpRight, Building2, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Download, ImagePlus, LockKeyhole, LogOut, Music2, QrCode, Radio, Save, Settings, ShieldAlert, SlidersHorizontal, Star, UserRound, X } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { ButtonLink } from '../../components/ui/button'
import { supabase } from '../../lib/supabase/client'
import { downloadServiceCalendar } from '../../lib/calendar'
import { useAuth } from '../auth/auth-provider'
import { z } from 'zod'

const instrumentRoles = ['Lead Guitarist','Rhythm Guitarist','Bass Guitarist','Drummer','Keyboardist','Pianist','Lead Vocalist','Backing Vocalist','Worship Leader','Music Director','Sound Engineer','Other']
type Profile = { full_name: string; display_name: string; instrument_role: string | null; phone: string | null; avatar_url: string | null }
const profileSchema = z.object({ full_name: z.string().trim().min(2, 'Enter your full name.'), display_name: z.string().trim().min(2, 'Enter a display name.'), instrument_role: z.string(), phone: z.string().trim(), avatar_url: z.string().trim().url('Enter a valid image URL.').or(z.literal('')) })
const avatarCacheKey = (userId: string) => `praisely-profile-avatar:${userId}`
function readCachedAvatar(userId?: string) {
  if (!userId || typeof window === 'undefined') return ''
  try { return window.localStorage.getItem(avatarCacheKey(userId)) ?? '' } catch { return '' }
}
function cacheAvatar(userId: string, url: string) {
  try {
    if (url) window.localStorage.setItem(avatarCacheKey(userId), url)
    else window.localStorage.removeItem(avatarCacheKey(userId))
  } catch { /* Storage may be disabled; the profile query remains the source of truth. */ }
}

function ProfileTopbar({ current }: { current: string }) {
  return <header className="song-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><nav><Link to="/dashboard">Workspace</Link><span>{current}</span></nav></header>
}

export function ProfilePage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState<Profile>({ full_name: '', display_name: '', instrument_role: '', phone: '', avatar_url: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [deactivating, setDeactivating] = useState(false)
  const [deactivateStep, setDeactivateStep] = useState<'confirm' | 'password' | null>(null)
  const [deactivatePassword, setDeactivatePassword] = useState('')
  const [deactivateError, setDeactivateError] = useState('')
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase || !user) { setError('Connect Supabase and sign in to edit your profile.'); setLoading(false); return }
      try {
        const { data, error: loadError } = await supabase.from('profiles').select('full_name,display_name,instrument_role,phone,avatar_url').eq('id', user.id).single()
        if (!alive) return
        if (loadError) setError(loadError.message)
        else setProfile({ full_name: data.full_name, display_name: data.display_name, instrument_role: data.instrument_role ?? '', phone: data.phone ?? '', avatar_url: data.avatar_url ?? '' })
      } catch (loadError) {
        if (alive) setError(loadError instanceof Error ? loadError.message : 'Could not load your profile. Check your connection and try again.')
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => { alive = false }
  }, [user])

  useEffect(() => {
    if (!deactivateStep) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deactivating) {
        setDeactivateStep(null)
        setDeactivatePassword('')
        setDeactivateError('')
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [deactivateStep, deactivating])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setError('')
    const parsed = profileSchema.safeParse(profile)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your profile details.'); return }
    if (!supabase || !user) { setError('Connect Supabase and sign in before saving.'); return }
    setSaving(true)
    const values = { ...parsed.data, instrument_role: parsed.data.instrument_role || null, phone: parsed.data.phone || null, avatar_url: parsed.data.avatar_url || null }
    try {
      const { error: saveError } = await supabase.from('profiles').update(values).eq('id', user.id)
      if (saveError) setError(saveError.message)
      else {
        const { error: authError } = await supabase.auth.updateUser({ data: { full_name: parsed.data.full_name, display_name: parsed.data.display_name, instrument_role: parsed.data.instrument_role } })
        if (authError) setError(`Profile saved. Login metadata could not be refreshed: ${authError.message}`)
        else setMessage('Your profile is saved.')
      }
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save your profile. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  async function uploadAvatar(file?: File) {
    if (!file) return
    setError(''); setMessage('')
    if (!supabase || !user) { setError('Sign in before uploading a profile image.'); return }
    const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
    const isImage = file.type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'gif', 'webp', 'avif', 'heic', 'heif', 'bmp', 'tif', 'tiff', 'svg'].includes(extension)
    if (!isImage) { setError('Choose an image file, including a photo from your iPhone.'); return }
    const safeExtension = /^[a-z0-9]{1,10}$/.test(extension) ? extension : 'img'
    const fallbackTypes: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', tif: 'image/tiff', tiff: 'image/tiff', heic: 'image/heic', heif: 'image/heif', avif: 'image/avif' }
    const contentType = file.type.startsWith('image/') ? file.type : fallbackTypes[safeExtension] || `image/${safeExtension}`
    const objectPath = `${user.id}/avatar.${safeExtension}`
    setUploadingAvatar(true)
    let imageUploaded = false
    try {
      const { error: uploadError } = await supabase.storage.from('profile-images').upload(objectPath, file, { upsert: true, contentType, cacheControl: '0' })
      if (uploadError) {
        setError(uploadError.message.includes('Bucket not found') ? 'Profile image storage is not set up yet. Run the profile image storage SQL from the Supabase folder first.' : uploadError.message)
        return
      }
      imageUploaded = true
      const publicUrl = `${supabase.storage.from('profile-images').getPublicUrl(objectPath).data.publicUrl}?v=${Date.now()}`
      const { error: profileError } = await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', user.id)
      if (profileError) setError(`Image uploaded, but your profile could not be updated: ${profileError.message}`)
      else {
        setProfile((current) => ({ ...current, avatar_url: publicUrl }))
        cacheAvatar(user.id, publicUrl)
        void supabase.auth.updateUser({ data: { avatar_url: publicUrl } }).catch(() => {})
        setMessage('Profile image updated.')
      }
    } catch (uploadError) {
      const detail = uploadError instanceof Error ? uploadError.message : 'Check your connection and try again.'
      setError(imageUploaded ? `Image uploaded, but your profile could not be updated: ${detail}` : `Could not upload your profile image. ${detail}`)
    } finally {
      setUploadingAvatar(false)
    }
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage('')
    if (password.length < 8) { setError('Use a password with at least 8 characters.'); return }
    if (!supabase) { setError('Connect Supabase before changing your password.'); return }
    setSaving(true)
    try {
      const { error: passwordError } = await supabase.auth.updateUser({ password })
      if (passwordError) setError(passwordError.message)
      else { setPassword(''); setMessage('Your password has been updated.') }
    } catch (passwordError) {
      setError(passwordError instanceof Error ? passwordError.message : 'Could not update your password. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }

  async function deactivateAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !user || !user.email || deactivating) return
    setDeactivating(true); setDeactivateError('')
    try {
      const { data: verified, error: passwordError } = await supabase.auth.signInWithPassword({ email: user.email, password: deactivatePassword })
      if (passwordError || verified.user?.id !== user.id) {
        setDeactivateError(passwordError?.message.includes('Invalid login credentials') ? 'That password is incorrect. If you use Google to sign in, set a password in Change password first.' : passwordError?.message || 'We could not verify this account. Sign in again and retry.')
        return
      }
      const { error: functionError } = await supabase.functions.invoke('deactivate-account', { body: {} })
      if (functionError) {
        setDeactivateError(functionError.message || 'Your account could not be deactivated. Please try again.')
        return
      }
      setDeactivateStep(null)
      setDeactivatePassword('')
      try { await signOut() } finally { navigate('/login', { replace: true }) }
    } catch (deactivationError) {
      setDeactivateError(deactivationError instanceof Error ? deactivationError.message : 'Your account could not be deactivated. Please try again.')
    } finally {
      setDeactivating(false)
    }
  }

  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={18} /> Loading your profile…</div>
  return <><main className="song-page"><ProfileTopbar current="Profile" /><div className="song-content profile-content"><Link className="song-back" to="/dashboard"><ArrowLeft size={14} /> Workspace</Link><p className="eyebrow"><span className="eyebrow-dot" /> ACCOUNT DETAILS</p><h1>Your profile.</h1><p className="song-subtitle">Manage how your worship team sees you and keep your account details current.</p>{error && <div className="song-error" role="alert">{error}</div>}{message && <div className="profile-success" role="status">{message}</div>}
    <form className="profile-card profile-form" onSubmit={(event) => void saveProfile(event)}><header><span className="profile-avatar">{profile.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : <UserRound size={22} />}</span><div><h2>Personal information</h2><p>{user?.email}</p></div></header><div className="profile-image-field"><input ref={avatarInputRef} className="profile-image-input" type="file" accept="image/*,.heic,.heif,.avif" onChange={(event) => { void uploadAvatar(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} aria-label="Choose a profile image" /><div className="profile-image-copy"><b>{profile.avatar_url ? 'Your profile photo' : 'Add a profile photo'}</b><small>Shown on your profile and to your worship team. JPG, PNG, HEIC, and other image formats are supported.</small></div><button type="button" className="button button-secondary profile-image-button" disabled={uploadingAvatar} onClick={() => avatarInputRef.current?.click()}>{uploadingAvatar ? <LoaderCircle className="spin" size={16} /> : <ImagePlus size={16} />} {uploadingAvatar ? 'Uploading photo…' : profile.avatar_url ? 'Change photo' : 'Choose a photo'} <ArrowUpRight size={14} /></button></div><label className="editor-field"><span>Full name <b>*</b></span><input required value={profile.full_name} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })} autoComplete="name" /></label><label className="editor-field"><span>Display name <b>*</b></span><input required value={profile.display_name} onChange={(event) => setProfile({ ...profile, display_name: event.target.value })} autoComplete="nickname" /></label><label className="editor-field"><span>Instrument or ministry role</span><select value={profile.instrument_role ?? ''} onChange={(event) => setProfile({ ...profile, instrument_role: event.target.value })}><option value="">Choose a role</option>{instrumentRoles.map((role) => <option key={role}>{role}</option>)}</select></label><label className="editor-field"><span>Phone number</span><input type="tel" value={profile.phone ?? ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} autoComplete="tel" /></label><footer><button className="button button-primary" disabled={saving || uploadingAvatar}><Save size={14} /> Save profile</button></footer></form>
    <section className="profile-card profile-display-settings"><header><span className="profile-settings-icon"><SlidersHorizontal size={18} /></span><div><h2>Display settings</h2><p>Set your lyrics size, chord visibility, transpose, and scrolling preferences.</p></div></header><Link className="button button-secondary" to="/settings">Manage display settings <ArrowUpRight size={14} /></Link></section>
    <form className="profile-card profile-password" onSubmit={(event) => void updatePassword(event)}><header><span className="profile-settings-icon"><Settings size={18} /></span><div><h2>Change password</h2><p>Use a password with at least 8 characters.</p></div></header><label className="editor-field"><span>New password</span><input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><footer><button className="button button-secondary" disabled={saving}>Update password <ArrowUpRight size={14} /></button></footer></form>
    {user?.app_metadata.platform_role !== 'super_admin' && <section className="profile-card profile-deactivate"><header><span><ShieldAlert size={18} /></span><div><h2>Deactivate account</h2><p>Your PRAISELY sign-in will be suspended. A platform administrator can restore access later.</p></div></header><button type="button" className="button button-danger" disabled={deactivating} onClick={() => { setDeactivateError(''); setDeactivateStep('confirm') }}>Deactivate my account</button></section>}
  </div></main>
  {deactivateStep && createPortal(<div className="org-delete-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deactivating) { setDeactivateStep(null); setDeactivatePassword(''); setDeactivateError('') } }}><section className="org-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="profile-deactivate-title"><button className="org-delete-close" type="button" disabled={deactivating} onClick={() => { setDeactivateStep(null); setDeactivatePassword(''); setDeactivateError('') }} aria-label="Close account deactivation"><X size={17} /></button><span className="org-delete-icon"><LockKeyhole size={19} /></span><p className="eyebrow"><span className="eyebrow-dot" /> ACCOUNT SECURITY</p>{deactivateStep === 'confirm' ? <><h2 id="profile-deactivate-title">Are you sure you want to deactivate your account?</h2><p>Your PRAISELY sign-in will be suspended and you will be signed out. A platform administrator can restore your access later.</p><div className="org-delete-actions"><button className="button button-secondary" type="button" onClick={() => setDeactivateStep(null)}>No, keep my account</button><button className="button button-danger" type="button" onClick={() => { setDeactivateStep('password'); setDeactivatePassword(''); setDeactivateError('') }}>Yes, continue</button></div></> : <form onSubmit={(event) => void deactivateAccount(event)}><p className="eyebrow"><span className="eyebrow-dot" /> PASSWORD CHECK</p><h2 id="profile-deactivate-title">Confirm it’s you</h2><p>Enter the password for <strong>{user?.email}</strong> to deactivate your account.</p><label className="org-delete-password"><span>Account password</span><input type="password" required autoComplete="current-password" value={deactivatePassword} onChange={(event) => setDeactivatePassword(event.target.value)} autoFocus /></label>{deactivateError && <p className="org-delete-error" role="alert">{deactivateError}</p>}<div className="org-delete-actions"><button className="button button-secondary" type="button" disabled={deactivating} onClick={() => { setDeactivateStep('confirm'); setDeactivatePassword(''); setDeactivateError('') }}>Back</button><button className="button button-danger" type="submit" disabled={deactivating || !deactivatePassword}>{deactivating ? <LoaderCircle className="spin" size={14} /> : null}{deactivating ? ' Deactivating…' : ' Deactivate account'}</button></div></form>}</section></div>, document.body)}
  </>
}

type ActivityItem = { id: string; title: string; detail: string; date: string; to: string; kind: 'song' | 'room' | 'session' }
type UpcomingService = { id: string; name: string; service_date: string; service_time: string | null; service_location: string | null; owner_id: string; organization_id: string | null; hostName?: string | null; organizationName?: string | null }
type WorkspaceStats = { songs: number; rooms: number; preparedRooms: number; invitedMembers: number; sessions: number; setupRoomId: string | null; readyRoomId: string | null; upcoming: UpcomingService[]; recent: ActivityItem[] }

function WorkspaceSetupChecklist({ stats }: { stats: WorkspaceStats }) {
  const [open, setOpen] = useState(false)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const restoreFocusRef = useRef(true)
  const roomPath = stats.setupRoomId ? `/rooms/${stats.setupRoomId}` : '/rooms/create'
  const readyRoomPath = stats.readyRoomId ? `/rooms/${stats.readyRoomId}` : roomPath
  const steps = [
    { label: stats.songs ? 'Song library ready' : 'Add your first song', detail: stats.songs ? `${stats.songs} song${stats.songs === 1 ? '' : 's'} saved for your team.` : 'Save lyrics, chords, and sections for your set.', done: stats.songs > 0, to: stats.songs ? '/songs' : '/songs/create' },
    { label: stats.rooms ? 'Room ready' : 'Create your first room', detail: stats.rooms ? `${stats.rooms} room${stats.rooms === 1 ? '' : 's'} ready for set preparation.` : 'Choose a room name and set an optional service date.', done: stats.rooms > 0, to: stats.rooms ? '/rooms' : '/rooms/create' },
    { label: 'Prepare the room set', detail: stats.preparedRooms ? `${stats.preparedRooms} room${stats.preparedRooms === 1 ? '' : 's'} have a saved set.` : 'Add songs to a room playlist and save the set.', done: stats.preparedRooms > 0, to: stats.readyRoomId ? `${readyRoomPath}/playlist` : stats.setupRoomId ? `${roomPath}/playlist` : '/rooms', locked: !stats.rooms },
    { label: 'Invite your musicians', detail: stats.invitedMembers ? `${stats.invitedMembers} teammate${stats.invitedMembers === 1 ? '' : 's'} joined a room.` : 'Share a secure invitation link or QR code.', done: stats.invitedMembers > 0, to: stats.rooms ? `${readyRoomPath}/invite` : '/rooms', locked: !stats.rooms },
    { label: 'Lead your first live session', detail: stats.sessions ? `${stats.sessions} live session${stats.sessions === 1 ? '' : 's'} started.` : 'Start the prepared set and lead together in real time.', done: stats.sessions > 0, to: readyRoomPath, locked: !stats.preparedRooms },
  ]
  const completedSteps = steps.filter((step) => step.done).length
  useEffect(() => {
    if (!open) return
    restoreFocusRef.current = true
    closeButtonRef.current?.focus()
    const handleDialogKeys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); return }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      if (!focusable?.length) return
      const first = focusable[0]!
      const last = focusable[focusable.length - 1]!
      const active = document.activeElement
      if (event.shiftKey && (active === first || !dialogRef.current?.contains(active))) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && (active === last || !dialogRef.current?.contains(active))) { event.preventDefault(); first.focus() }
    }
    window.addEventListener('keydown', handleDialogKeys)
    return () => {
      window.removeEventListener('keydown', handleDialogKeys)
      if (restoreFocusRef.current && triggerRef.current?.isConnected) triggerRef.current.focus()
    }
  }, [open])
  return <>
    <section className="dashboard-flow-launcher"><button ref={triggerRef} type="button" className="dashboard-flow-trigger" aria-haspopup="dialog" aria-expanded={open} aria-controls="dashboard-flow-dialog" onClick={() => setOpen(true)}><span className="dashboard-flow-trigger-mark"><img src="/praisely-app-icon-v5-512.png" alt="" /></span><span className="dashboard-flow-trigger-copy"><small>YOUR WORSHIP FLOW</small><b>{completedSteps === steps.length ? 'Your team flow is ready' : 'Continue setting up your team'}</b><span>{completedSteps} of {steps.length} steps complete</span></span><ChevronDown size={18} /></button></section>
    {open && <div className="dashboard-flow-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false) }}><section ref={dialogRef} className="dashboard-flow-dialog dashboard-onboarding" id="dashboard-flow-dialog" role="dialog" aria-modal="true" aria-labelledby="dashboard-flow-title"><header><div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR WORSHIP FLOW</p><h2 id="dashboard-flow-title">{completedSteps === steps.length ? 'Your team is ready.' : 'Keep your team moving together.'}</h2><p>{completedSteps === steps.length ? 'You’ve completed every step. Revisit any part of the flow whenever you need.' : 'Pick up at the next step. Your progress updates as you prepare and lead.'}</p></div><button ref={closeButtonRef} type="button" className="dashboard-flow-close" aria-label="Close Your Worship Flow" onClick={() => setOpen(false)}><X size={18} /></button></header><div className="dashboard-flow-progress" aria-label={`${completedSteps} of ${steps.length} steps complete`}><span style={{ width: `${(completedSteps / steps.length) * 100}%` }} /></div><div className="dashboard-onboarding-steps">{steps.map((step, index) => <Link className={`dashboard-onboarding-step${step.done ? ' complete' : ''}${step.locked && !step.done ? ' locked' : ''}`} to={step.to} key={step.label} onClick={() => { restoreFocusRef.current = false; setOpen(false) }}><span className="dashboard-onboarding-number">{step.done ? <Check size={15} /> : String(index + 1).padStart(2, '0')}</span><span><b>{step.label}</b><small>{step.detail}</small></span><ArrowUpRight size={15} /></Link>)}</div></section></div>}
  </>
}

export function DashboardPage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [name, setName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState(() => readCachedAvatar(user?.id))
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [stats, setStats] = useState<WorkspaceStats>({ songs: 0, rooms: 0, preparedRooms: 0, invitedMembers: 0, sessions: 0, setupRoomId: null, readyRoomId: null, upcoming: [], recent: [] })
  const [activeSessions, setActiveSessions] = useState<ActivityItem[]>([])
  const [favoriteSongs, setFavoriteSongs] = useState<Array<{ id: string; title: string; artist: string | null; original_key: string | null }>>([])
  const [loading, setLoading] = useState(true)
  const [setupLoaded, setSetupLoaded] = useState(false)
  const [homeRefreshToken, setHomeRefreshToken] = useState(0)
  const [sessionActivityRefreshToken, setSessionActivityRefreshToken] = useState(0)
  const [error, setError] = useState('')
  const dashboardUserId = useRef('')
  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase || !user) { setError('Connect Supabase and sign in to load your workspace.'); setLoading(false); return }
      if (dashboardUserId.current !== user.id) {
        dashboardUserId.current = user.id
        setSetupLoaded(false)
        setActiveSessions([])
      }
      const today = new Date().toISOString().slice(0, 10)
      setAvatarUrl(readCachedAvatar(user.id))
      const activeRoomMemberships = supabase.from('room_memberships').select('room_id').eq('user_id', user.id).eq('status', 'active')
      const initialResults = await Promise.all([
        supabase.from('profiles').select('display_name,full_name,avatar_url').eq('id', user.id).maybeSingle(),
        supabase.from('songs').select('id', { count: 'exact', head: true }).is('deleted_at', null),
        supabase.from('rooms').select('id').eq('owner_id', user.id).is('archived_at', null).order('created_at'),
        supabase.from('rooms').select('id,name,service_date,service_time,service_location,owner_id,organization_id').eq('owner_id', user.id).is('archived_at', null).gte('service_date', today).order('service_date').limit(5),
        supabase.from('songs').select('id,title,artist,updated_at').is('deleted_at', null).order('updated_at', { ascending: false }).limit(4),
        supabase.from('rooms').select('id,name,updated_at,service_date').eq('owner_id', user.id).is('archived_at', null).order('updated_at', { ascending: false }).limit(4),
      ]).catch((loadError: unknown) => {
        if (alive) {
          setError(loadError instanceof Error ? loadError.message : 'Workspace data could not be loaded. Check your connection and try again.')
          setLoading(false)
          setSetupLoaded(true)
        }
        return null
      })
      if (!initialResults) return
      const [profileResult, songsCount, ownedRooms, upcomingRooms, recentSongs, recentRooms] = initialResults
      if (!alive) return
      const errors = [profileResult.error, songsCount.error, ownedRooms.error, upcomingRooms.error, recentSongs.error, recentRooms.error].filter(Boolean)
      if (errors.length) setError(errors[0]?.message ?? 'Workspace data could not be loaded.')
      const nextAvatarUrl = profileResult.data?.avatar_url ?? ''
      setAvatarUrl(nextAvatarUrl)
      cacheAvatar(user.id, nextAvatarUrl)
      const ownedRoomIds = (ownedRooms.data ?? []).map((room) => room.id)
      const recent: ActivityItem[] = [
        ...(recentSongs.data ?? []).map((item) => ({ id: `song-${item.id}`, title: item.title, detail: item.artist || 'Song library', date: item.updated_at, to: `/songs/${item.id}`, kind: 'song' as const })),
        ...(recentRooms.data ?? []).map((item) => ({ id: `room-${item.id}`, title: item.name, detail: item.service_date ? `Next service ${new Date(`${item.service_date}T12:00:00`).toLocaleDateString()}` : 'Worship room', date: item.updated_at, to: `/rooms/${item.id}`, kind: 'room' as const })),
      ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
      setName(profileResult.data?.display_name || profileResult.data?.full_name || user.user_metadata.display_name || user.email?.split('@')[0] || 'there')
      setStats((current) => ({ songs: songsCount.count ?? 0, rooms: ownedRoomIds.length, preparedRooms: 0, invitedMembers: 0, sessions: 0, setupRoomId: ownedRoomIds[0] ?? null, readyRoomId: null, upcoming: (upcomingRooms.data ?? []).filter((room) => room.service_date !== null), recent: [...recent, ...current.recent.filter((item) => item.kind === 'session')].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5) }))
      setLoading(false)

      void (async () => {
        try {
          if (!ownedRoomIds.length) return
          const [preparedRoomSongs, activeRoomMembers, roomSessions] = await Promise.all([
            supabase.from('room_songs').select('room_id').in('room_id', ownedRoomIds).limit(500),
            supabase.from('room_memberships').select('user_id').in('room_id', ownedRoomIds).eq('status', 'active').limit(500),
            supabase.from('room_sessions').select('id').in('room_id', ownedRoomIds).limit(500),
          ])
          if (!alive) return
          const setupErrorMessage = preparedRoomSongs.error?.message ?? activeRoomMembers.error?.message ?? roomSessions.error?.message
          if (setupErrorMessage) { setError(setupErrorMessage); return }
          const preparedRoomIds = new Set((preparedRoomSongs.data ?? []).map((song) => song.room_id))
          const invitedMemberIds = new Set((activeRoomMembers.data ?? []).map((member) => member.user_id).filter((memberId) => memberId !== user.id))
          setStats((current) => ({ ...current, preparedRooms: preparedRoomIds.size, invitedMembers: invitedMemberIds.size, sessions: roomSessions.data?.length ?? 0, setupRoomId: ownedRoomIds.find((roomId) => !preparedRoomIds.has(roomId)) ?? ownedRoomIds[0] ?? null, readyRoomId: ownedRoomIds.find((roomId) => preparedRoomIds.has(roomId)) ?? null }))
        } catch (setupError) {
          if (alive) setError(setupError instanceof Error ? setupError.message : 'Room setup details could not be loaded.')
        } finally {
          if (alive) setSetupLoaded(true)
        }
      })()

      void (async () => {
        try {
          const { data: memberships, error: membershipError } = await activeRoomMemberships
          if (!alive) return
          let memberRooms: typeof upcomingRooms.data = []
          const ownedIds = new Set((upcomingRooms.data ?? []).map((room) => room.id))
          const roomIds = membershipError ? [] : [...new Set((memberships ?? []).map((membership) => membership.room_id))].filter((roomId) => !ownedIds.has(roomId))
          if (roomIds.length) {
            const result = await supabase.from('rooms').select('id,name,service_date,service_time,service_location,owner_id,organization_id').in('id', roomIds).is('archived_at', null).gte('service_date', today).order('service_date').limit(10)
            if (!result.error) memberRooms = result.data
          }
          if (!alive) return
          const allUpcoming = [...new Map([...(upcomingRooms.data ?? []), ...(memberRooms ?? [])].filter((room) => room.service_date !== null).map((room) => [room.id, room])).values()].sort((a, b) => (a.service_date ?? '').localeCompare(b.service_date ?? '')).slice(0, 10)
          const hostIds = [...new Set(allUpcoming.map((room) => room.owner_id))]
          const organizationIds = [...new Set(allUpcoming.flatMap((room) => room.organization_id ? [room.organization_id] : []))]
          const [hostProfiles, organizations] = await Promise.all([
            hostIds.length ? supabase.from('profiles').select('id,display_name,full_name').in('id', hostIds) : Promise.resolve({ data: [], error: null }),
            organizationIds.length ? supabase.from('organizations').select('id,name').in('id', organizationIds) : Promise.resolve({ data: [], error: null }),
          ])
          if (!alive) return
          const hostNames = new Map((hostProfiles.data ?? []).map((profile) => [profile.id, profile.display_name || profile.full_name || 'Room host']))
          const organizationNames = new Map((organizations.data ?? []).map((organization) => [organization.id, organization.name]))
          const enrichedUpcoming = allUpcoming.map((room) => ({ ...room, hostName: hostNames.get(room.owner_id) ?? 'Room host', organizationName: room.organization_id ? organizationNames.get(room.organization_id) ?? 'Organization room' : null }))
          setStats((current) => ({ ...current, upcoming: enrichedUpcoming }))
        } catch (upcomingError) {
          if (alive) setError(upcomingError instanceof Error ? upcomingError.message : 'Upcoming services could not be loaded.')
        }
      })()

      void (async () => {
        const { data: favorites, error: favoritesError } = await supabase.from('song_favorites').select('song_id').order('created_at', { ascending: false }).limit(4)
        if (!alive || favoritesError || !favorites?.length) return
        const favoriteIds = favorites.map((favorite) => favorite.song_id)
        const { data: favoriteRows } = await supabase.from('songs').select('id,title,artist,original_key').in('id', favoriteIds).is('deleted_at', null)
        if (!alive || !favoriteRows) return
        setFavoriteSongs(favoriteIds.map((favoriteId) => favoriteRows.find((song) => song.id === favoriteId)).filter((song): song is NonNullable<typeof song> => Boolean(song)))
      })().catch((favoriteError: unknown) => {
        if (alive) setError(favoriteError instanceof Error ? favoriteError.message : 'Favorite songs could not be loaded.')
      })
    }
    void load()
    return () => { alive = false }
  }, [homeRefreshToken, user])
  useEffect(() => {
    if (!supabase || !user) return
    let alive = true
    async function refreshSessionActivity() {
      try {
        const { data: memberships, error: membershipError } = await supabase!.from('room_session_members').select('session_id,role,left_at').eq('user_id', user!.id).order('joined_at', { ascending: false }).limit(6)
        if (!alive) return
        if (membershipError || !memberships?.length) { setActiveSessions([]); return }
        const sessionIds = memberships.map((membership) => membership.session_id)
        const { data: sessionRows, error: sessionError } = await supabase!.from('room_sessions').select('id,room_id,host_id,title,status,started_at').in('id', sessionIds).order('started_at', { ascending: false }).limit(6)
        if (!alive) return
        if (sessionError || !sessionRows?.length) { setActiveSessions([]); return }
        const roomIds = [...new Set(sessionRows.map((session) => session.room_id))]
        const { data: sessionRooms, error: roomError } = await supabase!.from('rooms').select('id,name').in('id', roomIds)
        if (!alive || roomError) return
        const roomNames = new Map((sessionRooms ?? []).map((room) => [room.id, room.name]))
        const roles = new Map(memberships.map((membership) => [membership.session_id, membership.role]))
        const sessionActivity: ActivityItem[] = sessionRows.map((session) => {
          const host = session.host_id === user!.id || roles.get(session.id) === 'host' || roles.get(session.id) === 'co_host'
          const status = session.status === 'ended' ? 'Completed session' : session.status === 'paused' ? 'Paused session' : 'Live session'
          return { id: `session-${session.id}`, title: session.title || 'Worship session', detail: `${roomNames.get(session.room_id) ?? 'Worship room'} · ${status}`, date: session.started_at, to: `/sessions/${session.id}/${host ? 'host' : 'display'}`, kind: 'session' }
        })
        const joinedSessionIds = new Set(memberships.filter((membership) => !membership.left_at).map((membership) => membership.session_id))
        setActiveSessions(sessionActivity.filter((item) => joinedSessionIds.has(item.id.slice('session-'.length)) && (item.detail.includes('Live session') || item.detail.includes('Paused session'))))
        setStats((current) => ({ ...current, recent: [...current.recent.filter((item) => item.kind !== 'session'), ...sessionActivity].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5) }))
      } catch (sessionError) {
        if (alive) setError(sessionError instanceof Error ? sessionError.message : 'Live-session activity could not be loaded.')
      }
    }
    void refreshSessionActivity()
    return () => { alive = false }
  }, [sessionActivityRefreshToken, user])
  useEffect(() => {
    if (!supabase || !user?.id) return
    const client = supabase
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refreshLiveActivity = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined
        setSessionActivityRefreshToken((current) => current + 1)
      }, 300)
    }
    const scheduleFallbackRefresh = () => {
      if (realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (!realtimeReady && document.visibilityState === 'visible') refreshLiveActivity()
        scheduleFallbackRefresh()
      }, 30_000 + Math.random() * 15_000)
    }
    const channel = client.channel(`dashboard-live-sessions:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_sessions' }, refreshLiveActivity)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_session_members', filter: `user_id=eq.${user.id}` }, refreshLiveActivity)
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          realtimeReady = true
          if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
          fallbackTimer = undefined
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          realtimeReady = false
          scheduleFallbackRefresh()
        }
      })
    scheduleFallbackRefresh()
    return () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
      void client.removeChannel(channel)
    }
  }, [user?.id])
  async function confirmSignOut() {
    if (loggingOut) return
    setLoggingOut(true); setLogoutError('')
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setLoggingOut(false)
      setLogoutError(signOutError instanceof Error ? signOutError.message : 'Sign out failed. Please try again.')
    }
  }
  function exportUpcomingCalendar() {
    downloadServiceCalendar(`praisely-upcoming-services-${new Date().toISOString().slice(0, 7)}.ics`, stats.upcoming)
  }
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
  const completedSetupSteps = Number(stats.songs > 0) + Number(stats.rooms > 0) + Number(stats.preparedRooms > 0) + Number(stats.invitedMembers > 0)
  const showSetupChecklist = !loading && setupLoaded && completedSetupSteps < 4
  const setupRoomId = stats.setupRoomId ?? stats.readyRoomId
  const preparedRoomId = stats.readyRoomId ?? setupRoomId
  return <main className="dashboard-page"><header className="dashboard-topbar"><Link className="dashboard-brand" to="/" aria-label="PRAISELY home"><img src="/praisely-app-icon-v5-512.png" alt="" /><span><b>PRAISELY</b><small>Worship workspace</small></span></Link><div className="dashboard-topbar-context"><span>YOUR TEAM, IN STEP</span><b>Workspace</b></div><div className="dashboard-account"><Link className="dashboard-user-link" to="/profile" aria-label="Your profile"><span className="dashboard-user-avatar">{avatarUrl ? <img src={avatarUrl} alt="" decoding="async" fetchPriority="high" /> : (name || 'P').trim().charAt(0).toUpperCase()}</span><span className="dashboard-user-copy"><b>{name || 'Profile'}</b><small>Account settings</small></span></Link>{user?.app_metadata.platform_role === 'super_admin' && <Link className="dashboard-admin-link" to="/admin"><ShieldAlert size={14} /> Admin</Link>}<button className="dashboard-signout" onClick={() => { setLogoutError(''); setConfirmLogout(true) }} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button></div></header><div className="dashboard-content"><section className="dashboard-welcome"><div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR WORSHIP WORKSPACE</p><h1>Welcome, {name || 'friend'}.</h1><p>{date} · Prepare your set and bring your team together.</p></div><ButtonLink to="/rooms/create" size="lg"><Radio size={16} /> Create a room</ButtonLink></section>{error && <div className="song-error" role="alert"><span>{error}</span><button type="button" onClick={() => { setError(''); setLoading(true); setHomeRefreshToken((current) => current + 1) }}>Try again</button></div>}

     <div className="dashboard-quick-actions"><ButtonLink to="/songs/create"><Music2 size={16} /> Create a song <ArrowUpRight size={14} /></ButtonLink><ButtonLink to="/scan" variant="secondary"><QrCode size={15} /> Scan an invite <ArrowUpRight size={14} /></ButtonLink><ButtonLink to="/songs" variant="secondary">Song library <ArrowUpRight size={14} /></ButtonLink><ButtonLink to="/organizations" variant="secondary"><Building2 size={15} /> Organizations <ArrowUpRight size={14} /></ButtonLink></div>
     {activeSessions.length > 0 && <section className="dashboard-live-now" aria-labelledby="dashboard-live-now-title"><header><div><p className="eyebrow">HAPPENING NOW</p><h2 id="dashboard-live-now-title">Return to a live session.</h2></div><span>{activeSessions.length} active</span></header><div>{activeSessions.map((session) => <Link to={session.to} key={session.id}><span className={`dashboard-live-status${session.detail.includes("Paused session") ? " is-paused" : ""}`}>{session.detail.includes("Paused session") ? "PAUSED" : "LIVE"}</span><b>{session.title}</b><small>{session.detail}</small><ArrowUpRight size={15} /></Link>)}</div></section>}
          {showSetupChecklist && <section className="dashboard-first-run" aria-labelledby="dashboard-first-run-title"><header><div><p className="eyebrow">YOUR SERVICE SETUP</p><h2 id="dashboard-first-run-title">Prepare the next service.</h2></div><span>{completedSetupSteps} OF 4 STEPS READY</span></header><div className="dashboard-first-run-steps"><Link className={stats.songs > 0 ? 'is-complete' : ''} to={stats.songs > 0 ? '/songs' : '/songs/create'}><span>{stats.songs > 0 ? <Check size={13} /> : '01'}</span><Music2 size={17} /><b>{stats.songs > 0 ? 'Songbook started' : 'Build your songbook'}</b><small>{stats.songs > 0 ? `${stats.songs} songs available to prepare.` : 'Add lyrics, chords, and song sections.'}</small><ArrowUpRight size={14} /></Link><Link className={stats.rooms > 0 ? 'is-complete' : ''} to={stats.rooms > 0 ? '/rooms' : '/rooms/create'}><span>{stats.rooms > 0 ? <Check size={13} /> : '02'}</span><Radio size={17} /><b>{stats.rooms > 0 ? 'Room created' : 'Create a worship room'}</b><small>{stats.rooms > 0 ? `${stats.rooms} room${stats.rooms === 1 ? '' : 's'} hosted by you.` : 'Set a service date and organize the team.'}</small><ArrowUpRight size={14} /></Link><Link className={stats.preparedRooms > 0 ? 'is-complete' : ''} to={preparedRoomId ? `/rooms/${preparedRoomId}/playlist` : '/rooms/create'}><span>{stats.preparedRooms > 0 ? <Check size={13} /> : '03'}</span><Music2 size={17} /><b>{stats.preparedRooms > 0 ? 'Set list prepared' : 'Prepare the set list'}</b><small>{stats.preparedRooms > 0 ? `${stats.preparedRooms} room${stats.preparedRooms === 1 ? '' : 's'} with songs ready.` : 'Add songs to a room playlist.'}</small><ArrowUpRight size={14} /></Link><Link className={stats.invitedMembers > 0 ? 'is-complete' : ''} to={setupRoomId ? `/rooms/${setupRoomId}/invite` : '/rooms/create'}><span>{stats.invitedMembers > 0 ? <Check size={13} /> : '04'}</span><QrCode size={17} /><b>{stats.invitedMembers > 0 ? 'Team invited' : 'Bring your team'}</b><small>{stats.invitedMembers > 0 ? `${stats.invitedMembers} teammate${stats.invitedMembers === 1 ? '' : 's'} active in your rooms.` : 'Invite musicians with a room link or QR code.'}</small><ArrowUpRight size={14} /></Link></div></section>}
    <section className="dashboard-stats" aria-label="Workspace statistics"><article><span>SONGS</span><b>{loading ? '—' : stats.songs}</b><small>Your song library</small></article><article><span>ROOMS</span><b>{loading ? '—' : stats.rooms}</b><small>Teams you host</small></article><article><span>UPCOMING SERVICES</span><b>{loading ? '—' : stats.upcoming.length}</b><small>Planned worship dates</small></article></section>
    {stats.upcoming.length > 0 && <section className="dashboard-upcoming"><header><div><p className="eyebrow">LOOKING AHEAD</p><h2>Upcoming services</h2></div><div className="dashboard-upcoming-actions"><button type="button" className="button button-ghost" onClick={exportUpcomingCalendar}><CalendarDays size={13} /> Add to calendar</button><Link to="/calendar">Calendar <ArrowUpRight size={13} /></Link><Link to="/rooms">All rooms <ArrowUpRight size={13} /></Link></div></header>{stats.upcoming.map((service) => <Link className="dashboard-upcoming-row" key={service.id} to={`/rooms/${service.id}`}><span><Radio size={15} /></span><span className="dashboard-upcoming-copy"><b>{service.name}</b><small>{[service.organizationName || 'Worship team', service.hostName ? `Host: ${service.hostName}` : '', service.service_time ? new Date(`1970-01-01T${service.service_time.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', service.service_location || ''].filter(Boolean).join(' · ')}</small></span><time>{new Date(`${service.service_date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time><ArrowUpRight size={14} /></Link>)}</section>}
    {favoriteSongs.length > 0 && <section className="dashboard-favorites"><header><div><p className="eyebrow">YOUR SONGBOOK</p><h2>Favorite songs</h2></div><Link to="/songs?favorites=1">View favorites <ArrowUpRight size={13} /></Link></header><div>{favoriteSongs.map((song) => <Link key={song.id} to={`/songs/${song.id}`}><span><Star size={14} fill="currentColor" /></span><b>{song.title}</b><small>{song.artist || song.original_key || 'Song library'}</small><ArrowUpRight size={14} /></Link>)}</div></section>}
    <section className="dashboard-recent"><header><div><p className="eyebrow">YOUR RECENT WORK</p><h2>Recently updated</h2></div><ButtonLink to="/songs" variant="ghost">Open library <ArrowUpRight size={14} /></ButtonLink></header>{loading ? <div className="song-loading"><LoaderCircle className="spin" size={17} /> Loading workspace…</div> : stats.recent.length ? <ul>{stats.recent.map((item) => <li key={item.id}><span className="recent-kind">{item.kind === 'song' ? <Music2 size={16} /> : <Radio size={16} />}</span><Link to={item.to}><b>{item.title}</b><small>{item.detail}</small></Link><time dateTime={item.date}>{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(item.date))}</time><ArrowUpRight size={14} /></li>)}</ul> : <div className="dashboard-empty"><Music2 size={18} /><span>Your songs and rooms will show here.</span><ButtonLink to="/songs/create" variant="secondary">Create your first song</ButtonLink></div>}</section>
    {!loading && setupLoaded && <WorkspaceSetupChecklist stats={stats} />}<footer className="dashboard-footer"><Link to="/profile">Your profile</Link><span>PRAISELY · Your songs. His glory.</span></footer></div>{confirmLogout && <div className="logout-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !loggingOut) setConfirmLogout(false) }}><section className="logout-dialog" role="alertdialog" aria-modal="true" aria-labelledby="logout-dialog-title" aria-describedby="logout-dialog-description" onKeyDown={(event) => { if (event.key === 'Escape' && !loggingOut) setConfirmLogout(false) }}><span className="logout-dialog-icon"><LogOut size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SIGN OUT</p><h2 id="logout-dialog-title">Are you sure you want to logout?</h2><p id="logout-dialog-description">You’ll need to sign in again to return to your worship workspace.</p>{logoutError && <div className="song-error" role="alert">{logoutError}</div>}<div className="logout-dialog-actions"><button className="button button-secondary" autoFocus disabled={loggingOut} onClick={() => setConfirmLogout(false)}>No</button><button className="button button-primary" disabled={loggingOut} onClick={() => void confirmSignOut()}>{loggingOut ? <LoaderCircle className="spin" size={15} /> : null} Yes, log out</button></div></section></div>}</main>
}

export function ServiceCalendarPage() {
  const { user } = useAuth()
  const [month, setMonth] = useState(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), 1) })
  const [selectedDate, setSelectedDate] = useState(() => localDateKey(new Date()))
  const [rooms, setRooms] = useState<Array<{ id: string; name: string; service_date: string; service_time: string | null; service_location: string | null; organizationName: string | null }>>([])
  const [manageableRooms, setManageableRooms] = useState<Array<{ id: string; name: string; service_time: string | null; service_location: string | null; organizationName: string | null }>>([])
  const [roomToSchedule, setRoomToSchedule] = useState('')
  const [savingSchedule, setSavingSchedule] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const year = month.getFullYear()
  const monthIndex = month.getMonth()
  const monthKey = `${year}-${String(monthIndex + 1).padStart(2, '0')}`
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(month)
  const firstDate = localDateKey(new Date(year, monthIndex, 1))
  const lastDate = localDateKey(new Date(year, monthIndex + 1, 0))

  const calendarRequest = useRef(0)
  const loadCalendar = useCallback(async (showLoading = true) => {
    const requestId = ++calendarRequest.current
    if (showLoading) { setLoading(true); setError('') }
    if (!supabase || !user) { setError('Sign in to view your service calendar.'); setLoading(false); return }
    try {
      const [memberships, ownedRooms] = await Promise.all([
        supabase.from('room_memberships').select('room_id,role,co_host_permissions').eq('user_id', user.id).eq('status', 'active'),
        supabase.from('rooms').select('id,name,service_date,service_time,service_location,organization_id').eq('owner_id', user.id).is('archived_at', null),
      ])
      if (requestId !== calendarRequest.current) return
      if (memberships.error) { setError(memberships.error.message); return }
      if (ownedRooms.error) { setError(ownedRooms.error.message); return }
      const ownedIds = new Set((ownedRooms.data ?? []).map((room) => room.id))
      const memberRoomIds = [...new Set((memberships.data ?? []).map((membership) => membership.room_id))].filter((roomId) => !ownedIds.has(roomId))
      const memberRooms = memberRoomIds.length ? await supabase.from('rooms').select('id,name,service_date,service_time,service_location,organization_id').in('id', memberRoomIds).is('archived_at', null) : { data: [], error: null }
      if (requestId !== calendarRequest.current) return
      if (memberRooms.error) { setError(memberRooms.error.message); return }
      const allRooms = [...(ownedRooms.data ?? []), ...(memberRooms.data ?? [])]
      const organizationIds = [...new Set(allRooms.flatMap((room) => room.organization_id ? [room.organization_id] : []))]
      const organizations = organizationIds.length ? await supabase.from('organizations').select('id,name').in('id', organizationIds) : { data: [], error: null }
      if (requestId !== calendarRequest.current) return
      const orgNames = new Map((organizations.data ?? []).map((organization) => [organization.id, organization.name]))
      const enrichedRooms = allRooms.map((room) => ({ id: room.id, name: room.name, service_date: room.service_date, service_time: room.service_time, service_location: room.service_location, organizationName: room.organization_id ? orgNames.get(room.organization_id) ?? null : null }))
      setRooms(enrichedRooms.filter((room): room is typeof room & { service_date: string } => Boolean(room.service_date && room.service_date >= firstDate && room.service_date <= lastDate)))
      const managerIds = new Set([...ownedIds, ...(memberships.data ?? []).filter((membership) => membership.role === 'host' || (membership.role === 'co_host' && Boolean((membership.co_host_permissions as { manage_members?: boolean } | null)?.manage_members))).map((membership) => membership.room_id)])
      setManageableRooms(enrichedRooms.filter((room) => managerIds.has(room.id)).map(({ id, name, service_time, service_location, organizationName }) => ({ id, name, service_time, service_location, organizationName })))
    } catch (loadError) {
      if (requestId === calendarRequest.current) setError(loadError instanceof Error ? loadError.message : 'Could not load your service calendar. Check your connection and try again.')
    } finally {
      if (requestId === calendarRequest.current) setLoading(false)
    }
  }, [firstDate, lastDate, user])
  useEffect(() => { setSelectedDate(firstDate); void loadCalendar(true) }, [firstDate, loadCalendar])
  useEffect(() => {
    if (!supabase || !user?.id) return
    const client = supabase
    let realtimeReady = false
    let refreshTimer: number | undefined
    let fallbackTimer: number | undefined
    const refresh = () => {
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      refreshTimer = window.setTimeout(() => {
        refreshTimer = undefined
        void loadCalendar(false)
      }, 250)
    }
    const scheduleFallback = () => {
      if (realtimeReady || fallbackTimer !== undefined) return
      fallbackTimer = window.setTimeout(() => {
        fallbackTimer = undefined
        if (!realtimeReady && document.visibilityState === 'visible') refresh()
        scheduleFallback()
      }, 30_000 + Math.random() * 15_000)
    }
    const channel = client.channel(`service-calendar:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'rooms' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'room_memberships', filter: `user_id=eq.${user.id}` }, refresh)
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
      if (refreshTimer !== undefined) window.clearTimeout(refreshTimer)
      if (fallbackTimer !== undefined) window.clearTimeout(fallbackTimer)
      void client.removeChannel(channel)
    }
  }, [loadCalendar, user?.id])
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate()
  const firstWeekday = new Date(year, monthIndex, 1).getDay()
  const calendarCells = [...Array.from({ length: firstWeekday }, () => null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)]
  const roomByDate = new Map<string, typeof rooms>()
  for (const room of rooms) roomByDate.set(room.service_date, [...(roomByDate.get(room.service_date) ?? []), room])
  const selectedRooms = roomByDate.get(selectedDate) ?? []
  function shiftMonth(amount: number) { setMonth((current) => new Date(current.getFullYear(), current.getMonth() + amount, 1)) }
  function goToCurrentMonth() { const today = new Date(); setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setSelectedDate(localDateKey(today)) }
  async function scheduleExistingRoom() {
    if (!supabase || !roomToSchedule || savingSchedule) return
    setSavingSchedule(true); setError('')
    try {
    const { data: canManage, error: permissionError } = await supabase.rpc('can_room_permission', { target_room: roomToSchedule, permission_key: 'manage_members' })
    if (permissionError || !canManage) { setError(permissionError?.message ?? 'You do not have permission to change that room’s service date.'); setSavingSchedule(false); return }
    const { error: updateError } = await supabase.from('rooms').update({ service_date: selectedDate }).eq('id', roomToSchedule)
    if (updateError) { setError(updateError.message); setSavingSchedule(false); return }
    const room = manageableRooms.find((item) => item.id === roomToSchedule)
    if (room) setRooms((current) => [...current.filter((item) => item.id !== roomToSchedule), { ...room, service_date: selectedDate }])
      setRoomToSchedule('')
    } catch (scheduleError) {
      setError(scheduleError instanceof Error ? scheduleError.message : 'Could not schedule this room. Check your connection and try again.')
    } finally {
      setSavingSchedule(false)
    }
  }
  function exportMonthCalendar() {
    downloadServiceCalendar(`praisely-services-${monthKey}.ics`, rooms)
  }

  return <main className="song-page"><ProfileTopbar current="Service calendar" /><div className="song-content service-calendar-page"><Link className="song-back" to="/dashboard"><ArrowLeft size={14} /> Workspace</Link><p className="eyebrow"><span className="eyebrow-dot" /> WORSHIP TEAM SCHEDULE</p><h1>Service calendar.</h1><p className="song-subtitle">See the upcoming service dates for rooms you host or belong to.</p>{error && <div className="song-error" role="alert">{error}<button type="button" disabled={loading} onClick={() => void loadCalendar(true)}>Try again</button></div>}<section className="service-calendar-card"><header><div><span className="panel-step">SCHEDULE</span><h2>{monthLabel}</h2></div><div className="service-calendar-nav"><button className="round-control" aria-label="Previous month" onClick={() => shiftMonth(-1)}><ChevronLeft size={17} /></button><button className="button button-secondary" onClick={goToCurrentMonth}>Today</button><button className="round-control" aria-label="Next month" onClick={() => shiftMonth(1)}><ChevronRight size={17} /></button><button className="button button-ghost" disabled={!rooms.length} onClick={exportMonthCalendar}><Download size={14} /> Export month</button></div></header><div className="service-calendar-layout"><div className="service-calendar-grid" aria-label={monthLabel}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span className="service-calendar-weekday" key={day}>{day}</span>)}{calendarCells.map((day, index) => day ? <button key={day} className={`service-calendar-day${selectedDate === localDateKey(new Date(year, monthIndex, day)) ? ' selected' : ''}${roomByDate.has(localDateKey(new Date(year, monthIndex, day))) ? ' has-service' : ''}`} aria-pressed={selectedDate === localDateKey(new Date(year, monthIndex, day))} aria-label={`${new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' }).format(new Date(year, monthIndex, day))}${roomByDate.has(localDateKey(new Date(year, monthIndex, day))) ? `, ${roomByDate.get(localDateKey(new Date(year, monthIndex, day)))?.length} services` : ''}`} onClick={() => setSelectedDate(localDateKey(new Date(year, monthIndex, day)))}><span>{day}</span>{roomByDate.has(localDateKey(new Date(year, monthIndex, day))) && <i>{roomByDate.get(localDateKey(new Date(year, monthIndex, day)))?.length}</i>}</button> : <span className="service-calendar-empty-cell" key={`empty-${index}`} />)}</div><aside className="service-calendar-agenda"><p className="panel-step">SELECTED DATE</p><h3>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</h3>{loading ? <div className="song-loading"><LoaderCircle className="spin" size={16} /> Loading dates…</div> : selectedRooms.length ? <div className="service-calendar-events">{selectedRooms.map((room) => <Link key={room.id} to={`/rooms/${room.id}`}><span className="service-calendar-event-icon"><Radio size={15} /></span><span><b>{room.name}</b><small>{[room.organizationName || 'Worship team', room.service_time ? new Date(`1970-01-01T${room.service_time.slice(0, 5)}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '', room.service_location || ''].filter(Boolean).join(' · ')}</small></span><ArrowUpRight size={14} /></Link>)}</div> : <div className="service-calendar-no-events"><CalendarDays size={18} /><p>No service is scheduled for this date.</p><Link to="/rooms">View your rooms <ArrowUpRight size={13} /></Link></div>}{manageableRooms.length > 0 && <form className="service-calendar-schedule-form" onSubmit={(event) => { event.preventDefault(); void scheduleExistingRoom() }}><label><span>Schedule an existing room</span><select value={roomToSchedule} onChange={(event) => setRoomToSchedule(event.target.value)}><option value="">Choose a room</option>{manageableRooms.map((room) => <option key={room.id} value={room.id}>{room.name}{room.organizationName ? ` · ${room.organizationName}` : ""}</option>)}</select></label><button className="button button-secondary" disabled={!roomToSchedule || savingSchedule}>{savingSchedule ? <LoaderCircle className="spin" size={13} /> : <CalendarDays size={13} />} Schedule for this day</button></form>}<Link className="button button-secondary service-calendar-create-room" to={`/rooms/create?service_date=${selectedDate}`}><Radio size={14} /> Create room for this day</Link></aside></div></section><p className="service-calendar-note">Dates follow your device’s local calendar. Select a day to open its room.</p></div></main>
}

function localDateKey(date: Date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` }
