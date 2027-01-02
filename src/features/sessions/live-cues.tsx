import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell, Check, ChevronDown, CircleAlert, Clock3, Plus, Search, Send, Target, X, Zap } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'

type CueCategory = 'entry' | 'dynamics' | 'structure' | 'transition' | 'ending' | 'special'
type CuePriority = 'normal' | 'important' | 'critical'
type CueTarget = 'everyone' | 'instrument' | 'individual' | 'leadership'
type CueTemplate = { id: string; owner_id: string | null; organization_id: string | null; name: string; message: string; category: CueCategory; priority: CuePriority; default_target_type: CueTarget; requires_acknowledgment: boolean; expiration_seconds: number | null; is_system_template: boolean }
type CueRow = { id: string; session_id: string; sender_id: string; template_id: string | null; title: string; message: string; category: CueCategory; priority: CuePriority; target_type: CueTarget; target_user_ids: string[]; target_instrument_roles: string[]; requires_acknowledgment: boolean; status: 'active' | 'cancelled' | 'expired'; expires_at: string | null; created_at: string }
type CueAck = { cue_id: string; user_id: string; acknowledged_at: string }
type CueParticipant = { user_id: string; display_name?: string | null; instrument_role?: string | null; role: string; left_at: string | null }
const categories: { id: CueCategory; label: string }[] = [
  { id: 'entry', label: 'Entries' }, { id: 'dynamics', label: 'Dynamics' }, { id: 'structure', label: 'Song structure' },
  { id: 'transition', label: 'Transitions' }, { id: 'ending', label: 'Endings' }, { id: 'special', label: 'Special' },
]
const targetNames: Record<CueTarget, string> = { everyone: 'Everyone', instrument: 'Instrument group', individual: 'One musician', leadership: 'Leaders' }

function cueIsActive(cue: CueRow) { return cue.status === 'active' && (!cue.expires_at || new Date(cue.expires_at).getTime() > Date.now()) }
function cueErrorMessage(cause: unknown, fallback: string) {
  if (cause instanceof Error && cause.message.trim()) return cause.message
  if (typeof cause === 'string' && cause.trim()) return cause
  if (cause && typeof cause === 'object') {
    const error = cause as { message?: unknown; details?: unknown; hint?: unknown; code?: unknown }
    if (error.code === 'PGRST202' || error.code === 'PGRST205') {
      return 'The Live Cues database migration is not active in Supabase yet. Run supabase/migrations/202701020001_live_worship_cues.sql, then try again.'
    }
    const message = [error.message, error.details, error.hint]
      .filter((value): value is string => typeof value === 'string' && Boolean(value.trim()))
      .join(' ')
    if (message) return `${message}${typeof error.code === 'string' ? ` (${error.code})` : ''}`
  }
  return fallback
}
function cueInstrumentMatch(template: Pick<CueTemplate,'name'>, role: string) {
  const cueName = template.name.toLowerCase().replace(/(?:\s+in|\s+transition)$/i, '').trim()
  const normalizedRole = role.toLowerCase().trim()
  return normalizedRole.startsWith(cueName) || cueName.startsWith(normalizedRole) || normalizedRole.includes(cueName)
}

const cueTemplateCache = new Map<string, CueTemplate[]>()
const cueTemplateRequests = new Map<string, Promise<CueTemplate[]>>()
function cueTemplateKey(userId: string, organizationId: string | null) { return `${userId}:${organizationId ?? 'personal'}` }
async function loadCueTemplates(userId: string, organizationId: string | null) {
  const client = supabase
  if (!client) return []
  const key = cueTemplateKey(userId, organizationId)
  const cached = cueTemplateCache.get(key)
  if (cached) return cached
  const pending = cueTemplateRequests.get(key)
  if (pending) return pending
  const request = (async () => {
    const { data, error } = await client.from('worship_cue_templates')
      .select('id,owner_id,organization_id,name,message,category,priority,default_target_type,requires_acknowledgment,expiration_seconds,is_system_template')
      .eq('is_archived', false).order('is_system_template', { ascending: false }).order('name').limit(100)
    if (error) throw error
    const templates = (data ?? []) as CueTemplate[]
    cueTemplateCache.set(key, templates)
    return templates
  })().finally(() => cueTemplateRequests.delete(key))
  cueTemplateRequests.set(key, request)
  return request
}
function cacheCueTemplate(userId: string, organizationId: string | null, template: CueTemplate) {
  const key = cueTemplateKey(userId, organizationId)
  cueTemplateCache.set(key, [template, ...(cueTemplateCache.get(key) ?? []).filter((item) => item.id !== template.id)])
}

async function loadSessionCues(sessionId: string) {
  if (!supabase) return { cues: [] as CueRow[], acknowledgments: [] as CueAck[] }
  const { error: expiryError } = await supabase.rpc('expire_live_worship_cues', { p_session_id: sessionId })
  if (expiryError) throw expiryError
  const { data: cues, error } = await supabase.from('live_worship_cues').select('id,session_id,sender_id,template_id,title,message,category,priority,target_type,target_user_ids,target_instrument_roles,requires_acknowledgment,status,expires_at,created_at').eq('session_id', sessionId).order('created_at', { ascending: false }).limit(40)
  if (error) throw error
  const cueIds = (cues ?? []).map((cue) => cue.id)
  const { data: acknowledgments, error: ackError } = cueIds.length
    ? await supabase.from('live_worship_cue_acknowledgments').select('cue_id,user_id,acknowledged_at').in('cue_id', cueIds)
    : { data: [], error: null }
  if (ackError) throw ackError
  return { cues: (cues ?? []) as CueRow[], acknowledgments: (acknowledgments ?? []) as CueAck[] }
}

export function LiveCueController({ sessionId, organizationId, currentSong, currentSection, participants, canManage, canTarget, canCancel, sessionEnded }: { sessionId: string; organizationId: string | null; currentSong: string; currentSection: string; participants: CueParticipant[]; canManage: boolean; canTarget: boolean; canCancel: boolean; sessionEnded: boolean }) {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [category, setCategory] = useState<CueCategory>('entry')
  const [target, setTarget] = useState<CueTarget>('everyone')
  const [targetManuallyChosen, setTargetManuallyChosen] = useState(false)
  const [targetUser, setTargetUser] = useState('')
  const [targetRole, setTargetRole] = useState('')
  const [templates, setTemplates] = useState<CueTemplate[]>([])
  const [templatesLoading, setTemplatesLoading] = useState(true)
  const [templateQuery, setTemplateQuery] = useState('')
  const [cues, setCues] = useState<CueRow[]>([])
  const [acknowledgments, setAcknowledgments] = useState<CueAck[]>([])
  const [sendingId, setSendingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [customOpen, setCustomOpen] = useState(false)
  const [customTitle, setCustomTitle] = useState('')
  const [customMessage, setCustomMessage] = useState('')
  const [customPriority, setCustomPriority] = useState<CuePriority>('normal')
  const [customAck, setCustomAck] = useState(false)
  const [customExpiration, setCustomExpiration] = useState('')
  const [saveTemplate, setSaveTemplate] = useState<'none' | 'personal' | 'organization'>('none')
  const [showHistory, setShowHistory] = useState(false)
  const requestSequence = useRef(0)
  useEffect(() => {
    if (!user?.id) return
    let cancelled = false
    setTemplatesLoading(true)
    void loadCueTemplates(user.id, organizationId)
      .then((result) => { if (!cancelled) setTemplates(result) })
      .catch((cause) => { if (!cancelled) setError(cueErrorMessage(cause, 'Cue presets could not be loaded.')) })
      .finally(() => { if (!cancelled) setTemplatesLoading(false) })
    return () => { cancelled = true }
  }, [organizationId, user?.id])
  const activeParticipants = useMemo(() => participants.filter((participant) => !participant.left_at), [participants])
  const roles = useMemo(() => [...new Set(activeParticipants.map((participant) => participant.instrument_role?.trim()).filter((role): role is string => Boolean(role)))].sort((a, b) => a.localeCompare(b)), [activeParticipants])
  const refresh = useCallback(async () => {
    if (!supabase || !user?.id) return
    const request = ++requestSequence.current
    try {
      const [cueResult, loadedTemplates] = await Promise.all([
        loadSessionCues(sessionId),
        loadCueTemplates(user.id, organizationId),
      ])
      if (request !== requestSequence.current) return
      setCues(cueResult.cues)
      setAcknowledgments(cueResult.acknowledgments)
      setTemplates(loadedTemplates)
      setError('')
    } catch (cause) {
      if (request === requestSequence.current) setError(cueErrorMessage(cause, 'Live cues could not be loaded.'))
    }
  }, [organizationId, sessionId, user?.id])
  useEffect(() => { if (open) void refresh() }, [open, refresh])
  useEffect(() => {
    const client = supabase
    if (!client || !user?.id || sessionEnded) return
    const channel = client.channel(`session:${sessionId}`, { config: { private: true } })
      .on('broadcast', { event: 'cue.changed' }, () => { void refresh() })
      .on('broadcast', { event: 'cue.acknowledgment' }, () => { void refresh() })
      .subscribe()
    return () => { void client.removeChannel(channel) }
  }, [open, refresh, sessionEnded, sessionId, user?.id])
  const visibleTemplates = templates.filter((template) => template.category === category && (!template.organization_id || template.organization_id === organizationId) && `${template.name} ${template.message}`.toLowerCase().includes(templateQuery.trim().toLowerCase()))
  const pendingAcks = cues.reduce((count, cue) => count + (cueIsActive(cue) && cue.requires_acknowledgment ? Math.max(0, cue.target_type === 'individual' ? cue.target_user_ids.length : cue.target_type === 'instrument' ? activeParticipants.filter((person) => person.instrument_role && cue.target_instrument_roles.includes(person.instrument_role.trim().toLowerCase())).length : cue.target_type === 'leadership' ? activeParticipants.filter((person) => person.role === 'host' || person.role === 'co_host').length : activeParticipants.length) - new Set(acknowledgments.filter((ack) => ack.cue_id === cue.id).map((ack) => ack.user_id)).size : 0), 0)
  const liveCues = cues.filter(cueIsActive)
  const nextExpiry = liveCues.map((cue) => cue.expires_at ? new Date(cue.expires_at).getTime() : Infinity).reduce((nearest, value) => Math.min(nearest, value), Infinity)
  useEffect(() => {
    if (!open || !Number.isFinite(nextExpiry)) return
    const timer = window.setTimeout(() => void refresh(), Math.max(100, nextExpiry - Date.now() + 200))
    return () => window.clearTimeout(timer)
  }, [nextExpiry, open, refresh])
  const audienceIsValid = target === 'everyone' || target === 'leadership' || (target === 'instrument' ? Boolean(targetRole) : Boolean(targetUser))
  async function sendCue(template: CueTemplate | { id?: string; name: string; message: string; category: CueCategory; priority: CuePriority; default_target_type: CueTarget; requires_acknowledgment: boolean; expiration_seconds: number | null }, requestedTarget: CueTarget = target): Promise<boolean> {
    if (!supabase || !user?.id || !canManage || sessionEnded || sendingId) return false
    const inferredRole = requestedTarget === 'instrument' ? targetRole || roles.find((role) => cueInstrumentMatch(template, role)) || '' : ''
    const validAudience = requestedTarget === 'everyone' || requestedTarget === 'leadership' || (requestedTarget === 'instrument' ? Boolean(inferredRole) : Boolean(targetUser))
    if (!validAudience) { setTarget(requestedTarget); setError(requestedTarget === 'instrument' ? 'Choose the instrument group for this cue.' : 'Choose a musician for this cue.'); return false }
    const requestId = crypto.randomUUID()
    setSendingId(template.id ?? requestId); setError(''); setNotice('')
    try {
      const { data, error: sendError } = await supabase.rpc('send_live_worship_cue', {
        p_session_id: sessionId, p_title: template.name, p_message: template.message, p_category: template.category,
        p_priority: template.priority, p_target_type: requestedTarget,
        p_target_user_ids: requestedTarget === 'individual' ? [targetUser] : [],
        p_target_instrument_roles: requestedTarget === 'instrument' ? [inferredRole.toLowerCase()] : [],
        p_requires_acknowledgment: template.requires_acknowledgment,
        p_expiration_seconds: template.expiration_seconds,
        p_template_id: template.id ?? null, p_request_id: requestId,
      })
      if (sendError) throw sendError
      setCues((existing) => [data as CueRow, ...existing.filter((cue) => cue.id !== (data as CueRow).id)].slice(0, 40))
      setNotice(`Sent “${template.name}” to ${requestedTarget === 'individual' ? activeParticipants.find((person) => person.user_id === targetUser)?.display_name || 'musician' : requestedTarget === 'instrument' ? inferredRole : targetNames[requestedTarget]}.`)
      window.setTimeout(() => setNotice(''), 3200)
      void refresh()
      return true
    } catch (cause) { setError(cueErrorMessage(cause, 'The cue could not be sent. Check your connection and try again.')); return false }
    finally { setSendingId('') }
  }
  async function saveCustomCue(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const template = { name: customTitle.trim(), message: customMessage.trim(), category, priority: customPriority, default_target_type: target, requires_acknowledgment: customAck, expiration_seconds: customExpiration ? Number(customExpiration) : null }
    if (!template.name || !supabase) return
    setError('')
    try {
      if (saveTemplate !== 'none') {
        const organizationTemplate = saveTemplate === 'organization'
        const { data, error: templateError } = await supabase.from('worship_cue_templates').insert({ ...template, owner_id: organizationTemplate ? null : user?.id, organization_id: organizationTemplate ? organizationId : null, is_system_template: false }).select('id,owner_id,organization_id,name,message,category,priority,default_target_type,requires_acknowledgment,expiration_seconds,is_system_template').single()
        if (templateError) throw templateError
        cacheCueTemplate(user?.id ?? '', organizationTemplate ? organizationId : null, data as CueTemplate)
        setTemplates((existing) => [data as CueTemplate, ...existing])
        if (!await sendCue(data as CueTemplate)) return
      } else if (!await sendCue(template)) return
      setCustomOpen(false); setCustomTitle(''); setCustomMessage(''); setCustomAck(false); setCustomExpiration(''); setSaveTemplate('none')
    } catch (cause) { setError(cueErrorMessage(cause, 'Custom cue could not be saved. Check your connection and try again.')) }
  }
  async function cancelCue(cue: CueRow) {
    if (!supabase || sendingId) return
    setSendingId(cue.id); setError('')
    try { const { error: cancelError } = await supabase.rpc('cancel_live_worship_cue', { p_cue_id: cue.id }); if (cancelError) throw cancelError; await refresh() }
    catch (cause) { setError(cueErrorMessage(cause, 'Cue could not be cancelled. Check your connection and try again.')) }
    finally { setSendingId('') }
  }
  async function archiveTemplate(template: CueTemplate) {
    if (!supabase || template.is_system_template || template.owner_id !== user?.id && !template.organization_id) return
    const { error: archiveError } = await supabase.from('worship_cue_templates').update({ is_archived: true }).eq('id', template.id)
    if (archiveError) setError(archiveError.message)
    else {
      cueTemplateCache.delete(cueTemplateKey(user?.id ?? '', organizationId))
      setTemplates((existing) => existing.filter((item) => item.id !== template.id))
    }
  }
  if (!canManage && !canCancel) return null
  return <section className={`live-cue-controller${open ? ' is-open' : ''}`} aria-label="Live worship cues">
    <button type="button" className="live-cue-trigger" aria-label="Live cues" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
      <Zap size={15} /><span>Live cues</span>{liveCues.length > 0 && <b>{liveCues.length}</b>}{pendingAcks > 0 && <small>{pendingAcks} pending</small>}<ChevronDown size={14} />
    </button>
    {open && createPortal(<div className="live-cue-portal"><div className="live-cue-panel" role="dialog" aria-label="Live worship cues">
      <header className="live-cue-panel-heading"><div><p className="eyebrow"><span className="eyebrow-dot" /> LIVE DIRECTION</p><h2>Lead the next moment.</h2><p>{currentSong || 'No song selected'}{currentSection ? ` · ${currentSection}` : ''}</p></div><button type="button" className="live-cue-close" onClick={() => setOpen(false)} aria-label="Close live cues"><X size={17} /></button></header>
      <div className="live-cue-panel-content">
      <div className="live-cue-target-row"><label><Target size={14} /><span>Send to</span><select value={target} onChange={(event) => { setTarget(event.target.value as CueTarget); setTargetManuallyChosen(true) }}>{(['everyone','instrument','individual','leadership'] as CueTarget[]).map((value) => <option key={value} value={value} disabled={value !== 'everyone' && !canTarget}>{targetNames[value]}</option>)}</select></label><small className="live-cue-target-help">Preset cues use their suggested audience until you choose a target here.</small>
        {target === 'instrument' && <select aria-label="Choose instrument group" value={targetRole} onChange={(event) => setTargetRole(event.target.value)}><option value="">Choose group</option>{roles.map((role) => <option key={role} value={role}>{role}</option>)}</select>}
        {target === 'individual' && <select aria-label="Choose musician" value={targetUser} onChange={(event) => setTargetUser(event.target.value)}><option value="">Choose musician</option>{activeParticipants.map((person) => <option key={person.user_id} value={person.user_id}>{person.display_name || person.user_id.slice(0, 7)}{person.instrument_role ? ` · ${person.instrument_role}` : ''}</option>)}</select>}
      </div>
      <div className="live-cue-categories" role="tablist" aria-label="Cue category">{categories.map((item) => <button type="button" role="tab" aria-selected={category === item.id} className={category === item.id ? 'is-active' : ''} key={item.id} onClick={() => setCategory(item.id)}>{item.label}</button>)}</div>
      <label className="live-cue-search"><Search size={13} /><input value={templateQuery} onChange={(event) => setTemplateQuery(event.target.value)} placeholder="Find a cue" aria-label="Search cue templates" /></label>
      {error && <p className="live-cue-error" role="alert">{error}</p>}{notice && <p className="live-cue-success" role="status"><Check size={13} /> {notice}</p>}
      {templatesLoading && !templates.length ? <p className="live-cue-empty">Loading premade cues…</p> : visibleTemplates.length ? <div className="live-cue-quick-grid">{visibleTemplates.map((template) => { const cueTarget = targetManuallyChosen ? target : template.default_target_type; const matchingRole = targetRole || roles.find((role) => cueInstrumentMatch(template, role)) || ''; return <div className={`live-cue-quick${template.priority}`} key={template.id}><button type="button" disabled={!canManage || Boolean(sendingId) || sessionEnded || cueTarget !== 'everyone' && !canTarget || (cueTarget === 'individual' && !targetUser) || (cueTarget === 'instrument' && !matchingRole)} onClick={() => void sendCue(template, cueTarget)}><span>{template.priority === 'critical' ? <CircleAlert size={14} /> : template.priority === 'important' ? <Bell size={14} /> : <Zap size={14} />}</span><b>{sendingId === template.id ? 'Sending…' : template.name}</b></button>{!template.is_system_template && canManage && <button type="button" className="live-cue-archive" aria-label={`Archive ${template.name}`} onClick={() => void archiveTemplate(template)}><X size={12} /></button>}</div> })}</div> : <p className="live-cue-empty">No cues in this category match your search.</p>}
      {canManage && <button type="button" className="live-cue-custom-toggle" aria-expanded={customOpen} onClick={() => setCustomOpen((value) => !value)}><Plus size={14} /> Create a custom cue</button>}
      {customOpen && <form className="live-cue-custom-form" onSubmit={(event) => void saveCustomCue(event)}><label>Title<input maxLength={60} required value={customTitle} onChange={(event) => setCustomTitle(event.target.value)} placeholder="e.g. Guitar swell" /></label><label>Instruction<textarea maxLength={240} value={customMessage} onChange={(event) => setCustomMessage(event.target.value)} placeholder="Give your team a clear direction" /></label><div className="live-cue-custom-options"><label>Priority<select value={customPriority} onChange={(event) => setCustomPriority(event.target.value as CuePriority)}><option value="normal">Normal</option><option value="important">Important</option><option value="critical">Critical</option></select></label><label>Expires<select value={customExpiration} onChange={(event) => setCustomExpiration(event.target.value)}><option value="">No expiry</option><option value="30">30 seconds</option><option value="60">1 minute</option><option value="180">3 minutes</option></select></label></div><label className="live-cue-checkbox"><input type="checkbox" checked={customAck} onChange={(event) => setCustomAck(event.target.checked)} /> Request acknowledgment</label><label className="live-cue-save-template">Save for reuse<select value={saveTemplate} onChange={(event) => setSaveTemplate(event.target.value as 'none'|'personal'|'organization')}><option value="none">Do not save</option><option value="personal">My reusable cues</option>{organizationId && <option value="organization">Organization cues</option>}</select></label><button type="submit" className="button button-primary" disabled={Boolean(sendingId) || sessionEnded || !audienceIsValid}><Send size={14} /> Send custom cue</button></form>}
      <section className="live-cue-active-list"><header><b>Active cues</b><span>{liveCues.length} active · {pendingAcks} awaiting acknowledgment</span></header>{liveCues.length ? liveCues.slice(0, 5).map((cue) => <article className={`live-cue-history-row priority-${cue.priority}`} key={cue.id}><div><b>{cue.title}</b><p>{cue.message || targetNames[cue.target_type]} · {targetNames[cue.target_type]}</p><small><Clock3 size={11} /> {new Date(cue.created_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}{cue.requires_acknowledgment ? ` · ${acknowledgments.filter((ack) => ack.cue_id === cue.id).length} acknowledged` : ''}</small></div>{canCancel && <button type="button" disabled={Boolean(sendingId)} onClick={() => void cancelCue(cue)} aria-label={`Cancel ${cue.title}`}>{sendingId === cue.id ? '…' : <X size={14} />}</button>}</article>) : <p className="live-cue-empty">No active cues right now.</p>}</section>
      <button type="button" className="live-cue-history-toggle" aria-expanded={showHistory} onClick={() => setShowHistory((value) => !value)}>{showHistory ? 'Hide cue history' : 'Review cue history'} <ChevronDown size={13} /></button>{showHistory && <div className="live-cue-history-list">{cues.length ? cues.map((cue) => <article className={`live-cue-history-row priority-${cue.priority}`} key={`history-${cue.id}`}><div><b>{cue.title}</b><p>{cue.message || targetNames[cue.target_type]} · {targetNames[cue.target_type]}</p><small>{new Date(cue.created_at).toLocaleString()} · {cue.status}</small></div><span>{cue.status === 'active' && cueIsActive(cue) ? 'Active' : cue.status === 'cancelled' ? 'Cancelled' : 'Expired'}</span></article>) : <p className="live-cue-empty">No cues have been sent in this session.</p>}</div>}
      </div>
    </div></div>, document.body)}
  </section>
}

export function MemberLiveCueInbox({ sessionId, sessionEnded }: { sessionId: string; sessionEnded: boolean }) {
  const { user } = useAuth()
  const [cues, setCues] = useState<CueRow[]>([])
  const [acknowledgments, setAcknowledgments] = useState<CueAck[]>([])
  const [error, setError] = useState('')
  const [acking, setAcking] = useState('')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [dismissedCueIds, setDismissedCueIds] = useState<string[]>([])
  const refresh = useCallback(async () => {
    try { const result = await loadSessionCues(sessionId); setCues(result.cues); setAcknowledgments(result.acknowledgments); setError('') }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Cue updates could not be loaded.') }
  }, [sessionId])
  useEffect(() => { void refresh() }, [refresh])
  useEffect(() => {
    const client = supabase
    if (!client || !user?.id) return
    const channel = client.channel(`session:${sessionId}`, { config: { private: true } })
      .on('broadcast', { event: 'cue.changed' }, () => { void refresh() })
      .on('broadcast', { event: 'cue.acknowledgment' }, () => { void refresh() })
      .subscribe((status) => { if (status === 'SUBSCRIBED') void refresh() })
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => { document.removeEventListener('visibilitychange', onVisible); void client.removeChannel(channel) }
  }, [refresh, sessionId, user?.id])
  const active = sessionEnded ? [] : cues.filter(cueIsActive)
  const nextExpiry = active.map((cue) => cue.expires_at ? new Date(cue.expires_at).getTime() : Infinity).reduce((nearest, value) => Math.min(nearest, value), Infinity)
  useEffect(() => {
    if (!Number.isFinite(nextExpiry)) return
    const timer = window.setTimeout(() => void refresh(), Math.max(100, nextExpiry - Date.now() + 200))
    return () => window.clearTimeout(timer)
  }, [nextExpiry, refresh])
  const latest = active.find((cue) => !dismissedCueIds.includes(cue.id))
  async function acknowledge(cue: CueRow) {
    if (!supabase || acking) return
    setAcking(cue.id); setError('')
    try { const { error: ackError } = await supabase.rpc('acknowledge_live_worship_cue', { p_cue_id: cue.id }); if (ackError) throw ackError; await refresh() }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not acknowledge the cue.') }
    finally { setAcking('') }
  }
  if (!active.length && !historyOpen && !error && (!sessionEnded || !cues.length)) return null
  return <section className="member-live-cue-inbox" aria-label="Live worship cues" aria-live="polite">
    {error && <p className="live-cue-error" role="alert">{error}</p>}
    {latest && <article className={`member-live-cue-card priority-${latest.priority}`}><span className="member-live-cue-icon">{latest.priority === 'critical' ? <CircleAlert size={17} /> : <Zap size={17} />}</span><div className="member-live-cue-copy"><span className="member-live-cue-label">LIVE CUE · {latest.priority}</span><h2>{latest.title}</h2>{latest.message && <p>{latest.message}</p>}<small>{targetNames[latest.target_type]} · {new Date(latest.created_at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</small></div>{latest.requires_acknowledgment && <button type="button" className="member-live-cue-ack" disabled={Boolean(acking) || acknowledgments.some((ack) => ack.cue_id === latest.id && ack.user_id === user?.id) || sessionEnded} onClick={() => void acknowledge(latest)}>{acking === latest.id ? 'Sending…' : acknowledgments.some((ack) => ack.cue_id === latest.id && ack.user_id === user?.id) ? <><Check size={14} /> Acknowledged</> : 'Acknowledge'}</button>}<button type="button" className="member-live-cue-dismiss" onClick={() => setDismissedCueIds((ids) => ids.includes(latest.id) ? ids : [...ids, latest.id])} aria-label={`Dismiss ${latest.title}`}><X size={15} /></button></article>}
    {(cues.length > 1 || sessionEnded && cues.length > 0 || dismissedCueIds.length > 0) && <button type="button" className="member-live-cue-history-toggle" aria-expanded={historyOpen} onClick={() => setHistoryOpen((value) => !value)}>{historyOpen ? 'Hide recent cues' : active.length ? `View ${active.length} active cues and history` : 'Review recent cues'} <ChevronDown size={13} /></button>}
    {(historyOpen || sessionEnded) && <div className="member-live-cue-history">{cues.slice(0, 8).map((cue) => <article key={cue.id}><span className={`cue-priority-dot priority-${cue.priority}`} /><div><b>{cue.title}</b>{cue.message && <p>{cue.message}</p>}<small>{cue.status === 'cancelled' ? 'Cancelled' : cueIsActive(cue) ? 'Active' : 'Expired'}</small></div>{cue.requires_acknowledgment && cueIsActive(cue) && <button type="button" disabled={Boolean(acking) || acknowledgments.some((ack) => ack.cue_id === cue.id && ack.user_id === user?.id)} onClick={() => void acknowledge(cue)}>{acknowledgments.some((ack) => ack.cue_id === cue.id && ack.user_id === user?.id) ? 'Acknowledged' : 'Acknowledge'}</button>}</article>)}</div>}
  </section>
}
