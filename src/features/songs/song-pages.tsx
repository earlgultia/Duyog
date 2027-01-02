import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowUpRight, ChevronDown, ChevronUp, CirclePlus, Copy, Music2, Pencil, Plus, Printer, Search, Star, Trash2, X } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { z } from 'zod'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'
import { ButtonLink } from '../../components/ui/button'
import { ChordProPreview, isChordProValid, keyTransposition, transposeChordPro } from './chordpro'

type SongSummary = { id: string; owner_id: string; organization_id: string | null; title: string; artist: string | null; original_key: string | null; bpm: number | null; genre: string | null; updated_at: string; deleted_at?: string | null }
type SongSection = { id: string; name: string; position: number; chordpro: string }
type SongRecord = SongSummary & { composer: string | null; time_signature: string | null; description: string | null; copyright_info: string | null }
type SectionDraft = { name: string; chordpro: string }
const majorSongKeys = ['C','C#','Db','D','D#','Eb','E','F','F#','Gb','G','G#','Ab','A','A#','Bb','B']
const minorSongKeys = ['Cm','C#m','Dbm','Dm','D#m','Ebm','Em','Fm','F#m','Gbm','Gm','G#m','Abm','Am','A#m','Bbm','Bm']
const songKeyChoices = [...majorSongKeys, ...minorSongKeys]

function normalizeSongKey(key: string) {
  const match = key.trim().match(/^([A-G](?:#|b)?)(?:\s*(major|minor)|m)?$/i)
  if (!match?.[1]) return key.trim()
  const root = match[1][0]?.toUpperCase() + match[1].slice(1)
  const minor = match[2]?.toLowerCase() === 'minor' || /m$/i.test(key.trim())
  return `${root}${minor ? 'm' : ''}`
}

const songSchema = z.object({
  title: z.string().trim().min(1, 'Add a song title.'),
  artist: z.string(), composer: z.string(), originalKey: z.string(),
  bpm: z.string().refine((value) => value === '' || /^\d+$/.test(value), 'BPM must be a whole number.')
    .transform((value) => value === '' ? null : Number(value))
    .refine((value) => value === null || (value >= 1 && value <= 400), 'BPM must be between 1 and 400.'),
  timeSignature: z.string(), genre: z.string(), description: z.string(), copyrightInfo: z.string(),
})

function SongTopbar({ children }: { children: ReactNode }) {
  return <header className="song-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><nav><Link to="/dashboard">Workspace</Link><span>Songs</span></nav><div className="song-topbar-action">{children}</div></header>
}

function SongError({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="song-error" role="alert"><span>{message}</span>{retry && <button onClick={retry}>Try again</button>}</div>
}

function SongLibraryRow({ song, index, favorite, deleted, restoring, savedKey, onRestore }: { song: SongSummary; index: number; favorite: boolean; deleted: boolean; restoring: boolean; savedKey?: string; onRestore: (song: SongSummary) => void }) {
  const hasSavedKey = Boolean(savedKey && savedKey !== song.original_key)
  const contents = <><span className="song-index">{String(index + 1).padStart(2, '0')}</span><span className="song-row-main"><b>{song.title}</b><small>{song.artist || 'Artist not listed'}</small></span><span className="song-row-details"><span title={hasSavedKey ? `Original ${song.original_key || 'key not set'}; saved key ${savedKey}` : song.original_key || 'Key not set'}>{hasSavedKey ? `${song.original_key ?? '?'} / ${savedKey}` : song.original_key || 'Key not set'}</span>{song.bpm && <span>{song.bpm} BPM</span>}{song.genre && <span>{song.genre}</span>}</span>{!deleted && <span className="song-row-favorite-slot">{favorite && <Star className="song-favorite-mark" size={13} fill="currentColor" />}</span>}</>
  return deleted
    ? <article className="song-row song-deleted-row" key={song.id}>{contents}<button className="button button-secondary song-restore-action" disabled={restoring} onClick={() => onRestore(song)}>{restoring ? <LoaderCircle className="spin" size={14} /> : null} Restore</button></article>
    : <Link className="song-row" to={`/songs/${song.id}`} key={song.id}>{contents}<ArrowUpRight className="song-row-arrow" size={17} /></Link>
}

export function SongLibraryPage() {
  const [searchParams] = useSearchParams()
  const { user } = useAuth()
  const [songs, setSongs] = useState<SongSummary[]>([])
  const [savedTransposeKeys, setSavedTransposeKeys] = useState<Record<string, string>>({})
  const [showDeleted, setShowDeleted] = useState(false)
  const [restoringId, setRestoringId] = useState('')
  const [query, setQuery] = useState('')
  const [keyFilter, setKeyFilter] = useState('')
  const [genreFilter, setGenreFilter] = useState('')
  const [libraryScope, setLibraryScope] = useState<'all' | 'personal' | 'organization'>('all')
  const [sortBy, setSortBy] = useState<'updated' | 'title' | 'artist'>('updated')
  const [favoritesOnly, setFavoritesOnly] = useState(searchParams.get('favorites') === '1')
  const [favoriteIds, setFavoriteIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const loadSequence = useRef(0)
  const load = useCallback(async (showLoading = true) => {
    if (!supabase || !user) { setError('Connect Supabase and sign in to load your song library.'); setLoading(false); return }
    const requestId = ++loadSequence.current
    if (showLoading) { setLoading(true); setError('') }
    try {
      const [{ data, error: fetchError }, { data: favoriteData, error: favoriteError }, { data: transposeData, error: transposeError }] = await Promise.all([
        supabase.from('songs').select('id,owner_id,organization_id,title,artist,original_key,bpm,genre,updated_at,deleted_at').order('updated_at', { ascending: false }),
        supabase.from('song_favorites').select('song_id'),
        supabase.from('song_transpositions').select('song_id,target_key').eq('user_id', user.id),
      ])
      if (requestId !== loadSequence.current) return
      if (fetchError) { setError(fetchError.message); return }
      setSongs(data ?? [])
      setFavoriteIds(favoriteError ? [] : (favoriteData ?? []).map((favorite) => favorite.song_id))
      setSavedTransposeKeys(Object.fromEntries((transposeData ?? []).map((preference) => [preference.song_id, preference.target_key])))
      const preferenceTableMissing = transposeError?.code === '42P01' || transposeError?.code === 'PGRST205'
      setError(favoriteError?.message ?? (preferenceTableMissing
        ? 'Song library loaded. Apply migration 202612270049_user_song_transpositions.sql in Supabase to enable saved song keys.'
        : transposeError?.message ?? ''))
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load your song library. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [user])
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
    const channel = client.channel(`song-library:${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'songs' }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'song_favorites', filter: `user_id=eq.${user.id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'song_transpositions', filter: `user_id=eq.${user.id}` }, refresh)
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

  const activeSongs = songs.filter((song) => !song.deleted_at)
  const deletedSongs = songs.filter((song) => Boolean(song.deleted_at))
  const genres = useMemo(() => [...new Set(activeSongs.map((song) => song.genre).filter((genre): genre is string => Boolean(genre)))].sort(), [activeSongs])
  const keys = useMemo(() => [...new Set([...activeSongs.map((song) => song.original_key), ...Object.values(savedTransposeKeys)].filter((key): key is string => Boolean(key)))].sort(), [activeSongs, savedTransposeKeys])
  const visibleSongs = songs.filter((song) => {
    const normalized = query.trim().toLowerCase()
    return Boolean(song.deleted_at) === showDeleted && (!normalized || `${song.title} ${song.artist ?? ''}`.toLowerCase().includes(normalized)) && (libraryScope === 'all' || (libraryScope === 'personal' ? !song.organization_id : Boolean(song.organization_id))) && (showDeleted || !keyFilter || song.original_key === keyFilter || savedTransposeKeys[song.id] === keyFilter) && (showDeleted || !genreFilter || song.genre === genreFilter) && (showDeleted || !favoritesOnly || favoriteIds.includes(song.id))
  }).sort((first, second) => {
    if (sortBy === 'title') return first.title.localeCompare(second.title, undefined, { sensitivity: 'base' })
    if (sortBy === 'artist') return (first.artist || '\uffff').localeCompare(second.artist || '\uffff', undefined, { sensitivity: 'base' })
    return second.updated_at.localeCompare(first.updated_at)
  })

  async function restoreSong(song: SongSummary) {
    if (!supabase || restoringId) return
    setRestoringId(song.id); setError('')
    try {
      const { error: restoreError } = await supabase.from('songs').update({ deleted_at: null }).eq('id', song.id).not('deleted_at', 'is', null)
      if (restoreError) setError(restoreError.message)
      else setSongs((current) => current.map((item) => item.id === song.id ? { ...item, deleted_at: null } : item))
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : 'Could not restore this song. Check your connection and try again.')
    } finally {
      setRestoringId('')
    }
  }

  return <main className="song-page"><SongTopbar><ButtonLink to="/songs/create" size="default"><Plus size={15} /> New song</ButtonLink></SongTopbar><div className="song-content"><div className="song-heading-row"><div><p className="eyebrow"><span className="eyebrow-dot" /> YOUR SONGBOOK</p><h1>Song library</h1><p className="song-subtitle">Keep your lyrics and chords ready for the next set.</p></div><ButtonLink to="/songs/create" size="lg"><CirclePlus size={17} /> Add a song</ButtonLink></div>
    <div className="song-library-tabs" role="tablist" aria-label="Song library view"><button role="tab" aria-selected={!showDeleted} className={!showDeleted ? 'active' : ''} onClick={() => setShowDeleted(false)}>Songs <span>{activeSongs.length}</span></button><button role="tab" aria-selected={showDeleted} className={showDeleted ? 'active' : ''} onClick={() => { setShowDeleted(true); setFavoritesOnly(false) }}>Recently deleted <span>{deletedSongs.length}</span></button></div>
    <div className="song-toolbar"><label className="song-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search title or artist" aria-label="Search songs" /></label><label className="filter-select"><span>Key</span><select value={keyFilter} onChange={(event) => setKeyFilter(event.target.value)}><option value="">All keys</option>{keys.map((key) => <option key={key}>{key}</option>)}</select><ChevronDown size={14} /></label><label className="filter-select"><span>Genre</span><select value={genreFilter} onChange={(event) => setGenreFilter(event.target.value)}><option value="">All genres</option>{genres.map((genre) => <option key={genre}>{genre}</option>)}</select><ChevronDown size={14} /></label><button type="button" className={`favorites-filter ${favoritesOnly ? 'active' : ''}`} onClick={() => setFavoritesOnly(!favoritesOnly)}><Star size={13} fill={favoritesOnly ? 'currentColor' : 'none'} /> Favorites</button><span className="song-count">{loading ? 'Loading…' : `${visibleSongs.length} ${visibleSongs.length === 1 ? 'song' : 'songs'}`}</span></div>
    <div className="song-library-sort-row"><label className="song-sort-control"><span>Library</span><select value={libraryScope} onChange={(event) => setLibraryScope(event.target.value as 'all' | 'personal' | 'organization')}><option value="all">All songs</option><option value="personal">Personal songs</option><option value="organization">Organization songs</option></select><ChevronDown size={13} /></label><label className="song-sort-control"><span>Sort by</span><select value={sortBy} onChange={(event) => setSortBy(event.target.value as 'updated' | 'title' | 'artist')}><option value="updated">Recently updated</option><option value="title">Title A–Z</option><option value="artist">Artist A–Z</option></select><ChevronDown size={13} /></label></div>
    {error && <SongError message={error} retry={() => void load()} />}
     {loading ? <div className="song-loading"><LoaderCircle className="spin" size={19} /> Loading your library…</div> : visibleSongs.length ? <div className="song-list">{visibleSongs.map((song, index) => <SongLibraryRow song={song} index={index} favorite={favoriteIds.includes(song.id)} deleted={showDeleted} restoring={restoringId === song.id} savedKey={savedTransposeKeys[song.id]} onRestore={restoreSong} key={song.id} />)}</div> : <div className="song-empty"><span className="empty-icon"><Music2 size={21} /></span><h2>{showDeleted ? 'No recently deleted songs.' : activeSongs.length ? 'No songs match those filters.' : 'Your songbook starts here.'}</h2><p>{showDeleted ? 'Songs you remove stay here so you can restore them later.' : activeSongs.length ? 'Try a different title, key, or genre.' : 'Add a song with its sections and ChordPro lyrics.'}</p>{showDeleted ? null : activeSongs.length ? <button className="button button-secondary" onClick={() => { setQuery(''); setKeyFilter(''); setGenreFilter(''); setFavoritesOnly(false); setLibraryScope('all'); setSortBy('updated') }}>Clear filters</button> : <ButtonLink to="/songs/create"><Plus size={15} /> Create your first song</ButtonLink>}</div>}</div></main>
}

export function SongEditorPage() {
  const { id } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user, loading: authLoading } = useAuth()
  const requestedReturnRoomId = searchParams.get('returnRoomId')
  const returnRoomId = requestedReturnRoomId && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestedReturnRoomId) ? requestedReturnRoomId : null
  const editorCancelPath = returnRoomId ? `/rooms/${returnRoomId}/playlist` : id ? `/songs/${id}` : '/songs'
  const [organizationId, setOrganizationId] = useState(searchParams.get('organizationId'))
  const [values, setValues] = useState({ title: '', artist: '', composer: '', originalKey: '', bpm: '', timeSignature: '', genre: '', description: '', copyrightInfo: '' })
  const [sections, setSections] = useState<SectionDraft[]>([{ name: 'Verse 1', chordpro: '' }])
  const [loading, setLoading] = useState(Boolean(id))
  const [saving, setSaving] = useState(false)
  const [draftReady, setDraftReady] = useState(false)
  const [draftSaved, setDraftSaved] = useState(false)
  const [draftSaveFailed, setDraftSaveFailed] = useState(false)
  const [error, setError] = useState('')
  const [showPreview, setShowPreview] = useState(true)
  const [sectionToDelete, setSectionToDelete] = useState<number | null>(null)
  const dragIndex = useRef<number | null>(null)
  const draftSnapshot = useRef({ values, sections, organizationId, activeSectionIndex: 0 })
  draftSnapshot.current = { ...draftSnapshot.current, values, sections, organizationId }

  function keepSectionVisible(index: number) {
    window.setTimeout(() => {
      document.querySelectorAll('.song-editor-form .section-editor-card')[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 120)
  }

  const draftScope = id ? id : `new:${returnRoomId ?? 'library'}:${organizationId ?? 'personal'}`
  const draftKey = user ? `praisely:song-draft:${user.id}:${draftScope}` : null
  const sessionDraftKey = user ? `praisely:song-draft-session:${user.id}:${draftScope}` : null
  const priorDraftKey = user ? `praisely:song-draft:${user.id}:${id ?? 'new'}` : null
  const priorSessionDraftKey = user ? `praisely:song-draft-session:${user.id}:${id ?? 'new'}` : null
  const legacyDraftKey = user ? `duyog:song-draft:${user.id}:${id ?? 'new'}` : null
  function getLatestDraftRaw() {
    const candidates: string[] = []
    const stores = [['local', draftKey], ['session', sessionDraftKey], ['local', priorDraftKey], ['session', priorSessionDraftKey], ['local', legacyDraftKey]] as const
    for (const [store, key] of stores) {
      if (!key) continue
      try {
        const storage = store === 'local' ? window.localStorage : window.sessionStorage
        const candidate = storage.getItem(key)
        if (candidate) candidates.push(candidate)
      } catch { /* One unavailable store should not block the other draft copy. */ }
    }
    return candidates.sort((left, right) => {
      const timestamp = (raw: string) => {
        try { return Number((JSON.parse(raw) as { savedAt?: unknown }).savedAt) || 0 } catch { return 0 }
      }
      return timestamp(right) - timestamp(left)
    })[0] ?? null
  }
  function persistDraftNow(snapshot = draftSnapshot.current) {
    if (authLoading || loading || !user || !draftKey || !draftReady) return
    const hasContent = Object.values(snapshot.values).some(Boolean) || snapshot.sections.length > 1 || snapshot.sections.some((section) => section.chordpro.trim() || (section.name.trim() && section.name !== 'Verse 1'))
    if (hasContent) {
      const rawDraft = JSON.stringify({ ...snapshot, savedAt: Date.now() })
      let saved = false
      for (const [store, key] of [['local', draftKey], ['session', sessionDraftKey]] as const) {
        if (!key) continue
        try {
          const storage = store === 'local' ? window.localStorage : window.sessionStorage
          storage.setItem(key, rawDraft)
          saved = true
        } catch { /* Keep trying the second device-side store. */ }
      }
      setDraftSaved(saved)
      setDraftSaveFailed(!saved)
    } else {
      for (const [store, key] of [['local', draftKey], ['session', sessionDraftKey]] as const) {
        if (!key) continue
        try {
          const storage = store === 'local' ? window.localStorage : window.sessionStorage
          storage.removeItem(key)
        } catch { /* Draft cleanup is best effort. */ }
      }
      setDraftSaved(false)
      setDraftSaveFailed(false)
    }
  }
  function updateSections(update: (current: SectionDraft[]) => SectionDraft[]) {
    const currentSections = draftSnapshot.current.sections
    const nextSections = update(currentSections)
    const addedSection = nextSections.length > currentSections.length
    const activeSectionIndex = addedSection ? nextSections.length - 1 : Math.min(draftSnapshot.current.activeSectionIndex, nextSections.length - 1)
    draftSnapshot.current = { ...draftSnapshot.current, sections: nextSections, activeSectionIndex }
    setSections(nextSections)
    persistDraftNow(draftSnapshot.current)
    if (addedSection) keepSectionVisible(activeSectionIndex)
  }
  function captureSectionInput(form: HTMLFormElement) {
    const nextSections = Array.from(form.querySelectorAll<HTMLElement>('.section-editor-card')).map((card, index) => ({
      name: card.querySelector<HTMLInputElement>('.section-editor-header input')?.value ?? `Section ${index + 1}`,
      chordpro: card.querySelector<HTMLTextAreaElement>('.lyrics-field textarea')?.value ?? '',
    }))
    if (!nextSections.length) return
    const activeSectionIndex = Array.from(form.querySelectorAll('.section-editor-card')).findIndex((card) => card.contains(document.activeElement))
    const nextSnapshot = { ...draftSnapshot.current, sections: nextSections, activeSectionIndex: activeSectionIndex >= 0 ? activeSectionIndex : draftSnapshot.current.activeSectionIndex }
    draftSnapshot.current = nextSnapshot
    persistDraftNow(nextSnapshot)
  }
  function flushVisibleEditor() {
    const form = document.querySelector<HTMLFormElement>('.song-editor-form')
    if (form) captureSectionInput(form)
    else persistDraftNow(draftSnapshot.current)
  }
  useEffect(() => {
    const captureInput = (event: Event) => {
      const target = event.target
      if (!(target instanceof Element) || !target.closest('.section-editor-card')) return
      const form = target.closest<HTMLFormElement>('.song-editor-form')
      if (form) captureSectionInput(form)
    }
    document.addEventListener('input', captureInput, true)
    return () => document.removeEventListener('input', captureInput, true)
  }, [draftReady, draftKey, authLoading, loading, user])
  useEffect(() => {
    if (authLoading || (id && loading)) return
    if (!user || !draftKey) { setDraftReady(true); return }
    try {
      const rawDraft = getLatestDraftRaw()
      if (rawDraft) {
        const draft = JSON.parse(rawDraft) as { values?: Record<string, unknown>; sections?: unknown; organizationId?: unknown; activeSectionIndex?: unknown }
        if (draft.values && typeof draft.values === 'object' && Array.isArray(draft.sections)) {
          const restoredValues = { ...draftSnapshot.current.values, ...draft.values } as typeof values
          const restoredSections = draft.sections.filter((section): section is SectionDraft => Boolean(section && typeof section === 'object' && 'name' in section && typeof section.name === 'string' && 'chordpro' in section && typeof section.chordpro === 'string'))
          const restoredOrganizationId = typeof draft.organizationId === 'string' ? draft.organizationId : draftSnapshot.current.organizationId
          const activeSectionIndex = restoredSections.length && typeof draft.activeSectionIndex === 'number'
            ? Math.max(0, Math.min(restoredSections.length - 1, draft.activeSectionIndex))
            : Math.max(0, restoredSections.length - 1)
          if (restoredSections.length) {
            draftSnapshot.current = { values: restoredValues, sections: restoredSections, organizationId: restoredOrganizationId, activeSectionIndex }
            setSections(restoredSections)
            window.setTimeout(() => keepSectionVisible(activeSectionIndex), 0)
          }
          setValues(restoredValues)
          setOrganizationId(restoredOrganizationId)
          setDraftSaved(true)
          setDraftSaveFailed(false)
          try { window.localStorage.setItem(draftKey, rawDraft) } catch { /* Session copy remains available. */ }
          try { if (sessionDraftKey) window.sessionStorage.setItem(sessionDraftKey, rawDraft) } catch { /* Local copy remains available. */ }
          if (priorDraftKey && priorDraftKey !== draftKey) window.localStorage.removeItem(priorDraftKey)
          if (priorSessionDraftKey && priorSessionDraftKey !== sessionDraftKey) window.sessionStorage.removeItem(priorSessionDraftKey)
          if (legacyDraftKey) window.localStorage.removeItem(legacyDraftKey)
        }
      }
    } catch {
      try {
        window.localStorage.removeItem(draftKey)
        if (legacyDraftKey) window.localStorage.removeItem(legacyDraftKey)
      } catch { /* Storage may be disabled by the browser. */ }
    }
    setDraftReady(true)
  }, [authLoading, draftKey, id, legacyDraftKey, loading, priorDraftKey, priorSessionDraftKey, sessionDraftKey, user])

  useEffect(() => {
    if (authLoading || loading || !user || !draftKey || !draftReady) return
    const restoreLatestDraft = () => {
      try {
        const rawDraft = getLatestDraftRaw()
        if (!rawDraft) return
        const draft = JSON.parse(rawDraft) as { values?: Record<string, unknown>; sections?: unknown; organizationId?: unknown }
        if (!draft.values || typeof draft.values !== 'object' || !Array.isArray(draft.sections)) return
        const restoredValues = { ...draftSnapshot.current.values, ...draft.values } as typeof values
        const restoredSections = draft.sections.filter((section): section is SectionDraft => Boolean(section && typeof section === 'object' && 'name' in section && typeof section.name === 'string' && 'chordpro' in section && typeof section.chordpro === 'string'))
        if (!restoredSections.length) return
        const restoredOrganizationId = typeof draft.organizationId === 'string' ? draft.organizationId : draftSnapshot.current.organizationId
        const savedSectionIndex = (draft as { activeSectionIndex?: unknown }).activeSectionIndex
        const activeSectionIndex = typeof savedSectionIndex === 'number' ? Math.max(0, Math.min(restoredSections.length - 1, savedSectionIndex)) : restoredSections.length - 1
        draftSnapshot.current = { values: restoredValues, sections: restoredSections, organizationId: restoredOrganizationId, activeSectionIndex }
        setValues(restoredValues)
        setSections(restoredSections)
        setOrganizationId(restoredOrganizationId)
        setDraftSaved(true)
        setDraftSaveFailed(false)
        keepSectionVisible(activeSectionIndex)
      } catch {
        // Keep the current editor state if local storage is temporarily unavailable.
      }
    }
    const restoreWhenVisible = () => { if (document.visibilityState === 'visible') restoreLatestDraft() }
    window.addEventListener('focus', restoreLatestDraft)
    window.addEventListener('pageshow', restoreLatestDraft)
    document.addEventListener('visibilitychange', restoreWhenVisible)
    return () => {
      window.removeEventListener('focus', restoreLatestDraft)
      window.removeEventListener('pageshow', restoreLatestDraft)
      document.removeEventListener('visibilitychange', restoreWhenVisible)
    }
  }, [authLoading, draftKey, draftReady, loading, sessionDraftKey, user])

  useEffect(() => {
    if (authLoading || loading || !user || !draftKey || !draftReady) return
    const flushDraft = () => flushVisibleEditor()
    const timeout = window.setTimeout(flushDraft, 80)
    const flushWhenLeaving = () => {
      window.clearTimeout(timeout)
      flushDraft()
    }
    const flushWhenHidden = () => { if (document.visibilityState === 'hidden') flushDraft() }
    window.addEventListener('pagehide', flushWhenLeaving)
    window.addEventListener('beforeunload', flushWhenLeaving)
    window.addEventListener('freeze', flushDraft)
    window.addEventListener('blur', flushDraft)
    document.addEventListener('visibilitychange', flushWhenHidden)
    return () => {
      window.clearTimeout(timeout)
      window.removeEventListener('pagehide', flushWhenLeaving)
      window.removeEventListener('beforeunload', flushWhenLeaving)
      window.removeEventListener('freeze', flushDraft)
      window.removeEventListener('blur', flushDraft)
      document.removeEventListener('visibilitychange', flushWhenHidden)
    }
  }, [authLoading, draftKey, draftReady, id, loading, organizationId, sections, user, values])

  useEffect(() => {
    if (!id) return
    let alive = true
    async function loadSong() {
      if (!supabase || !user) { setError('Connect Supabase and sign in to edit a song.'); setLoading(false); return }
      try {
        const [{ data: song, error: songError }, { data: songSections, error: sectionsError }] = await Promise.all([
          supabase.from('songs').select('owner_id,organization_id,title,artist,composer,original_key,bpm,time_signature,genre,description,copyright_info').eq('id', id).is('deleted_at', null).single(),
          supabase.from('song_sections').select('name,position,chordpro').eq('song_id', id).order('position'),
        ])
        if (!alive) return
        if (songError || sectionsError || !song) setError(songError?.message ?? sectionsError?.message ?? 'Song could not be loaded.')
        else {
          setOrganizationId(song.organization_id)
          const { data: membership, error: membershipError } = song.organization_id ? await supabase.from('organization_members').select('role').eq('organization_id', song.organization_id).eq('user_id', user.id).maybeSingle() : { data: null, error: null }
          if (!alive) return
          if (membershipError) setError(membershipError.message)
          else if (song.owner_id !== user.id && !['owner','admin','music_director'].includes(membership?.role ?? '')) setError('Only the song owner or an organization manager can edit this song.')
          else {
            setValues({ title: song.title, artist: song.artist ?? '', composer: song.composer ?? '', originalKey: normalizeSongKey(song.original_key ?? ''), bpm: song.bpm ? String(song.bpm) : '', timeSignature: song.time_signature ?? '', genre: song.genre ?? '', description: song.description ?? '', copyrightInfo: song.copyright_info ?? '' })
            setSections((songSections ?? []).map((section) => ({ name: section.name, chordpro: section.chordpro })))
          }
        }
      } catch (loadError) {
        if (alive) setError(loadError instanceof Error ? loadError.message : 'Could not load this song. Check your connection and try again.')
      } finally {
        if (alive) setLoading(false)
      }
    }
    void loadSong()
    return () => { alive = false }
  }, [id, user])

  function change(field: keyof typeof values, value: string) {
    const nextValues = { ...draftSnapshot.current.values, [field]: value }
    draftSnapshot.current = { ...draftSnapshot.current, values: nextValues }
    setValues(nextValues)
    persistDraftNow(draftSnapshot.current)
  }
  function changeSongKey(nextKey: string) {
    const semitones = values.originalKey ? keyTransposition(values.originalKey, nextKey) : null
    if (semitones !== null && values.originalKey !== nextKey) {
      const preferFlats = nextKey.includes('b')
      updateSections((current) => current.map((section) => ({ ...section, chordpro: transposeChordPro(section.chordpro, semitones, preferFlats) })))
    }
    change('originalKey', nextKey)
  }
  function changeSection(index: number, field: keyof SectionDraft, value: string) { updateSections((current) => current.map((section, i) => i === index ? { ...section, [field]: value } : section)) }
  function moveSection(index: number, direction: -1 | 1) { updateSections((current) => { const target = index + direction; if (target < 0 || target >= current.length) return current; const next = [...current]; [next[index], next[target]] = [next[target]!, next[index]!]; return next }) }
  function confirmRemoveSection() {
    if (sectionToDelete === null) return
    updateSections((current) => current.filter((_, index) => index !== sectionToDelete))
    setSectionToDelete(null)
  }
  function dropSection(target: number) {
    const source = dragIndex.current
    dragIndex.current = null
    if (source === null || source === target) return
    updateSections((current) => { const next = [...current]; const [section] = next.splice(source, 1); if (section) next.splice(target, 0, section); return next })
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('')
    const parsed = songSchema.safeParse(values)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check the song details.'); return }
    const malformedSection = sections.find((section) => !isChordProValid(section.chordpro))
    if (malformedSection) { setError(`Check the chord brackets in “${malformedSection.name || 'unnamed section'}”.`); return }
    if (!supabase || !user) { setError('Connect Supabase and sign in before saving.'); return }
    setSaving(true)
    try {
      const { data, error: saveError } = await supabase.rpc('save_song_with_sections', {
        p_song_id: id ?? null,
        p_title: parsed.data.title,
        p_artist: parsed.data.artist,
        p_composer: parsed.data.composer,
        p_original_key: parsed.data.originalKey,
        p_bpm: parsed.data.bpm,
        p_time_signature: parsed.data.timeSignature,
        p_genre: parsed.data.genre,
        p_description: parsed.data.description,
        p_copyright_info: parsed.data.copyrightInfo,
        p_sections: sections,
        p_organization_id: organizationId,
      })
      if (saveError) { setError(saveError.message); return }
      if (!data) { setError('The song could not be opened after saving. Your draft is still available.'); return }
      if (draftKey) { try { window.localStorage.removeItem(draftKey) } catch { /* The database save already succeeded. */ } }
      if (sessionDraftKey) { try { window.sessionStorage.removeItem(sessionDraftKey) } catch { /* The database save already succeeded. */ } }
      navigate(returnRoomId ? `/rooms/${returnRoomId}/playlist?${id ? 'refreshSong' : 'newSong'}=${encodeURIComponent(String(data))}` : `/songs/${data}`, { replace: true })
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save this song. Your draft is still available.')
    } finally {
      setSaving(false)
    }
  }

  if (loading || authLoading || (user && !draftReady)) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Loading song…</div>
  if (id && error) return <main className="song-page"><SongTopbar>{null}</SongTopbar><div className="song-content"><SongError message={error} /><ButtonLink to={`/songs/${id}`} variant="secondary">Back to song</ButtonLink></div></main>
  return <main className="song-page"><SongTopbar><Link className="topbar-cancel" to={editorCancelPath}>{returnRoomId ? 'Back to playlist' : 'Cancel'}</Link></SongTopbar><div className="song-content editor-content"><Link className="song-back" to={editorCancelPath}><ArrowLeft size={14} /> {returnRoomId ? 'Back to playlist' : id ? 'Back to song' : 'Song library'}</Link><div className="editor-title-row"><div><p className="eyebrow"><span className="eyebrow-dot" /> SONG EDITOR</p><h1>{id ? 'Edit song' : 'Add a song'}</h1><p className="song-subtitle">Keep the words and changes organized for your team.</p></div><button className="button button-secondary preview-toggle" type="button" onClick={() => setShowPreview(!showPreview)}>{showPreview ? 'Hide preview' : 'Show preview'}</button></div>
    <form className="song-editor-form" onSubmit={save} noValidate><section className="editor-panel"><div className="panel-heading"><div><span className="panel-step">01</span><h2>Song details</h2></div><span>About this song</span></div><div className="editor-fields"><label className="editor-field field-wide"><span>Song title <b>*</b></span><input value={values.title} onChange={(event) => change('title', event.target.value)} placeholder="e.g. Song title" /></label><label className="editor-field"><span>Artist</span><input value={values.artist} onChange={(event) => change('artist', event.target.value)} placeholder="Artist or group" /></label><label className="editor-field"><span>Composer</span><input value={values.composer} onChange={(event) => change('composer', event.target.value)} placeholder="Songwriter" /></label><label className="editor-field song-key-field"><span>Song key</span><select value={values.originalKey} onChange={(event) => changeSongKey(event.target.value)}><option value="">Select key</option>{values.originalKey && !songKeyChoices.includes(values.originalKey) && <option value={values.originalKey}>{values.originalKey}</option>}<optgroup label="Major">{majorSongKeys.map((key) => <option key={key} value={key}>{key}</option>)}</optgroup><optgroup label="Minor">{minorSongKeys.map((key) => <option key={key} value={key}>{key}</option>)}</optgroup></select><small>{values.originalKey ? 'Choose a new key to transpose chords in every section.' : 'Set the current key first; later key changes transpose every section.'}</small></label><label className="editor-field"><span>Tempo (BPM)</span><input type="number" min="1" max="400" value={values.bpm} onChange={(event) => change('bpm', event.target.value)} placeholder="e.g. 72" /></label><label className="editor-field"><span>Time signature</span><input value={values.timeSignature} onChange={(event) => change('timeSignature', event.target.value)} placeholder="4/4" /></label><label className="editor-field"><span>Genre</span><input value={values.genre} onChange={(event) => change('genre', event.target.value)} placeholder="Worship, praise…" /></label><label className="editor-field field-wide"><span>Description</span><textarea rows={2} value={values.description} onChange={(event) => change('description', event.target.value)} placeholder="Optional notes about this arrangement" /></label><label className="editor-field field-wide"><span>Copyright information</span><input value={values.copyrightInfo} onChange={(event) => change('copyrightInfo', event.target.value)} placeholder="Copyright owner or license details" /></label></div></section>
    <section className="editor-panel"><div className="panel-heading"><div><span className="panel-step">02</span><h2>Song sections</h2></div><button type="button" className="section-add" onClick={() => updateSections((current) => [...current, { name: `Section ${current.length + 1}`, chordpro: '' }])}><Plus size={14} /> Add section</button></div><p className="panel-help">Add lyrics and chords with ChordPro notation, like <code>[G]Amazing grace</code>. Sections become individual slides later.</p><div className="section-editor-list">{sections.map((section, index) => <article className="section-editor-card" key={index} draggable onDragStart={() => { dragIndex.current = index }} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); dropSection(index) }}><div className="section-editor-header"><span className="section-number">{String(index + 1).padStart(2, '0')}</span><input aria-label={`Section ${index + 1} name`} value={section.name} onChange={(event) => changeSection(index, 'name', event.target.value)} /><div className="section-order"><button type="button" aria-label="Move section up" disabled={index === 0} onClick={() => moveSection(index, -1)}><ChevronUp size={15} /></button><button type="button" aria-label="Move section down" disabled={index === sections.length - 1} onClick={() => moveSection(index, 1)}><ChevronDown size={15} /></button></div><button type="button" className="icon-action" aria-label="Duplicate section" onClick={() => updateSections((current) => [...current.slice(0, index + 1), { ...current[index]! }, ...current.slice(index + 1)])}><Copy size={14} /></button><button type="button" className="icon-action danger-action" aria-label="Delete section" disabled={sections.length === 1} onClick={() => setSectionToDelete(index)}><Trash2 size={14} /></button></div><div className={`section-editor-body ${showPreview ? '' : 'no-preview'}`}><label className="editor-field lyrics-field"><span>Lyrics + chords</span><textarea rows={5} value={section.chordpro} onChange={(event) => changeSection(index, 'chordpro', event.target.value)} placeholder={'[G]Amazing grace how [D]sweet the sound\nThat [G]saved a wretch like [C]me'} /></label>{showPreview && <div className="section-preview"><span className="preview-label">PREVIEW</span>{section.chordpro ? <ChordProPreview text={section.chordpro} /> : <p className="preview-empty">Your section preview will show here.</p>}</div>}</div></article>)}</div></section>
    {error && <SongError message={error} />}<div className="editor-footer"><span role={draftSaveFailed ? 'alert' : undefined} className={draftSaveFailed ? 'draft-save-warning' : undefined}>{draftSaveFailed ? 'Draft could not be saved on this device. Keep Praisely open or copy your work before leaving.' : draftSaved ? 'Draft saved on this device. Tap Save song to publish these changes.' : 'Draft autosaves on this device while you work.'}</span><div><Link className="topbar-cancel" to={editorCancelPath}>{returnRoomId ? 'Back to playlist' : 'Cancel'}</Link><button className="button button-primary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={16} /> : null} Save song <ArrowUpRight size={15} /></button></div></div></form>{sectionToDelete !== null && <SongSectionRemovalDialog section={sections[sectionToDelete]!} onCancel={() => setSectionToDelete(null)} onConfirm={confirmRemoveSection} />}</div></main>
}

function SongSectionRemovalDialog({ section, onCancel, onConfirm }: { section: SectionDraft; onCancel: () => void; onConfirm: () => void }) {
  const title = section.name.trim() || 'Unnamed section'
  const hasLyricsOrChords = Boolean(section.chordpro.trim())
  return createPortal(
    <div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel() }}>
      <section className="org-member-confirm song-section-remove-dialog" role="dialog" aria-modal="true" aria-labelledby="song-section-remove-title">
        <button type="button" className="org-delete-close" onClick={onCancel} aria-label="Close section removal confirmation"><X size={17} /></button>
        <span className="org-member-confirm-icon"><Trash2 size={18} /></span>
        <p className="eyebrow"><span className="eyebrow-dot" /> SONG EDITOR</p>
        <h2 id="song-section-remove-title">Remove this section?</h2>
        <p><strong>{title}</strong>{hasLyricsOrChords ? ' and its lyrics and chords will be removed from your draft.' : ' will be removed from your draft.'} The change takes effect in your song when you save.</p>
        <div className="org-member-confirm-actions">
          <button type="button" className="button button-secondary" onClick={onCancel}>Keep section</button>
          <button type="button" className="button button-danger" onClick={onConfirm}><Trash2 size={14} /> Remove section</button>
        </div>
      </section>
    </div>,
    document.body,
  )
}

export function SongDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [song, setSong] = useState<SongRecord | null>(null)
  const [sections, setSections] = useState<SongSection[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showChords, setShowChords] = useState(true)
  const [transposeKey, setTransposeKey] = useState('')
  const [savedTransposeKey, setSavedTransposeKey] = useState('')
  const [savingTranspose, setSavingTranspose] = useState(false)
  const [transposeMessage, setTransposeMessage] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [duplicating, setDuplicating] = useState(false)
  const [isFavorite, setIsFavorite] = useState(false)
  const [canEdit, setCanEdit] = useState(false)
  const [favoritePending, setFavoritePending] = useState(false)
  const { user } = useAuth()
  const loadSequence = useRef(0)
  const loadedTransposeSongId = useRef('')
  const savedTransposeKeyRef = useRef('')
  const transposeKeyRef = useRef('')
  const load = useCallback(async (showLoading = true) => {
    const requestId = ++loadSequence.current
    if (!supabase) { setError('Connect Supabase to open this song.'); setLoading(false); return }
    if (showLoading) { setLoading(true); setError('') }
    try {
      const [{ data, error: songError }, { data: sectionData, error: sectionError }, { data: favorite, error: favoriteError }, { data: transposePreference, error: transposeError }] = await Promise.all([
        supabase.from('songs').select('id,owner_id,organization_id,title,artist,composer,original_key,bpm,genre,updated_at,time_signature,description,copyright_info').eq('id', id).is('deleted_at', null).single(),
        supabase.from('song_sections').select('id,name,position,chordpro').eq('song_id', id).order('position'),
        supabase.from('song_favorites').select('song_id').eq('song_id', id).maybeSingle(),
        supabase.from('song_transpositions').select('target_key').eq('song_id', id).maybeSingle(),
      ])
      if (requestId !== loadSequence.current) return
      if (songError || sectionError || !data) { setError(songError?.message ?? sectionError?.message ?? 'Song could not be found.'); return }
      setSong(data); setSections(sectionData ?? []); setIsFavorite(Boolean(favorite))
      const previousPreferredKey = loadedTransposeSongId.current === data.id ? savedTransposeKeyRef.current : ''
      const preferredKey = transposeError ? previousPreferredKey : transposePreference?.target_key ? normalizeSongKey(transposePreference.target_key) : ''
      const baseKey = data.original_key ? normalizeSongKey(data.original_key) : ''
      if (loadedTransposeSongId.current !== data.id) {
        loadedTransposeSongId.current = data.id
        savedTransposeKeyRef.current = preferredKey
        transposeKeyRef.current = preferredKey || baseKey
        setSavedTransposeKey(preferredKey)
        setTransposeKey(preferredKey || baseKey)
      } else if (savedTransposeKeyRef.current !== preferredKey) {
        const wasFollowingSavedKey = transposeKeyRef.current === (savedTransposeKeyRef.current || baseKey)
        savedTransposeKeyRef.current = preferredKey
        setSavedTransposeKey(preferredKey)
        if (wasFollowingSavedKey) {
          transposeKeyRef.current = preferredKey || baseKey
          setTransposeKey(preferredKey || baseKey)
        }
      }
      const preferenceTableMissing = transposeError?.code === '42P01' || transposeError?.code === 'PGRST205'
      setTransposeMessage(transposeError
        ? preferenceTableMissing ? 'Saved key preferences need migration 202612270049_user_song_transpositions.sql in Supabase.' : `Could not load your saved key preference: ${transposeError.message}`
        : '')
      const { data: membership, error: membershipError } = data.organization_id && user ? await supabase.from('organization_members').select('role').eq('organization_id', data.organization_id).eq('user_id', user.id).maybeSingle() : { data: null, error: null }
      if (requestId !== loadSequence.current) return
      setCanEdit(data.owner_id === user?.id || ['owner','admin','music_director'].includes(membership?.role ?? ''))
      setError(membershipError?.message ?? favoriteError?.message ?? '')
    } catch (loadError) {
      if (requestId === loadSequence.current) setError(loadError instanceof Error ? loadError.message : 'Could not load this song. Check your connection and try again.')
    } finally {
      if (requestId === loadSequence.current) setLoading(false)
    }
  }, [id, user])
  useEffect(() => { void load(true) }, [load])
  useEffect(() => {
    if (!supabase || !id || !user?.id) return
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
    const channel = client.channel(`song-detail:${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'songs', filter: `id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'song_sections', filter: `song_id=eq.${id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'song_favorites', filter: `user_id=eq.${user?.id}` }, refresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'song_transpositions', filter: `user_id=eq.${user?.id}` }, refresh)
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
  }, [id, load, user?.id])
  useEffect(() => { transposeKeyRef.current = transposeKey }, [transposeKey])

  async function deleteSong() {
    if (!supabase || !song || !isOwner || deleting) return
    setError('')
    setConfirmDelete(true)
  }

  async function confirmDeleteSong() {
    if (!supabase || !song || !isOwner || deleting) return
    setDeleting(true); setError('')
    try {
      const { data, error: deleteError } = await supabase.from('songs').update({ deleted_at: new Date().toISOString() }).eq('id', song.id).is('deleted_at', null).select('id').maybeSingle()
      if (deleteError) setError(deleteError.message)
      else if (!data) setError('This song has already moved out of your active library. Refresh to check its current status.')
      else { setConfirmDelete(false); navigate('/songs') }
    } catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : 'Could not move this song out of your library.') }
    finally { setDeleting(false) }
  }

  async function toggleFavorite() {
    if (!supabase || !user || !song || favoritePending) return
    setFavoritePending(true)
    setError('')
    try {
      const result = isFavorite
        ? await supabase.from('song_favorites').delete().eq('user_id', user.id).eq('song_id', song.id)
        : await supabase.from('song_favorites').insert({ user_id: user.id, song_id: song.id })
      if (result.error) setError(result.error.message)
      else setIsFavorite(!isFavorite)
    } catch (favoriteError) {
      setError(favoriteError instanceof Error ? favoriteError.message : 'Could not update this favorite. Check your connection and try again.')
    } finally {
      setFavoritePending(false)
    }
  }

  async function saveSongTransposition() {
    if (!supabase || !user || !song || savingTranspose || !hasValidBaseKey) return
    setSavingTranspose(true); setTransposeMessage('')
    try {
      const result = selectedKey === baseKey
        ? await supabase.from('song_transpositions').delete().eq('song_id', song.id).eq('user_id', user.id)
        : await supabase.from('song_transpositions').upsert({ user_id: user.id, song_id: song.id, target_key: selectedKey, updated_at: new Date().toISOString() }, { onConflict: 'user_id,song_id' })
      if (result.error) setTransposeMessage(result.error.message)
      else {
        const nextSavedKey = selectedKey === baseKey ? '' : selectedKey
        savedTransposeKeyRef.current = nextSavedKey
        setSavedTransposeKey(nextSavedKey)
        setTransposeMessage(selectedKey === baseKey ? 'Original key preference restored.' : `Transpose to ${selectedKey} saved for your account.`)
      }
    } catch (saveError) {
      setTransposeMessage(saveError instanceof Error ? saveError.message : 'Could not save your transposition. Your current selection is still shown; try again.')
    } finally {
      setSavingTranspose(false)
    }
  }

  async function duplicateSong() {
    if (!supabase || !song || duplicating) return
    setDuplicating(true); setError('')
    try {
      const { data: newSongId, error: duplicateError } = await supabase.rpc('save_song_with_sections', {
        p_song_id: null,
        p_title: `${song.title} (copy)`,
        p_artist: song.artist,
        p_composer: song.composer,
        p_original_key: song.original_key,
        p_bpm: song.bpm,
        p_time_signature: song.time_signature,
        p_genre: song.genre,
        p_description: song.description,
        p_copyright_info: song.copyright_info,
        p_sections: sections.map(({ name, chordpro }) => ({ name, chordpro })),
        p_organization_id: null,
      })
      if (duplicateError || !newSongId) { setError(duplicateError?.message ?? 'Could not duplicate this song.'); return }
      navigate(`/songs/${newSongId}`)
    } catch (duplicateError) {
      setError(duplicateError instanceof Error ? duplicateError.message : 'Could not duplicate this song. Check your connection and try again.')
    } finally {
      setDuplicating(false)
    }
  }

  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={19} /> Loading song…</div>
  if (!song) return <main className="song-page"><SongTopbar>{null}</SongTopbar><div className="song-content"><SongError message={error || 'Song could not be found.'} retry={() => void load()} /><ButtonLink to="/songs" variant="secondary">Back to song library</ButtonLink></div></main>
  const isOwner = song.owner_id === user?.id
  const baseKey = song.original_key ? normalizeSongKey(song.original_key) : ''
  const hasValidBaseKey = Boolean(baseKey && keyTransposition(baseKey, baseKey) !== null)
  const selectedKey = transposeKey || baseKey
  const transposeAmount = baseKey && selectedKey ? keyTransposition(baseKey, selectedKey) ?? 0 : 0
  const isMinorKey = /m$/i.test(baseKey)
  const availableTransposeKeys = isMinorKey ? minorSongKeys : majorSongKeys
  const transposeSelectionDirty = selectedKey !== (savedTransposeKey || baseKey)
  return <main className="song-page">
    <SongTopbar>{canEdit && <ButtonLink to={`/songs/${song.id}/edit`} variant="secondary"><Pencil size={14} /> Edit song</ButtonLink>}</SongTopbar>
    <div className="song-content detail-content">
      <Link className="song-back" to="/songs"><ArrowLeft size={14} /> Song library</Link>
      {error && <SongError message={error} />}
      <header className="song-detail-head">
        <div><p className="eyebrow"><span className="eyebrow-dot" /> SONG DETAILS</p><h1>{song.title}</h1><p className="song-subtitle">{song.artist || 'Artist not listed'}{song.composer ? ` · written by ${song.composer}` : ''}</p>
          <div className="detail-meta">{song.original_key && <span>ORIGINAL KEY <b>{song.original_key}</b></span>}{song.bpm && <span>BPM <b>{song.bpm}</b></span>}{song.time_signature && <span>TIME <b>{song.time_signature}</b></span>}{song.genre && <span>GENRE <b>{song.genre}</b></span>}</div>
        </div>
        <div className="detail-actions">
          <button className="button button-secondary song-print-button" onClick={() => window.print()}><Printer size={14} /> Print / PDF</button>
          <button className={`button button-secondary favorite-button ${isFavorite ? 'is-favorite' : ''}`} onClick={() => void toggleFavorite()} disabled={favoritePending}><Star size={14} fill={isFavorite ? 'currentColor' : 'none'} /> {isFavorite ? 'Saved' : 'Favorite'}</button>
          <button className="button button-secondary" onClick={() => void duplicateSong()} disabled={duplicating}>{duplicating ? <LoaderCircle className="spin" size={14} /> : <Copy size={14} />} {duplicating ? 'Copying…' : 'Duplicate'}</button>
          <button className="button button-secondary" onClick={() => setShowChords(!showChords)}>{showChords ? 'Hide chords' : 'Show chords'}</button>
          {isOwner && <button className="button button-ghost danger-text" onClick={() => void deleteSong()} disabled={deleting}>{deleting ? <LoaderCircle className="spin" size={15} /> : <Trash2 size={15} />} Remove</button>}
        </div>
      </header>
            <section className="song-transpose-panel" aria-label="Transpose this song">
        <label htmlFor="song-transpose-key">
          <span>Transpose to</span>
          <select id="song-transpose-key" value={selectedKey} disabled={!hasValidBaseKey || sections.length === 0} onChange={(event) => { setTransposeKey(event.target.value); setTransposeMessage('') }}>
            <option value="">Select a key</option>
            {baseKey && !availableTransposeKeys.includes(baseKey) && <option value={baseKey}>{baseKey} (original)</option>}
            {availableTransposeKeys.map((key) => <option key={key} value={key}>{key}</option>)}
          </select>
        </label>
        <p>{hasValidBaseKey ? selectedKey === baseKey ? `Showing the original key of ${baseKey}. Choose another key to transpose all song sections.` : `Showing every section in ${selectedKey}, transposed from the original key of ${baseKey}.` : 'Set a supported original song key in Edit Song to enable transposition.'} The shared song stays unchanged.</p>
        <button type="button" className="button button-secondary" disabled={!user || !hasValidBaseKey || !transposeSelectionDirty || savingTranspose} onClick={() => void saveSongTransposition()}>
          {savingTranspose ? <LoaderCircle className="spin" size={14} /> : null}
          {savingTranspose ? 'Saving key…' : selectedKey === baseKey ? 'Save original key' : 'Save transposition'}
        </button>
        {transposeSelectionDirty && savedTransposeKey && <button type="button" className="button button-ghost" disabled={savingTranspose} onClick={() => { setTransposeKey(savedTransposeKey || baseKey); setTransposeMessage('') }}>Restore saved key</button>}
        {transposeMessage && <small className="song-transpose-message" role="status">{transposeMessage}</small>}
      </section>
      {song.description && <p className="song-description">{song.description}</p>}
      <div className="detail-section-title"><h2>Song sections <span>{String(sections.length).padStart(2, '0')}</span></h2>{canEdit && <ButtonLink to={`/songs/${song.id}/edit`} variant="ghost"><Pencil size={14} /> Edit sections</ButtonLink>}</div>
      {sections.length ? <div className="detail-section-list">{sections.map((section, index) => <article className="detail-section-card" key={section.id}><div className="detail-section-head"><span>{String(index + 1).padStart(2, '0')}</span><h3>{section.name}</h3></div>{section.chordpro ? <ChordProPreview text={section.chordpro} showChords={showChords} transpose={transposeAmount} preferFlats={selectedKey.includes('b')} /> : <p className="preview-empty">Instrumental or empty section</p>}</article>)}</div> : <div className="song-empty compact"><Music2 size={20} /><p>This song has no sections yet.</p>{isOwner && <ButtonLink to={`/songs/${song.id}/edit`} variant="secondary">Add sections</ButtonLink>}</div>}
    </div>
    {confirmDelete && createPortal(<div className="org-member-confirm-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setConfirmDelete(false) }}><section className="org-member-confirm" role="dialog" aria-modal="true" aria-labelledby="song-remove-confirm-title"><button type="button" className="org-delete-close" disabled={deleting} onClick={() => setConfirmDelete(false)} aria-label="Close song removal confirmation"><X size={17} /></button><span className="org-member-confirm-icon"><Music2 size={18} /></span><p className="eyebrow"><span className="eyebrow-dot" /> SONG LIBRARY</p><h2 id="song-remove-confirm-title">Move this song out of your library?</h2><p><strong>{song.title}</strong> will move to Recently Deleted. You can restore it later from the Song Library.</p>{error && <div className="song-error" role="alert">{error}</div>}<div className="org-member-confirm-actions"><button type="button" className="button button-secondary" disabled={deleting} onClick={() => { setConfirmDelete(false); setError('') }}>Keep song</button><button type="button" className="button button-danger" disabled={deleting} onClick={() => void confirmDeleteSong()}>{deleting ? <LoaderCircle className="spin" size={14} /> : <Trash2 size={14} />}{deleting ? 'Moving song…' : 'Move to Recently Deleted'}</button></div></section></div>, document.body)}
  </main>
}
