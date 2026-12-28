import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowRight, LoaderCircle, Search, ShieldCheck, UserRoundCog } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'

type PlatformUser = { id: string; email: string; createdAt: string; lastSignInAt: string | null; bannedUntil: string | null }

async function serverErrorMessage(error: { message: string; context?: unknown }) {
  if (error.context instanceof Response) {
    try { const body = await error.context.clone().json() as { error?: string }; if (body.error) return body.error } catch { /* Keep the SDK message. */ }
  }
  return error.message
}

export function AdminPage() {
  const { user } = useAuth()
  const [users, setUsers] = useState<PlatformUser[]>([])
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [pendingUser, setPendingUser] = useState('')
  const [error, setError] = useState('')
  const isSuperAdmin = user?.app_metadata?.platform_role === 'super_admin'

  const load = useCallback(async (nextPage: number) => {
    if (!supabase) { setError('Connect Supabase to open platform administration.'); setLoading(false); return }
    setLoading(true); setError('')
    const { data, error: invokeError } = await supabase.functions.invoke<{ users: PlatformUser[] }>('platform-admin', { body: { action: 'list-users', page: nextPage } })
    if (invokeError) setError(await serverErrorMessage(invokeError))
    else { setUsers(data?.users ?? []); setPage(nextPage) }
    setLoading(false)
  }, [])

  useEffect(() => { if (isSuperAdmin) void load(1); else setLoading(false) }, [isSuperAdmin, load])
  const filtered = useMemo(() => users.filter((account) => account.email.toLowerCase().includes(query.trim().toLowerCase())), [users, query])

  async function setDisabled(account: PlatformUser, disabled: boolean) {
    if (!supabase || pendingUser || !window.confirm(`${disabled ? 'Suspend' : 'Restore'} sign-in for ${account.email}?`)) return
    setPendingUser(account.id); setError('')
    const { error: invokeError } = await supabase.functions.invoke('platform-admin', { body: { action: 'set-user-status', userId: account.id, disabled } })
    setPendingUser('')
    if (invokeError) setError(await serverErrorMessage(invokeError))
    else await load(page)
  }

  return <main className="song-page"><header className="song-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><nav><Link to="/dashboard">Workspace</Link><span>Platform administration</span></nav></header><div className="song-content admin-content"><Link className="song-back" to="/dashboard"><ArrowLeft size={14} /> Workspace</Link><p className="eyebrow"><span className="eyebrow-dot" /> PLATFORM CONTROL</p><h1>Administration.</h1><p className="song-subtitle">Review account access and restore or suspend sign-in for regular users.</p>
    {!isSuperAdmin ? <section className="admin-denied"><span><ShieldCheck size={20} /></span><h2>Super administrator access required.</h2><p>This screen is protected by the platform-admin Edge Function. Ask your Supabase project administrator to assign the platform role to your account.</p></section> : <><div className="admin-user-toolbar"><label className="song-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Filter this page by email" /></label><span>Page {page} · {users.length} accounts loaded</span></div>{error && <div className="song-error" role="alert">{error}</div>}{loading ? <div className="song-loading"><LoaderCircle className="spin" size={18} /> Loading accounts…</div> : <><div className="admin-user-list">{filtered.map((account) => { const disabled = Boolean(account.bannedUntil && new Date(account.bannedUntil).getTime() > Date.now()); return <article key={account.id}><span className="admin-user-icon"><UserRoundCog size={16} /></span><div className="admin-user-copy"><b>{account.email || 'Email unavailable'}</b><small>Joined {new Date(account.createdAt).toLocaleDateString()}{account.lastSignInAt ? ` · last seen ${new Date(account.lastSignInAt).toLocaleDateString()}` : ' · has not signed in'}</small></div><span className={`member-status ${disabled ? '' : 'status-active'}`}>{disabled ? 'Suspended' : 'Active'}</span><button className={`button ${disabled ? 'button-secondary' : 'button-ghost'} member-remove`} disabled={pendingUser === account.id} onClick={() => void setDisabled(account, !disabled)}>{pendingUser === account.id ? <LoaderCircle className="spin" size={14} /> : null}{disabled ? 'Restore access' : 'Suspend'}</button></article> })}{!filtered.length && <p className="admin-empty">No accounts match this email on the current page.</p>}</div><div className="admin-pagination"><button className="button button-secondary" disabled={page <= 1 || loading} onClick={() => void load(page - 1)}><ArrowLeft size={14} /> Previous page</button><button className="button button-secondary" disabled={users.length < 50 || loading} onClick={() => void load(page + 1)}>Next page <ArrowRight size={14} /></button></div></>}</>}
  </div></main>
}
