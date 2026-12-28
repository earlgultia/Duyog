import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Building2, Guitar, ImagePlus, LoaderCircle, LogOut, Music2, QrCode, Radio, Save, Settings, ShieldAlert, UserRound } from 'lucide-react'
import { ButtonLink } from '../../components/ui/button'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'
import { z } from 'zod'

const instrumentRoles = ['Lead Guitarist','Rhythm Guitarist','Bass Guitarist','Drummer','Keyboardist','Pianist','Lead Vocalist','Backing Vocalist','Worship Leader','Music Director','Sound Engineer','Other']
type Profile = { full_name: string; display_name: string; instrument_role: string | null; phone: string | null; avatar_url: string | null }
const profileSchema = z.object({ full_name: z.string().trim().min(2, 'Enter your full name.'), display_name: z.string().trim().min(2, 'Enter a display name.'), instrument_role: z.string(), phone: z.string().trim(), avatar_url: z.string().trim().url('Enter a valid image URL.').or(z.literal('')) })

function ProfileTopbar({ current }: { current: string }) {
  return <header className="song-topbar"><Link className="brand" to="/dashboard"><span className="brand-mark">d.</span><span>DUYOG</span></Link><nav><Link to="/dashboard">Workspace</Link><span>{current}</span></nav></header>
}

export function ProfilePage() {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState<Profile>({ full_name: '', display_name: '', instrument_role: '', phone: '', avatar_url: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [deactivating, setDeactivating] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const avatarInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase || !user) { setError('Connect Supabase and sign in to edit your profile.'); setLoading(false); return }
      const { data, error: loadError } = await supabase.from('profiles').select('full_name,display_name,instrument_role,phone,avatar_url').eq('id', user.id).single()
      if (!alive) return
      if (loadError) setError(loadError.message)
      else setProfile({ full_name: data.full_name, display_name: data.display_name, instrument_role: data.instrument_role ?? '', phone: data.phone ?? '', avatar_url: data.avatar_url ?? '' })
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [user])

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setError('')
    const parsed = profileSchema.safeParse(profile)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your profile details.'); return }
    if (!supabase || !user) { setError('Connect Supabase and sign in before saving.'); return }
    setSaving(true)
    const values = { ...parsed.data, instrument_role: parsed.data.instrument_role || null, phone: parsed.data.phone || null, avatar_url: parsed.data.avatar_url || null }
    const { error: saveError } = await supabase.from('profiles').update(values).eq('id', user.id)
    if (!saveError) {
      const { error: authError } = await supabase.auth.updateUser({ data: { full_name: parsed.data.full_name, display_name: parsed.data.display_name, instrument_role: parsed.data.instrument_role } })
      if (authError) setError(`Profile saved. Login metadata could not be refreshed: ${authError.message}`)
      else setMessage('Your profile is saved.')
    } else setError(saveError.message)
    setSaving(false)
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
    const { error: uploadError } = await supabase.storage.from('profile-images').upload(objectPath, file, { upsert: true, contentType, cacheControl: '0' })
    if (uploadError) {
      setError(uploadError.message.includes('Bucket not found') ? 'Profile image storage is not set up yet. Run the profile image storage SQL from the Supabase folder first.' : uploadError.message)
      setUploadingAvatar(false)
      return
    }
    const publicUrl = `${supabase.storage.from('profile-images').getPublicUrl(objectPath).data.publicUrl}?v=${Date.now()}`
    const { error: profileError } = await supabase.from('profiles').update({ avatar_url: publicUrl }).eq('id', user.id)
    if (profileError) setError(`Image uploaded, but your profile could not be updated: ${profileError.message}`)
    else { setProfile((current) => ({ ...current, avatar_url: publicUrl })); setMessage('Profile image updated.') }
    setUploadingAvatar(false)
  }

  async function updatePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setMessage('')
    if (password.length < 8) { setError('Use a password with at least 8 characters.'); return }
    if (!supabase) { setError('Connect Supabase before changing your password.'); return }
    setSaving(true)
    const { error: passwordError } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (passwordError) setError(passwordError.message)
    else { setPassword(''); setMessage('Your password has been updated.') }
  }

  async function deactivateAccount() {
    if (!supabase || deactivating) return
    const confirmed = window.confirm('Deactivate your DUYOG account? You will be signed out and cannot sign in again until a platform administrator restores access.')
    if (!confirmed) return
    setDeactivating(true); setError('')
    const { error: deactivateError } = await supabase.functions.invoke('deactivate-account', { body: {} })
    setDeactivating(false)
    if (deactivateError) setError(deactivateError.message)
    else {
      try { await signOut() }
      catch (signOutError) { setError(signOutError instanceof Error ? signOutError.message : 'Account deactivated, but sign out did not finish. Please return to sign in.') }
    }
  }

  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={18} /> Loading your profile…</div>
  return <main className="song-page"><ProfileTopbar current="Profile" /><div className="song-content profile-content"><Link className="song-back" to="/dashboard"><ArrowLeft size={14} /> Workspace</Link><p className="eyebrow"><span className="eyebrow-dot" /> ACCOUNT DETAILS</p><h1>Your profile.</h1><p className="song-subtitle">Manage how your worship team sees you and keep your account details current.</p>{error && <div className="song-error" role="alert">{error}</div>}{message && <div className="profile-success" role="status">{message}</div>}
    <form className="profile-card profile-form" onSubmit={(event) => void saveProfile(event)}><header><span className="profile-avatar">{profile.avatar_url ? <img src={profile.avatar_url} alt="Profile" /> : <UserRound size={22} />}</span><div><h2>Personal information</h2><p>{user?.email}</p></div></header><div className="profile-image-field"><input ref={avatarInputRef} className="profile-image-input" type="file" accept="image/*,.heic,.heif,.avif" onChange={(event) => { void uploadAvatar(event.currentTarget.files?.[0]); event.currentTarget.value = '' }} aria-label="Choose a profile image" /><button type="button" className="button button-secondary" disabled={uploadingAvatar} onClick={() => avatarInputRef.current?.click()}>{uploadingAvatar ? <LoaderCircle className="spin" size={15} /> : <ImagePlus size={15} />} {uploadingAvatar ? 'Uploading image…' : profile.avatar_url ? 'Change profile image' : 'Upload profile image'}</button><small>Choose a photo from your device, including iPhone HEIC/HEIF images.</small></div><label className="editor-field"><span>Full name <b>*</b></span><input required value={profile.full_name} onChange={(event) => setProfile({ ...profile, full_name: event.target.value })} autoComplete="name" /></label><label className="editor-field"><span>Display name <b>*</b></span><input required value={profile.display_name} onChange={(event) => setProfile({ ...profile, display_name: event.target.value })} autoComplete="nickname" /></label><label className="editor-field"><span>Instrument or ministry role</span><select value={profile.instrument_role ?? ''} onChange={(event) => setProfile({ ...profile, instrument_role: event.target.value })}><option value="">Choose a role</option>{instrumentRoles.map((role) => <option key={role}>{role}</option>)}</select></label><label className="editor-field"><span>Phone number</span><input type="tel" value={profile.phone ?? ''} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} autoComplete="tel" /></label><footer><button className="button button-primary" disabled={saving || uploadingAvatar}><Save size={14} /> Save profile</button></footer></form>
    <form className="profile-card profile-password" onSubmit={(event) => void updatePassword(event)}><header><span className="profile-settings-icon"><Settings size={18} /></span><div><h2>Change password</h2><p>Use a password with at least 8 characters.</p></div></header><label className="editor-field"><span>New password</span><input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></label><footer><button className="button button-secondary" disabled={saving}>Update password <ArrowUpRight size={14} /></button></footer></form>
    {user?.app_metadata.platform_role !== 'super_admin' && <section className="profile-card profile-deactivate"><header><span><ShieldAlert size={18} /></span><div><h2>Deactivate account</h2><p>Your DUYOG sign-in will be suspended. A platform administrator can restore access later.</p></div></header><button className="button button-danger" disabled={deactivating} onClick={() => void deactivateAccount()}>{deactivating ? <LoaderCircle className="spin" size={14} /> : null} Deactivate my account</button></section>}
  </div></main>
}

type ActivityItem = { id: string; title: string; detail: string; date: string; to: string; kind: 'song' | 'room' }
type UpcomingService = { id: string; name: string; service_date: string }
type WorkspaceStats = { songs: number; rooms: number; upcoming: UpcomingService[]; recent: ActivityItem[] }

export function DashboardPage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [name, setName] = useState('')
  const [avatarUrl, setAvatarUrl] = useState('')
  const [confirmLogout, setConfirmLogout] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [stats, setStats] = useState<WorkspaceStats>({ songs: 0, rooms: 0, upcoming: [], recent: [] })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase || !user) { setError('Connect Supabase and sign in to load your workspace.'); setLoading(false); return }
      const today = new Date().toISOString().slice(0, 10)
      const [profileResult, songsCount, roomsCount, upcomingRooms, recentSongs, recentRooms] = await Promise.all([
        supabase.from('profiles').select('display_name,full_name,avatar_url').eq('id', user.id).maybeSingle(),
        supabase.from('songs').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).is('deleted_at', null),
        supabase.from('rooms').select('id', { count: 'exact', head: true }).eq('owner_id', user.id).is('archived_at', null),
        supabase.from('rooms').select('id,name,service_date').eq('owner_id', user.id).is('archived_at', null).gte('service_date', today).order('service_date').limit(5),
        supabase.from('songs').select('id,title,artist,updated_at').eq('owner_id', user.id).is('deleted_at', null).order('updated_at', { ascending: false }).limit(4),
        supabase.from('rooms').select('id,name,updated_at,service_date').eq('owner_id', user.id).is('archived_at', null).order('updated_at', { ascending: false }).limit(4),
      ])
      if (!alive) return
      const errors = [profileResult.error, songsCount.error, roomsCount.error, upcomingRooms.error, recentSongs.error, recentRooms.error].filter(Boolean)
      if (errors.length) setError(errors[0]?.message ?? 'Workspace data could not be loaded.')
      const recent: ActivityItem[] = [
        ...(recentSongs.data ?? []).map((item) => ({ id: `song-${item.id}`, title: item.title, detail: item.artist || 'Song library', date: item.updated_at, to: `/songs/${item.id}`, kind: 'song' as const })),
        ...(recentRooms.data ?? []).map((item) => ({ id: `room-${item.id}`, title: item.name, detail: item.service_date ? `Next service ${new Date(`${item.service_date}T12:00:00`).toLocaleDateString()}` : 'Worship room', date: item.updated_at, to: `/rooms/${item.id}`, kind: 'room' as const })),
      ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5)
      setName(profileResult.data?.display_name || profileResult.data?.full_name || user.user_metadata.display_name || user.email?.split('@')[0] || 'there')
      setAvatarUrl(profileResult.data?.avatar_url ?? '')
      setStats({ songs: songsCount.count ?? 0, rooms: roomsCount.count ?? 0, upcoming: (upcomingRooms.data ?? []).filter((room) => room.service_date !== null), recent })
      setLoading(false)
    }
    void load()
    return () => { alive = false }
  }, [user])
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
  const date = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())
  return <main className="dashboard-page"><header className="dashboard-topbar"><Link className="dashboard-brand" to="/" aria-label="DUYOG home"><img src="/icon.svg" alt="" /><span><b>DUYOG</b><small>Worship workspace</small></span></Link><div className="dashboard-topbar-context"><span>YOUR TEAM, IN STEP</span><b>Workspace</b></div><div className="dashboard-account"><Link className="dashboard-user-link" to="/profile" aria-label="Your profile"><span className="dashboard-user-avatar">{avatarUrl ? <img src={avatarUrl} alt="" /> : (name || 'P').trim().charAt(0).toUpperCase()}</span><span className="dashboard-user-copy"><b>{name || 'Profile'}</b><small>Account settings</small></span></Link>{user?.app_metadata.platform_role === 'super_admin' && <Link className="dashboard-admin-link" to="/admin"><ShieldAlert size={14} /> Admin</Link>}<button className="dashboard-signout" onClick={() => { setLogoutError(''); setConfirmLogout(true) }} aria-label="Sign out" title="Sign out"><LogOut size={16} /></button></div></header><div className="dashboard-content"><section className="dashboard-welcome"><div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR WORSHIP WORKSPACE</p><h1>Welcome, {name || 'friend'}.</h1><p>{date} · Prepare your set and bring your team together.</p></div><ButtonLink to="/rooms/create" size="lg"><Radio size={16} /> Create a room</ButtonLink></section>{error && <div className="song-error" role="alert">{error}</div>}
    <div className="dashboard-quick-actions"><ButtonLink to="/songs/create"><Music2 size={16} /> Create a song <ArrowUpRight size={14} /></ButtonLink><ButtonLink to="/scan" variant="secondary"><QrCode size={15} /> Scan an invite <ArrowUpRight size={14} /></ButtonLink><ButtonLink to="/songs" variant="secondary">Song library <ArrowUpRight size={14} /></ButtonLink><ButtonLink to="/organizations" variant="secondary"><Building2 size={15} /> Organizations <ArrowUpRight size={14} /></ButtonLink><ButtonLink to="/settings" variant="ghost"><Guitar size={15} /> Display settings <ArrowUpRight size={14} /></ButtonLink></div>
    <section className="dashboard-stats" aria-label="Workspace statistics"><article><span>SONGS</span><b>{loading ? '—' : stats.songs}</b><small>Your song library</small></article><article><span>ROOMS</span><b>{loading ? '—' : stats.rooms}</b><small>Teams you host</small></article><article><span>UPCOMING SERVICES</span><b>{loading ? '—' : stats.upcoming.length}</b><small>Planned worship dates</small></article></section>
    {stats.upcoming.length > 0 && <section className="dashboard-upcoming"><header><div><p className="eyebrow">LOOKING AHEAD</p><h2>Upcoming services</h2></div><Link to="/rooms">All rooms <ArrowUpRight size={13} /></Link></header>{stats.upcoming.map((service) => <Link className="dashboard-upcoming-row" key={service.id} to={`/rooms/${service.id}`}><span><Radio size={15} /></span><b>{service.name}</b><time>{new Date(`${service.service_date}T12:00:00`).toLocaleDateString(undefined, { dateStyle: 'medium' })}</time><ArrowUpRight size={14} /></Link>)}</section>}
    <section className="dashboard-recent"><header><div><p className="eyebrow">YOUR RECENT WORK</p><h2>Recently updated</h2></div><ButtonLink to="/songs" variant="ghost">Open library <ArrowUpRight size={14} /></ButtonLink></header>{loading ? <div className="song-loading"><LoaderCircle className="spin" size={17} /> Loading workspace…</div> : stats.recent.length ? <ul>{stats.recent.map((item) => <li key={item.id}><span className="recent-kind">{item.kind === 'song' ? <Music2 size={16} /> : <Radio size={16} />}</span><Link to={item.to}><b>{item.title}</b><small>{item.detail}</small></Link><time dateTime={item.date}>{new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' }).format(new Date(item.date))}</time><ArrowUpRight size={14} /></li>)}</ul> : <div className="dashboard-empty"><Music2 size={18} /><span>Your songs and rooms will show here.</span><ButtonLink to="/songs/create" variant="secondary">Create your first song</ButtonLink></div>}</section>
    <footer className="dashboard-footer"><Link to="/profile">Edit profile</Link><Link to="/settings">Personal settings</Link><span>DUYOG · Duyog sa Pagdayeg</span></footer></div>{confirmLogout && <div className="logout-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !loggingOut) setConfirmLogout(false) }}><section className="logout-dialog" role="alertdialog" aria-modal="true" aria-labelledby="logout-dialog-title" aria-describedby="logout-dialog-description" onKeyDown={(event) => { if (event.key === 'Escape' && !loggingOut) setConfirmLogout(false) }}><span className="logout-dialog-icon"><LogOut size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SIGN OUT</p><h2 id="logout-dialog-title">Are you sure you want to logout?</h2><p id="logout-dialog-description">You’ll need to sign in again to return to your worship workspace.</p>{logoutError && <div className="song-error" role="alert">{logoutError}</div>}<div className="logout-dialog-actions"><button className="button button-secondary" autoFocus disabled={loggingOut} onClick={() => setConfirmLogout(false)}>No</button><button className="button button-primary" disabled={loggingOut} onClick={() => void confirmSignOut()}>{loggingOut ? <LoaderCircle className="spin" size={15} /> : null} Yes, log out</button></div></section></div>}</main>
}
