import './platform-console.css'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, ArrowDownLeft, ArrowLeft, ArrowRight, BellRing, Check, ChevronDown, CircleAlert, CircleUserRound, Download, KeyRound, LockKeyhole, LogOut, RefreshCw, Search, Shield, ShieldCheck, ShieldOff, UsersRound, X } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { createPortal } from 'react-dom'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'

type PlatformUser = { id: string; email: string; createdAt: string; lastSignInAt: string | null; bannedUntil: string | null }
type StatusAction = { account: PlatformUser; disabled: boolean }
type PlatformNote = { id: string; title: string; body: string; created_at: string }
type AuditEvent = { id: string; actor_email: string; event_type: 'user_suspended' | 'user_restored' | 'note_published' | 'note_deleted'; target_email: string | null; target_label: string | null; created_at: string }

async function serverErrorMessage(error: { message: string; context?: unknown }) {
  if (error.context instanceof Response) {
    try {
      const contentType = error.context.headers.get('content-type') ?? ''
      if (contentType.includes('json')) {
        const body = await error.context.clone().json() as { error?: string; message?: string }
        if (body.error || body.message) return body.error || body.message || error.message
      }
      const body = await error.context.clone().text()
      if (body.trim()) return body.trim().slice(0, 500)
    } catch { /* Keep the SDK message when the response cannot be read. */ }
  }
  return error.message
}

export function AdminPage() {
  const navigate = useNavigate()
  const { user, signOut } = useAuth()
  const [users, setUsers] = useState<PlatformUser[]>([])
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [accessFilter, setAccessFilter] = useState<'all' | 'active' | 'suspended'>('all')
  const [accountSort, setAccountSort] = useState<'newest' | 'last-active' | 'email'>('newest')
  const [loading, setLoading] = useState(true)
  const [pendingUser, setPendingUser] = useState('')
  const [error, setError] = useState('')
  const [action, setAction] = useState<StatusAction | null>(null)
  const [actionError, setActionError] = useState('')
  const [notes, setNotes] = useState<PlatformNote[]>([])
  const [noteTitle, setNoteTitle] = useState('')
  const [noteBody, setNoteBody] = useState('')
  const [noteLoading, setNoteLoading] = useState(false)
  const [noteError, setNoteError] = useState('')
  const [noteMessage, setNoteMessage] = useState('')
  const [pendingNote, setPendingNote] = useState('')
  const [confirmDeleteNote, setConfirmDeleteNote] = useState<PlatformNote | null>(null)
  const [accountsOpen, setAccountsOpen] = useState(true)
  const [notesOpen, setNotesOpen] = useState(false)
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([])
  const [auditPage, setAuditPage] = useState(1)
  const [auditTotal, setAuditTotal] = useState(0)
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState('')
  const [auditOpen, setAuditOpen] = useState(false)
  const [auditQuery, setAuditQuery] = useState('')
  const [auditKind, setAuditKind] = useState<'all' | 'accounts' | 'notes'>('all')
  const [exitConfirm, setExitConfirm] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [exitError, setExitError] = useState('')
  const isSuperAdmin = user?.app_metadata?.platform_role === 'super_admin'

  const load = useCallback(async (nextPage: number) => {
    if (!supabase) { setError('Supabase is not connected. Check the deployment environment configuration.'); setLoading(false); return }
    setLoading(true); setError('')
    try {
      const { data, error: invokeError } = await supabase.functions.invoke<{ users: PlatformUser[] }>('platform-admin', { body: { action: 'list-users', page: nextPage } })
      if (invokeError) setError(await serverErrorMessage(invokeError))
      else { setUsers(data?.users ?? []); setPage(nextPage) }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'The platform service could not load accounts.')
    } finally { setLoading(false) }
  }, [])

  const loadNotes = useCallback(async () => {
    if (!supabase || !isSuperAdmin) return
    setNoteLoading(true); setNoteError('')
    try {
      const { data, error: invokeError } = await supabase.functions.invoke<{ notes: PlatformNote[] }>('platform-admin', { body: { action: 'list-notes' } })
      if (invokeError) { setNoteError(await serverErrorMessage(invokeError)); setNotesOpen(true) }
      else setNotes(data?.notes ?? [])
    } catch (loadError) { setNoteError(loadError instanceof Error ? loadError.message : 'Platform notes could not be loaded.'); setNotesOpen(true) }
    finally { setNoteLoading(false) }
  }, [isSuperAdmin])

  const loadAudit = useCallback(async (nextPage = 1) => {
    if (!supabase || !isSuperAdmin) return
    setAuditLoading(true); setAuditError('')
    try {
      const { data, error: invokeError } = await supabase.functions.invoke<{ events: AuditEvent[]; page: number; total: number }>('platform-admin', { body: { action: 'list-audit', page: nextPage } })
      if (invokeError) { setAuditError(await serverErrorMessage(invokeError)); setAuditOpen(true) }
      else { setAuditEvents(data?.events ?? []); setAuditPage(data?.page ?? nextPage); setAuditTotal(data?.total ?? 0) }
    } catch (loadError) { setAuditError(loadError instanceof Error ? loadError.message : 'Platform activity could not be loaded.'); setAuditOpen(true) }
    finally { setAuditLoading(false) }
  }, [isSuperAdmin])

  useEffect(() => { if (isSuperAdmin) { void load(1); void loadNotes(); void loadAudit() } else setLoading(false) }, [isSuperAdmin, load, loadNotes, loadAudit])
  useEffect(() => {
    if (!action && !confirmDeleteNote && !exitConfirm) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || pendingUser || pendingNote || signingOut) return
      setAction(null)
      setConfirmDeleteNote(null)
      setExitConfirm(false)
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [action, confirmDeleteNote, exitConfirm, pendingUser, pendingNote, signingOut])
  const filtered = useMemo(() => users.filter((account) => {
    const suspended = Boolean(account.bannedUntil && new Date(account.bannedUntil).getTime() > Date.now())
    const matchesStatus = accessFilter === 'all' || (accessFilter === 'suspended' ? suspended : !suspended)
    return matchesStatus && account.email.toLowerCase().includes(query.trim().toLowerCase())
  }).sort((first, second) => {
    if (accountSort === 'email') return first.email.localeCompare(second.email)
    const firstDate = accountSort === 'last-active' ? first.lastSignInAt : first.createdAt
    const secondDate = accountSort === 'last-active' ? second.lastSignInAt : second.createdAt
    if (!firstDate) return secondDate ? 1 : 0
    if (!secondDate) return -1
    return new Date(secondDate).getTime() - new Date(firstDate).getTime()
  }), [users, query, accessFilter, accountSort])
  const filteredAudit = useMemo(() => auditEvents.filter((event) => {
    const matchesKind = auditKind === 'all' || (auditKind === 'accounts' ? event.event_type.startsWith('user_') : event.event_type.startsWith('note_'))
    const searchText = `${event.actor_email} ${event.target_email ?? ''} ${event.target_label ?? ''} ${event.event_type}`.toLowerCase()
    return matchesKind && searchText.includes(auditQuery.trim().toLowerCase())
  }), [auditEvents, auditKind, auditQuery])
  const suspendedCount = users.filter((account) => Boolean(account.bannedUntil && new Date(account.bannedUntil).getTime() > Date.now())).length
  const activeCount = users.length - suspendedCount

  async function applyStatusAction() {
    if (!supabase || !action || pendingUser) return
    const selected = action
    setPendingUser(selected.account.id); setActionError('')
    try {
      const { error: invokeError } = await supabase.functions.invoke('platform-admin', { body: { action: 'set-user-status', userId: selected.account.id, disabled: selected.disabled } })
      if (invokeError) setActionError(await serverErrorMessage(invokeError))
      else { setAction(null); await load(page); void loadAudit(1) }
    } catch (statusError) {
      setActionError(statusError instanceof Error ? statusError.message : 'The account status could not be changed.')
    } finally { setPendingUser('') }
  }

  async function publishNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || pendingNote) return
    const title = noteTitle.trim()
    const body = noteBody.trim()
    if (!title || !body) { setNoteError('Add both a title and a message before publishing.'); return }
    setPendingNote('publishing'); setNoteError(''); setNoteMessage('')
    setNotesOpen(true)
    try {
      const { error: invokeError } = await supabase.functions.invoke('platform-admin', { body: { action: 'publish-note', title, noteBody: body } })
      if (invokeError) setNoteError(await serverErrorMessage(invokeError))
      else { setNoteTitle(''); setNoteBody(''); setNoteMessage('Your note is published and will appear for users at their next login.'); await loadNotes(); void loadAudit(1) }
    } catch (publishError) { setNoteError(publishError instanceof Error ? publishError.message : 'The note could not be published.') }
    finally { setPendingNote('') }
  }

  async function deleteNote() {
    if (!supabase || !confirmDeleteNote || pendingNote) return
    const selected = confirmDeleteNote
    setPendingNote(selected.id); setNoteError('')
    try {
      const { error: invokeError } = await supabase.functions.invoke('platform-admin', { body: { action: 'delete-note', noteId: selected.id } })
      if (invokeError) setNoteError(await serverErrorMessage(invokeError))
      else { setConfirmDeleteNote(null); setNoteMessage('Note deleted. It will no longer appear for users.'); await loadNotes(); void loadAudit(1) }
    } catch (deleteError) { setNoteError(deleteError instanceof Error ? deleteError.message : 'The note could not be deleted.') }
    finally { setPendingNote('') }
  }

  async function exitAdminAccount() {
    if (signingOut) return
    setSigningOut(true); setExitError('')
    try {
      await signOut()
      navigate('/login', { replace: true })
    } catch (signOutError) {
      setExitError(signOutError instanceof Error ? signOutError.message : 'Sign out failed. Please try again.')
    } finally { setSigningOut(false) }
  }

  function downloadAuditCsv() {
    if (!filteredAudit.length) return
    const descriptions: Record<AuditEvent['event_type'], string> = { user_suspended: 'Suspended account access', user_restored: 'Restored account access', note_published: 'Published a platform note', note_deleted: 'Deleted a platform note' }
    const rows = [['Timestamp', 'Action', 'Target', 'Actor'], ...filteredAudit.map((event) => [new Date(event.created_at).toISOString(), descriptions[event.event_type], event.target_label || event.target_email || 'Platform item', event.actor_email])]
    const csv = rows.map((row) => row.map((value) => `"${value.replace(/"/g, '""')}"`).join(',')).join('\r\n')
    const file = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = `praisely-admin-activity-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return <main className="platform-console">
    <aside className="platform-sidebar"><Link className="platform-brand" to="/admin"><img src="/praisely-app-icon-v5-512.png" alt="" /><span><b>PRAISELY</b><small>PLATFORM OPERATIONS</small></span></Link><div className="platform-nav-label">ADMINISTRATION</div><nav className="platform-nav-items" aria-label="Platform administration"><a className="platform-nav-item active" href="#platform-accounts"><ShieldCheck size={16} /><span>Account access</span><span className="platform-nav-mark" /></a><a className="platform-nav-item" href="#platform-notes"><BellRing size={16} /><span>Note Post</span></a><a className="platform-nav-item" href="#platform-audit"><Activity size={16} /><span>Activity</span></a></nav><div className="platform-sidebar-spacer" /><div className="platform-identity"><span className="platform-identity-icon"><KeyRound size={16} /></span><span><b>Super Admin</b><small>{user?.email || 'Administrator session'}</small></span><span className="platform-live-dot" /></div><Link className="platform-return" to="/dashboard"><ArrowDownLeft size={15} /> Return to Praisely</Link></aside>
    <section className="platform-main"><header className="platform-topbar"><div className="platform-context"><span className="platform-context-mark"><ShieldCheck size={16} /></span><span><small>ADMIN CONSOLE</small><b>Platform control</b></span></div><div className="platform-header-actions"><div className="platform-admin-chip"><span className="platform-admin-chip-avatar"><CircleUserRound size={16} /></span><span className="platform-admin-chip-copy"><b>Super Admin</b><small title={user?.email || undefined}>{user?.email || 'Verified platform account'}</small></span><span className="platform-admin-chip-status" title="Verified Super Admin session" aria-label="Verified Super Admin session" /></div><button type="button" className="platform-exit-button" onClick={() => { setExitError(''); setExitConfirm(true) }} aria-label="Exit admin account and sign out"><LogOut size={15} /><span>Exit</span></button></div></header>
      <div className="platform-content">{!isSuperAdmin ? <section className="platform-access-denied"><span><LockKeyhole size={21} /></span><p className="platform-kicker">RESTRICTED CONSOLE · 403</p><h1>Administrator access required.</h1><p>This platform console and its account controls are reserved for a verified Super Admin. Ask the Supabase project owner to assign the platform role to your account.</p><Link to="/dashboard" className="platform-secondary-link"><ArrowLeft size={15} /> Return to Praisely</Link></section> : <>
        <div className="platform-heading"><div><p className="platform-kicker"><span /> SUPER ADMIN CONTROL ROOM</p><h1>Account access</h1><p>Review platform accounts and control sign-in availability.</p></div><button className="platform-refresh" type="button" disabled={loading} onClick={() => void load(page)}><RefreshCw size={15} className={loading ? 'platform-refreshing' : ''} /> Refresh data</button></div>
        <section className="platform-metrics" aria-label="Account totals on the current page"><article><span className="platform-metric-icon"><UsersRound size={17} /></span><div><small>ACCOUNTS ON PAGE</small><b>{loading ? '—' : users.length}</b><span>Page {page} · up to 50</span></div></article><article><span className="platform-metric-icon active"><Check size={17} /></span><div><small>ACTIVE · THIS PAGE</small><b>{loading ? '—' : activeCount}</b><span>Sign-in currently enabled</span></div></article><article><span className="platform-metric-icon suspended"><ShieldOff size={17} /></span><div><small>SUSPENDED · THIS PAGE</small><b>{loading ? '—' : suspendedCount}</b><span>Sign-in currently blocked</span></div></article></section>
        <section className={`platform-directory${accountsOpen ? ' is-open' : ''}`} id="platform-accounts"><header className="platform-directory-heading"><button className="platform-section-toggle" type="button" aria-expanded={accountsOpen} aria-controls="platform-accounts-body" onClick={() => setAccountsOpen((open) => !open)}><span><small>DIRECTORY · PAGE {page}</small><b>Platform accounts</b><span>Manage regular user sign-in. Super Admin accounts stay protected.</span></span><span className="platform-section-toggle-end"><span>{users.length} loaded</span><ChevronDown size={18} /></span></button></header>{accountsOpen && <div id="platform-accounts-body" className="platform-section-body"><div className="platform-directory-toolbar"><label className="platform-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search email on this page" aria-label="Search accounts by email" /></label><label className="platform-access-filter"><span>Access</span><select value={accessFilter} onChange={(event) => setAccessFilter(event.target.value as typeof accessFilter)} aria-label="Filter accounts by access status"><option value="all">All accounts</option><option value="active">Active</option><option value="suspended">Suspended</option></select></label><label className="platform-access-filter"><span>Sort</span><select value={accountSort} onChange={(event) => setAccountSort(event.target.value as typeof accountSort)} aria-label="Sort accounts on this page"><option value="newest">Newest first</option><option value="last-active">Last active</option><option value="email">Email A to Z</option></select></label><span>Showing {filtered.length} of {users.length} on this page</span></div>
          {error && <div className="platform-error" role="alert"><CircleAlert size={17} /><div><b>Platform service returned an error</b><span>{error}</span>{/configured|secret|service.?role/i.test(error) && <small>Check Supabase → Edge Functions → Secrets for SUPABASE_URL, SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY, then redeploy platform-admin.</small>}</div></div>}
          {loading ? <div className="platform-loading"><LoaderCircle size={20} className="spin" /><span>Loading platform accounts…</span></div> : !error && <><div className="platform-table-head"><span>ACCOUNT</span><span>CREATED / LAST ACTIVE</span><span>ACCESS</span><span>CONTROL</span></div><div className="platform-account-list">{filtered.map((account) => { const disabled = Boolean(account.bannedUntil && new Date(account.bannedUntil).getTime() > Date.now()); return <article key={account.id}><span className="platform-account-avatar"><CircleUserRound size={17} /></span><div className="platform-account-email"><b>{account.email || 'Email unavailable'}</b><small>Account ID · {account.id.slice(0, 8)}</small></div><div className="platform-account-activity"><b>Joined {new Date(account.createdAt).toLocaleDateString()}</b><small>{account.lastSignInAt ? `Last active ${new Date(account.lastSignInAt).toLocaleDateString()}` : 'No sign-in recorded'}</small></div><span className={`platform-access-badge${disabled ? ' blocked' : ''}`}><span />{disabled ? 'Suspended' : 'Active'}</span><button type="button" className={`platform-account-action${disabled ? ' restore' : ''}`} onClick={() => { setAction({ account, disabled: !disabled }); setActionError('') }}>{disabled ? <Check size={14} /> : <ShieldOff size={14} />}{disabled ? 'Restore access' : 'Suspend'}</button></article> })}{!filtered.length && <div className="platform-empty"><Search size={19} /><b>No matching accounts</b><span>Try another email search or move to a different page.</span></div>}</div><footer className="platform-pagination"><span>Page {page} · {users.length} account{users.length === 1 ? '' : 's'} loaded</span><div><button type="button" disabled={page <= 1} onClick={() => void load(page - 1)}><ArrowLeft size={14} /> Previous</button><button type="button" disabled={users.length < 50} onClick={() => void load(page + 1)}>Next page <ArrowRight size={14} /></button></div></footer></>}
        </div>}</section>
        <section className={`platform-notes${notesOpen ? ' is-open' : ''}`} id="platform-notes"><header className="platform-notes-heading"><button type="button" className="platform-section-toggle" aria-expanded={notesOpen} aria-controls="platform-notes-body" onClick={() => setNotesOpen((open) => !open)}><span><small>COMMUNICATIONS</small><b>Note Post</b><span>Publish notes for regular users; they return at each login until deleted.</span></span><span className="platform-section-toggle-end"><span>{notes.length} active</span><ChevronDown size={18} /></span></button></header>{notesOpen && <div id="platform-notes-body" className="platform-section-body"><div className="platform-notes-grid"><form className="platform-note-editor" onSubmit={(event) => void publishNote(event)}><label><span>Note title</span><input value={noteTitle} maxLength={120} onChange={(event) => setNoteTitle(event.target.value)} placeholder="For example: Service update" required /></label><label><span>Message</span><textarea value={noteBody} maxLength={5000} onChange={(event) => setNoteBody(event.target.value)} placeholder="Write the note users will see when they sign in." required rows={6} /></label><div className="platform-note-editor-footer"><small>{noteBody.length} / 5000</small><button type="submit" disabled={Boolean(pendingNote) || !noteTitle.trim() || !noteBody.trim()}>{pendingNote === 'publishing' ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}{pendingNote === 'publishing' ? 'Publishing…' : 'Publish note'}</button></div></form><div className="platform-note-list"><div className="platform-note-list-heading"><b>Published notes</b><button type="button" disabled={noteLoading} onClick={() => void loadNotes()}><RefreshCw size={13} className={noteLoading ? 'platform-refreshing' : ''} /> Refresh</button></div>{noteError && <div className="platform-error compact" role="alert"><CircleAlert size={15} /><span>{noteError}</span></div>}{noteMessage && <p className="platform-note-success" role="status"><Check size={14} />{noteMessage}</p>}{noteLoading ? <div className="platform-note-empty"><LoaderCircle size={16} className="spin" /> Loading notes…</div> : notes.length ? <ul>{notes.map((note) => <li key={note.id}><div><b>{note.title}</b><small>{new Date(note.created_at).toLocaleString()}</small><p>{note.body}</p></div><button type="button" className="platform-note-delete" disabled={Boolean(pendingNote)} onClick={() => { setConfirmDeleteNote(note); setNoteError(''); setNoteMessage('') }}>Delete note</button></li>)}</ul> : !noteError && <div className="platform-note-empty">No active notes. Publish a note to show it to signed-in users.</div>}</div></div></div>}</section>
        <section className={`platform-audit${auditOpen ? ' is-open' : ''}`} id="platform-audit">
          <header><button type="button" className="platform-section-toggle" aria-expanded={auditOpen} aria-controls="platform-audit-body" onClick={() => setAuditOpen((open) => !open)}><span><small>SECURITY HISTORY</small><b>Recent admin activity</b><span>Review account access changes and published note actions.</span></span><span className="platform-section-toggle-end"><span>{auditTotal} events</span><ChevronDown size={18} /></span></button><button className="platform-audit-refresh" type="button" onClick={() => void loadAudit(auditPage)} disabled={auditLoading} aria-label="Refresh admin activity"><RefreshCw size={14} className={auditLoading ? 'platform-refreshing' : ''} /></button></header>
          {auditOpen && <div id="platform-audit-body" className="platform-audit-body">
            {auditError && <div className="platform-error compact" role="alert"><CircleAlert size={15} /><span>{auditError}</span></div>}
            <div className="platform-audit-tools"><label className="platform-search"><Search size={14} /><input value={auditQuery} onChange={(event) => setAuditQuery(event.target.value)} placeholder="Search this page" aria-label="Search admin activity on this page" /></label><label className="platform-audit-filter"><span>Type</span><select value={auditKind} onChange={(event) => setAuditKind(event.target.value as typeof auditKind)}><option value="all">All activity</option><option value="accounts">Account access</option><option value="notes">Note posts</option></select></label><button className="platform-audit-export" type="button" disabled={!filteredAudit.length} onClick={downloadAuditCsv}><Download size={14} /> Export CSV</button></div>
            <p className="platform-audit-result-count">Page {auditPage} · {filteredAudit.length} matching here · {auditTotal} total events</p>
            {auditLoading ? <div className="platform-note-empty"><LoaderCircle size={16} className="spin" /> Loading activity…</div> : filteredAudit.length ? <ol>{filteredAudit.map((event) => { const descriptions: Record<AuditEvent['event_type'], string> = { user_suspended: 'Suspended account access', user_restored: 'Restored account access', note_published: 'Published a platform note', note_deleted: 'Deleted a platform note' }; const subject = event.target_label || event.target_email || 'Platform item'; return <li key={event.id}><span className={`platform-audit-mark ${event.event_type.startsWith('user_') ? 'account' : 'note'}`}>{event.event_type === 'user_suspended' ? <ShieldOff size={14} /> : event.event_type === 'user_restored' ? <Check size={14} /> : <BellRing size={14} />}</span><div><b>{descriptions[event.event_type]}</b><span>{subject}</span><small>By {event.actor_email} · {new Date(event.created_at).toLocaleString()}</small></div></li> })}</ol> : <div className="platform-note-empty">{auditEvents.length ? 'No recent events match these filters.' : 'No admin activity has been recorded yet.'}</div>}
            <footer className="platform-audit-pagination"><button type="button" disabled={auditPage <= 1 || auditLoading} onClick={() => void loadAudit(auditPage - 1)}><ArrowLeft size={14} /> Previous</button><span>{auditTotal === 0 ? 'No records' : `Page ${auditPage} of ${Math.max(1, Math.ceil(auditTotal / 50))}`}</span><button type="button" disabled={auditPage * 50 >= auditTotal || auditLoading} onClick={() => void loadAudit(auditPage + 1)}>Next <ArrowRight size={14} /></button></footer>
          </div>}
        </section>
        <p className="platform-security-note"><Shield size={14} /> Account actions and note publishing are verified by the platform-admin Edge Function. Super Admin accounts cannot be suspended from this console.</p>
      </>}</div>
    </section>
    {action && createPortal(<div className="platform-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingUser) setAction(null) }}><section className="platform-modal" role="dialog" aria-modal="true" aria-labelledby="platform-action-title"><button type="button" className="platform-modal-close" disabled={Boolean(pendingUser)} onClick={() => setAction(null)} aria-label="Close account action"><X size={17} /></button><span className={`platform-modal-icon${action.disabled ? ' suspend' : ' restore'}`}>{action.disabled ? <ShieldOff size={19} /> : <Check size={19} />}</span><p className="platform-kicker">PRIVILEGED ACCOUNT ACTION</p><h2 id="platform-action-title">{action.disabled ? 'Suspend this account?' : 'Restore account access?'}</h2><p>{action.disabled ? 'This user will be unable to sign in until an administrator restores access.' : 'This user will be able to sign in to Praisely again.'}</p><div className="platform-target-account"><CircleUserRound size={17} /><b>{action.account.email || 'Email unavailable'}</b></div>{actionError && <div className="platform-error compact" role="alert"><CircleAlert size={16} /><span>{actionError}</span></div>}<div className="platform-modal-actions"><button type="button" disabled={Boolean(pendingUser)} onClick={() => setAction(null)}>Cancel</button><button type="button" className={action.disabled ? 'danger' : 'confirm'} disabled={Boolean(pendingUser)} onClick={() => void applyStatusAction()}>{pendingUser ? <LoaderCircle size={15} className="spin" /> : action.disabled ? <ShieldOff size={15} /> : <Check size={15} />}{pendingUser ? 'Applying…' : action.disabled ? 'Suspend account' : 'Restore access'}</button></div></section></div>, document.body)}
    {confirmDeleteNote && createPortal(<div className="platform-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !pendingNote) setConfirmDeleteNote(null) }}><section className="platform-modal" role="dialog" aria-modal="true" aria-labelledby="platform-note-delete-title"><button type="button" className="platform-modal-close" disabled={Boolean(pendingNote)} onClick={() => setConfirmDeleteNote(null)} aria-label="Close note deletion"><X size={17} /></button><span className="platform-modal-icon suspend"><CircleAlert size={19} /></span><p className="platform-kicker">REMOVE USER NOTICE</p><h2 id="platform-note-delete-title">Delete this note?</h2><p>Users will stop seeing this note as soon as it is deleted.</p><div className="platform-target-account"><b>{confirmDeleteNote.title}</b></div>{noteError && <div className="platform-error compact" role="alert"><CircleAlert size={16} /><span>{noteError}</span></div>}<div className="platform-modal-actions"><button type="button" disabled={Boolean(pendingNote)} onClick={() => setConfirmDeleteNote(null)}>Keep note</button><button type="button" className="danger" disabled={Boolean(pendingNote)} onClick={() => void deleteNote()}>{pendingNote ? <LoaderCircle size={15} className="spin" /> : null}{pendingNote ? 'Deleting…' : 'Delete note'}</button></div></section></div>, document.body)}
    {exitConfirm && createPortal(<div className="platform-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !signingOut) setExitConfirm(false) }}><section className="platform-modal" role="dialog" aria-modal="true" aria-labelledby="platform-exit-title"><button type="button" className="platform-modal-close" disabled={signingOut} onClick={() => setExitConfirm(false)} aria-label="Close sign-out confirmation"><X size={17} /></button><span className="platform-modal-icon suspend"><LogOut size={19} /></span><p className="platform-kicker">END ADMIN SESSION</p><h2 id="platform-exit-title">Sign out of Praisely?</h2><p>You’ll leave the Super Admin console and return to the sign-in page.</p>{exitError && <div className="platform-error compact" role="alert"><CircleAlert size={16} /><span>{exitError}</span></div>}<div className="platform-modal-actions"><button type="button" disabled={signingOut} onClick={() => setExitConfirm(false)}>Stay here</button><button type="button" className="danger" disabled={signingOut} onClick={() => void exitAdminAccount()}>{signingOut ? <LoaderCircle size={15} className="spin" /> : <LogOut size={15} />}{signingOut ? 'Signing out…' : 'Sign out'}</button></div></section></div>, document.body)}
  </main>
}
