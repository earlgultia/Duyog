import { useEffect, useState, type CSSProperties, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Cookie, Save, SlidersHorizontal } from 'lucide-react'
import { openCookieSettings } from '../../components/shared/cookie-consent'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { z } from 'zod'
import { supabase } from '../../lib/supabase/client'
import { useAuth } from '../auth/auth-provider'
import { ChordProPreview } from '../songs/chordpro'

const roles = ['Lead Guitarist','Rhythm Guitarist','Bass Guitarist','Drummer','Keyboardist','Pianist','Lead Vocalist','Backing Vocalist','Worship Leader','Music Director','Sound Engineer','Other']
const preferencesSchema = z.object({
  fontSize: z.number().int().min(12).max(96),
  showChords: z.boolean(),
  transposeSemitones: z.number().int().min(-11).max(11),
  theme: z.enum(['dark','light','system']),
  autoScroll: z.boolean(),
  autoScrollSpeed: z.number().int().min(10).max(80),
  instrumentRole: z.string(),
})
type Preferences = z.infer<typeof preferencesSchema>
type DeviceOrientation = 'auto' | 'portrait' | 'landscape'
const defaults: Preferences = { fontSize: 28, showChords: true, transposeSemitones: 0, theme: 'dark', autoScroll: false, autoScrollSpeed: 25, instrumentRole: '' }
function settingsErrorMessage(error: unknown, fallback: string) { return error instanceof Error ? error.message : fallback }

export function SettingsPage() {
  const { user } = useAuth()
  const [values, setValues] = useState(defaults)
  const [devicePreferences, setDevicePreferences] = useState<{ keepAwake: boolean; orientation: DeviceOrientation }>({ keepAwake: false, orientation: 'auto' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [autoScrollSpeedAvailable, setAutoScrollSpeedAvailable] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    let alive = true
    async function load() {
      if (!supabase || !user) { setLoading(false); setError('Connect Supabase and sign in to save personal settings.'); return }
      try {
        let { data, error: loadError } = await supabase.from('member_preferences').select('font_size,show_chords,transpose_semitones,theme,auto_scroll,auto_scroll_speed,instrument_role,keep_screen_awake,orientation').eq('user_id', user.id).maybeSingle()
        if (loadError?.message.toLowerCase().includes('auto_scroll_speed')) {
          setAutoScrollSpeedAvailable(false)
          const fallback = await supabase.from('member_preferences').select('font_size,show_chords,transpose_semitones,theme,auto_scroll,instrument_role,keep_screen_awake,orientation').eq('user_id', user.id).maybeSingle()
          data = fallback.data as typeof data
          loadError = fallback.error
        } else setAutoScrollSpeedAvailable(true)
        if (!alive) return
        if (loadError) setError(loadError.message)
        else if (data) {
          setValues({ fontSize: data.font_size, showChords: data.show_chords, transposeSemitones: data.transpose_semitones, theme: data.theme, autoScroll: data.auto_scroll, autoScrollSpeed: 'auto_scroll_speed' in data ? data.auto_scroll_speed ?? 25 : 25, instrumentRole: data.instrument_role ?? '' })
          setDevicePreferences({ keepAwake: data.keep_screen_awake, orientation: data.orientation ?? 'auto' })
        }
        else setValues((current) => ({ ...current, instrumentRole: String(user.user_metadata.instrument_role ?? '') }))
      } catch (loadError) {
        if (alive) setError(settingsErrorMessage(loadError, 'Could not load your settings. Check your connection and try again.'))
      } finally {
        if (alive) setLoading(false)
      }
    }
    void load()
    return () => { alive = false }
  }, [user])
  function update<K extends keyof Preferences>(key: K, value: Preferences[K]) { setValues((current) => ({ ...current, [key]: value })); setMessage('') }
  function applyInstrumentPreset() {
    const role = values.instrumentRole.toLowerCase()
    const vocalist = role.includes('vocalist') || role.includes('worship leader')
    const drummer = role.includes('drummer')
    setValues((current) => ({ ...current, showChords: !vocalist && !drummer, fontSize: vocalist ? 36 : drummer ? 38 : 32 }))
    setMessage(`${values.instrumentRole} display preset applied. Save preferences to keep it.`)
    setError('')
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setError('')
    const parsed = preferencesSchema.safeParse(values)
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Check your settings.'); return }
    if (!supabase || !user) { setError('Connect Supabase and sign in before saving.'); return }
    setSaving(true)
    try {
      const { error: ensureError } = await supabase.from('member_preferences').upsert({ user_id: user.id }, { onConflict: 'user_id', ignoreDuplicates: true })
      let saveError = ensureError
      if (!saveError) {
        const result = await supabase.from('member_preferences').update({
          font_size: parsed.data.fontSize,
          show_chords: parsed.data.showChords,
          transpose_semitones: parsed.data.transposeSemitones,
          theme: parsed.data.theme,
          auto_scroll: parsed.data.autoScroll,
          ...(autoScrollSpeedAvailable ? { auto_scroll_speed: parsed.data.autoScrollSpeed } : {}),
          instrument_role: parsed.data.instrumentRole || null,
        }).eq('user_id', user.id)
        saveError = result.error
      }
      const { error: profileError } = saveError ? { error: null } : await supabase.from('profiles').update({ instrument_role: parsed.data.instrumentRole || null }).eq('id', user.id)
      if (saveError || profileError) setError(saveError?.message ?? profileError?.message ?? 'Settings could not be saved.')
      else setMessage('Your preferences are saved for your account.')
    } catch (saveError) {
      setError(settingsErrorMessage(saveError, 'Could not save your settings. Check your connection and try again.'))
    } finally {
      setSaving(false)
    }
  }
  if (loading) return <div className="song-loading full-height"><LoaderCircle className="spin" size={18} /> Loading your preferences...</div>
  return <main className="song-page"><header className="song-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><nav><Link to="/profile">Your profile</Link><span>Display settings</span></nav></header><div className="song-content settings-content"><Link className="song-back" to="/profile"><ArrowLeft size={14} /> Your profile</Link><p className="eyebrow"><span className="eyebrow-dot" /> PERSONAL DISPLAY</p><h1>Display settings.</h1><p className="song-subtitle">These choices affect your own musician display and stay private to your account.</p>{error && <div className="song-error" role="alert">{error}</div>}<form className="settings-form" onSubmit={submit}><section className="settings-card"><header><span className="settings-icon"><SlidersHorizontal size={17} /></span><div><h2>Reading preferences</h2><p>Make the live song display comfortable for you.</p></div></header><label className="setting-row"><span><b>Lyrics size</b><small>Choose a comfortable reading size.</small></span><div className="range-control"><input type="range" min="12" max="64" step="1" value={values.fontSize} onChange={(event) => update('fontSize', Number(event.target.value))} /><output>{values.fontSize}px</output></div></label><label className="setting-row"><span><b>Chord transposition</b><small>Transpose only the chords on your display.</small></span><div className="transpose-control"><button type="button" aria-label="Transpose down" disabled={values.transposeSemitones <= -11} onClick={() => update('transposeSemitones', values.transposeSemitones - 1)}>−</button><output aria-live="polite">{values.transposeSemitones > 0 ? `+${values.transposeSemitones}` : values.transposeSemitones} semitones</output><button type="button" aria-label="Transpose up" disabled={values.transposeSemitones >= 11} onClick={() => update('transposeSemitones', values.transposeSemitones + 1)}>+</button><button type="button" className="reset-transpose" disabled={values.transposeSemitones === 0} onClick={() => update('transposeSemitones', 0)}>Reset</button></div></label><label className="setting-row"><span><b>Show chords</b><small>Display chords above the lyrics.</small></span><input className="settings-checkbox" type="checkbox" checked={values.showChords} onChange={(event) => update('showChords', event.target.checked)} /></label><label className="setting-row"><span><b>Theme</b><small>Choose the presentation display appearance.</small></span><select value={values.theme} onChange={(event) => update('theme', event.target.value as Preferences['theme'])}><option value="dark">Dark</option><option value="light">Light</option><option value="system">Use device setting</option></select></label><label className="setting-row"><span><b>Instrument or ministry role</b><small>Shown to your worship team.</small></span><select value={values.instrumentRole} onChange={(event) => update('instrumentRole', event.target.value)}><option value="">Choose role</option>{roles.map((role) => <option key={role}>{role}</option>)}</select></label>{values.instrumentRole && <div className="instrument-preset-row"><span>Apply a display layout for {values.instrumentRole}.</span><button className="button button-secondary" type="button" onClick={applyInstrumentPreset}>Apply role preset</button></div>}<label className="setting-row"><span><b>Auto-scroll</b><small>Allow the display to scroll long sections gradually.</small></span><input className="settings-checkbox" type="checkbox" checked={values.autoScroll} onChange={(event) => update('autoScroll', event.target.checked)} /></label><label className="setting-row"><span><b>Auto-scroll speed</b><small>Choose how quickly the song moves upward during a live display.</small></span><div className="range-control"><input type="range" min="10" max="80" step="5" disabled={!autoScrollSpeedAvailable} value={values.autoScrollSpeed} onChange={(event) => update('autoScrollSpeed', Number(event.target.value))} /><output>{values.autoScrollSpeed} px/s</output>{!autoScrollSpeedAvailable && <small className="settings-migration-note">Apply migration 033 to enable saved speed controls.</small>}</div></label></section><section className={`settings-display-preview theme-${values.theme}`} aria-label="Live display preview"><header><span>LIVE DISPLAY PREVIEW</span><small>{values.showChords ? 'Chords on' : 'Lyrics only'} · {values.transposeSemitones > 0 ? `+${values.transposeSemitones}` : values.transposeSemitones} semitones</small></header><div className="settings-display-preview-copy"><span>VERSE 1</span><h2>Grace for today</h2><div style={{ '--settings-preview-font-size': `${values.fontSize}px` } as CSSProperties}><ChordProPreview text="[C]You are near [Am]when I need [F]You [G]most" showChords={values.showChords} transpose={values.transposeSemitones} /></div></div></section><div className="settings-footer">{message && <span className="settings-success">{message}</span>}<button className="button button-primary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={15} /> : <Save size={14} />} Save preferences</button></div></form><DevicePreferenceControls userId={user?.id} initialKeepAwake={devicePreferences.keepAwake} initialOrientation={devicePreferences.orientation} /><section className="settings-card private-note-explainer"><h2>Private song notes</h2><p>Notes you add in a live member display are stored in your account and are never shown to other team members.</p></section><section className="settings-card settings-privacy-card"><header><span className="settings-icon"><Cookie size={17} /></span><div><h2>Privacy and cookies</h2><p>Review privacy details and update your cookie choices on this device.</p></div></header><div className="settings-privacy-actions"><Link to="/privacy">Data Privacy Policy</Link><Link to="/cookies">Cookie Policy</Link><button type="button" onClick={openCookieSettings}>Cookie settings</button></div></section></div></main>
}

function DevicePreferenceControls({ userId, initialKeepAwake, initialOrientation }: { userId?: string; initialKeepAwake: boolean; initialOrientation: DeviceOrientation }) {
  const [keepAwake, setKeepAwake] = useState(initialKeepAwake)
  const [orientation, setOrientation] = useState<DeviceOrientation>(initialOrientation)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setMessage('')
    if (!supabase || !userId) { setSaving(false); setError('Connect Supabase and sign in before saving.'); return }
    try {
      const { error: ensureError } = await supabase.from('member_preferences').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true })
      const { error: saveError } = ensureError ? { error: ensureError } : await supabase.from('member_preferences').update({ keep_screen_awake: keepAwake, orientation }).eq('user_id', userId)
      if (saveError) setError(saveError.message)
      else setMessage('Device display preferences saved.')
    } catch (saveError) {
      setError(settingsErrorMessage(saveError, 'Could not save device settings. Check your connection and try again.'))
    } finally {
      setSaving(false)
    }
  }
  return <form className="settings-card device-settings-card" onSubmit={(event) => void save(event)}><header><span className="settings-icon"><SlidersHorizontal size={17} /></span><div><h2>Device display</h2><p>Applied while you follow a live presentation.</p></div></header><label className="setting-row"><span><b>Keep screen awake</b><small>Request a wake lock while the member display is open, where supported.</small></span><input className="settings-checkbox" type="checkbox" checked={keepAwake} onChange={(event) => setKeepAwake(event.target.checked)} /></label><label className="setting-row"><span><b>Screen orientation</b><small>Some browsers only allow locking orientation in an installed app.</small></span><select value={orientation} onChange={(event) => setOrientation(event.target.value as typeof orientation)}><option value="auto">Follow device</option><option value="portrait">Portrait</option><option value="landscape">Landscape</option></select></label>{error && <div className="song-error" role="alert">{error}</div>}<footer>{message && <span className="settings-success">{message}</span>}<button className="button button-secondary" disabled={saving}>{saving ? <LoaderCircle className="spin" size={14} /> : <Save size={14} />} Save device preferences</button></footer></form>
}
