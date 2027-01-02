import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'

const storageKey = 'praisely-cookie-consent-v1'
const openSettingsEvent = 'praisely:open-cookie-settings'

type CookieChoice = {
  version: 1
  necessary: true
  analytics: boolean
  personalization: boolean
  savedAt: string
}

function readChoice(): CookieChoice | null {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return null
    const value = JSON.parse(raw) as Partial<CookieChoice>
    if (value.version !== 1 || typeof value.analytics !== 'boolean' || typeof value.personalization !== 'boolean') return null
    return { version: 1, necessary: true, analytics: value.analytics, personalization: value.personalization, savedAt: typeof value.savedAt === 'string' ? value.savedAt : '' }
  } catch {
    return null
  }
}

export function openCookieSettings() {
  window.dispatchEvent(new Event(openSettingsEvent))
}

export function CookieConsent() {
  const { pathname } = useLocation()
  const [choice, setChoice] = useState<CookieChoice | null>(readChoice)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [analytics, setAnalytics] = useState(false)
  const [personalization, setPersonalization] = useState(false)

  useEffect(() => {
    const open = () => {
      const saved = readChoice()
      setAnalytics(saved?.analytics ?? false)
      setPersonalization(saved?.personalization ?? false)
      setSettingsOpen(true)
    }
    window.addEventListener(openSettingsEvent, open)
    return () => window.removeEventListener(openSettingsEvent, open)
  }, [])

  useEffect(() => {
    if (!settingsOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSettingsOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [settingsOpen])

  function saveChoice(nextAnalytics: boolean, nextPersonalization: boolean) {
    const next: CookieChoice = { version: 1, necessary: true, analytics: nextAnalytics, personalization: nextPersonalization, savedAt: new Date().toISOString() }
    try { window.localStorage.setItem(storageKey, JSON.stringify(next)) } catch { /* Consent can still be applied for this page view when storage is unavailable. */ }
    setChoice(next)
    setSettingsOpen(false)
  }

  const immersiveSession = /\/sessions\/[^/]+\/(display|projector)$/.test(pathname)
  if (immersiveSession) return null

  return <>
    {!choice && <aside className="cookie-banner" aria-label="Cookie and storage choices">
      <div className="cookie-banner-copy">
        <span className="cookie-kicker">YOUR PRIVACY CHOICES</span>
        <p>Praisely uses essential browser storage for sign-in, saved drafts, and this choice. We don’t currently run analytics or advertising cookies.</p>
        <Link to="/cookies">Read our Cookie Policy</Link>
      </div>
      <div className="cookie-banner-actions">
        <button type="button" className="cookie-settings-button" onClick={() => { setAnalytics(false); setPersonalization(false); setSettingsOpen(true) }}>Settings</button>
        <button type="button" className="cookie-reject-button" onClick={() => saveChoice(false, false)}>Essential only</button>
        <button type="button" className="cookie-accept-button" onClick={() => saveChoice(true, true)}>Accept all</button>
      </div>
    </aside>}
    {settingsOpen && <div className="cookie-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false) }}>
      <section className="cookie-modal" role="dialog" aria-modal="true" aria-labelledby="cookie-modal-title" aria-describedby="cookie-modal-description">
        <button type="button" className="cookie-modal-close" aria-label="Close cookie settings" onClick={() => setSettingsOpen(false)}>×</button>
        <span className="cookie-kicker">PRAISELY PRIVACY</span>
        <h2 id="cookie-modal-title">Cookie settings</h2>
        <p id="cookie-modal-description">Essential browser storage keeps sign-in and core app features working. Praisely currently has no analytics or advertising cookie tools enabled; optional choices are saved for your account on this device.</p>
        <div className="cookie-choice-row">
          <div><b>Essential storage</b><span>Always active for sign-in, app operation, and your consent choice.</span></div>
          <span className="cookie-always-on">Always on</span>
        </div>
        <label className="cookie-choice-row" htmlFor="cookie-analytics">
          <div><b>Analytics</b><span>Allow optional usage measurement if Praisely adds it.</span></div>
          <input id="cookie-analytics" type="checkbox" checked={analytics} onChange={(event) => setAnalytics(event.target.checked)} />
        </label>
        <label className="cookie-choice-row" htmlFor="cookie-personalization">
          <div><b>Personalization</b><span>Allow optional personalization storage if Praisely adds it.</span></div>
          <input id="cookie-personalization" type="checkbox" checked={personalization} onChange={(event) => setPersonalization(event.target.checked)} />
        </label>
        <div className="cookie-modal-actions">
          <button type="button" className="cookie-reject-button" onClick={() => saveChoice(false, false)}>Essential only</button>
          <button type="button" className="cookie-accept-button" onClick={() => saveChoice(analytics, personalization)}>Save choices</button>
        </div>
        <Link className="cookie-modal-policy-link" to="/cookies" onClick={() => setSettingsOpen(false)}>Read the Cookie Policy</Link>
      </section>
    </div>}
  </>
}
