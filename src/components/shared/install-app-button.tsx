import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { CircleCheck, Download, Share, X } from 'lucide-react'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

type InstallPlatform = 'ios' | 'android' | 'other'
type NavigatorWithRelatedApps = Navigator & { getInstalledRelatedApps?: () => Promise<Array<{ platform: string }>> }

async function isPraiselyInstalled() {
  const getInstalledRelatedApps = (navigator as NavigatorWithRelatedApps).getInstalledRelatedApps
  if (!getInstalledRelatedApps) return false
  try {
    const installedApps = await getInstalledRelatedApps.call(navigator)
    return installedApps.some((app) => app.platform === 'webapp')
  } catch { return false }
}

export function InstallAppButton() {
  const promptRef = useRef<InstallPromptEvent | null>(null)
  const [platform, setPlatform] = useState<InstallPlatform>('other')
  const [inAppBrowser, setInAppBrowser] = useState(false)
  const [standalone, setStandalone] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [showAlreadyInstalled, setShowAlreadyInstalled] = useState(false)
  const [showInstructions, setShowInstructions] = useState(false)

  useEffect(() => {
    const userAgent = navigator.userAgent
    const isAppleMobile = /iPad|iPhone|iPod/i.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const isAndroid = /Android/i.test(userAgent)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    const embeddedBrowser = /FBAN|FBAV|FBIOS|FB_IAB|MessengerFor|Instagram|Line\/|Twitter/i.test(userAgent)
    setPlatform(isAppleMobile ? 'ios' : isAndroid ? 'android' : 'other')
    setInAppBrowser(embeddedBrowser)
    setStandalone(isStandalone)
    if (isAndroid && !isStandalone) void isPraiselyInstalled().then(setInstalled)

    function onBeforeInstallPrompt(event: Event) {
      event.preventDefault()
      promptRef.current = event as InstallPromptEvent
    }
    function onAppInstalled() {
      promptRef.current = null
      setInstalled(true)
      setShowInstructions(false)
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstallPrompt)
    window.addEventListener('appinstalled', onAppInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstallPrompt)
      window.removeEventListener('appinstalled', onAppInstalled)
    }
  }, [])

  useEffect(() => {
    if (!showInstructions && !showAlreadyInstalled) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') { setShowInstructions(false); setShowAlreadyInstalled(false) } }
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', closeOnEscape)
    }
  }, [showInstructions, showAlreadyInstalled])

  async function install() {
    if (installed || (platform === 'android' && await isPraiselyInstalled())) {
      setInstalled(true)
      setShowInstructions(false)
      setShowAlreadyInstalled(true)
      return
    }
    if (platform === 'ios' || inAppBrowser) { setShowInstructions(true); return }
    if (!promptRef.current) { setShowInstructions(true); return }
    const promptEvent = promptRef.current
    promptRef.current = null
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === 'accepted') setInstalled(true)
    } catch { setShowInstructions(true) }
  }

  if (standalone) return null
  const ios = platform === 'ios'
  const buttonLabel = installed ? 'Installed' : ios ? 'Add to Home Screen' : platform === 'android' ? 'Install' : 'Install app'
  const instructions = ios
    ? inAppBrowser
      ? ['In Messenger, open the page menu and choose Open in Safari.', 'In Safari, tap Share, then choose Add to Home Screen and tap Add.']
      : ['In Safari, tap the Share button.', 'Choose Add to Home Screen, then tap Add. Turn on Open as Web App if it appears.']
    : inAppBrowser
      ? ['Open the page menu in Messenger and choose Open in Chrome.', 'In Chrome, open the menu and tap Install app.']
      : platform === 'android'
        ? ['Open this page in Chrome.', 'Tap the browser menu, then choose Install app or Add to Home screen.']
        : ['Open the browser menu and choose Install app or Add to Home screen.', 'If the install option is unavailable, open the page in Chrome and try again.']

  return <>
    <button className={`install-app-button install-app-button-${platform}${installed ? ' is-installed' : ''}`} type="button" onClick={() => void install()} aria-label={installed ? 'PRAISELY is already installed' : `${buttonLabel} PRAISELY`}>{installed ? <CircleCheck size={15} /> : ios ? <Share size={15} /> : <Download size={15} />}<span>{buttonLabel}</span></button>
    {(showInstructions || showAlreadyInstalled) && createPortal(<div className="install-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) { setShowInstructions(false); setShowAlreadyInstalled(false) } }}>
      <section className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-dialog-title">
        <button className="install-dialog-close" type="button" onClick={() => { setShowInstructions(false); setShowAlreadyInstalled(false) }} aria-label="Close install instructions"><X size={17} /></button>
        <span className="install-dialog-icon">{showAlreadyInstalled ? <CircleCheck size={19} /> : ios ? <Share size={19} /> : <Download size={19} />}</span>
        <p className="eyebrow"><span className="eyebrow-dot" /> {showAlreadyInstalled ? 'READY TO OPEN' : 'PRAISELY APP'}</p>
        <h2 id="install-dialog-title">{showAlreadyInstalled ? 'PRAISELY is already installed.' : ios ? 'Add PRAISELY to your Home Screen.' : platform === 'android' ? 'Install PRAISELY on Android.' : 'Install PRAISELY on your device.'}</h2>
        {showAlreadyInstalled ? <p className="install-already-message">Open PRAISELY from your Android Home screen or app drawer.</p> : <>
          <ol className="install-instructions">{instructions.map((instruction, index) => <li key={instruction}><span>{index + 1}</span><p>{instruction}</p></li>)}</ol>
          {ios && <div className="install-share-hint"><Share size={16} /><span>The Share button is in Safari’s toolbar.</span></div>}
        </>}
        <button className="button button-primary install-dialog-done" type="button" onClick={() => { setShowInstructions(false); setShowAlreadyInstalled(false) }}>Got it</button>
      </section>
    </div>, document.body)}
  </>
}
