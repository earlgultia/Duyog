import { useEffect, useRef, useState } from 'react'
import { Download, Share, X } from 'lucide-react'

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export function InstallAppButton() {
  const promptRef = useRef<InstallPromptEvent | null>(null)
  const [ios, setIos] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [showInstructions, setShowInstructions] = useState(false)

  useEffect(() => {
    const isAppleMobile = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    setIos(isAppleMobile)
    setInstalled(isStandalone)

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

  async function install() {
    if (ios) { setShowInstructions(true); return }
    if (!promptRef.current) { setShowInstructions(true); return }
    const promptEvent = promptRef.current
    promptRef.current = null
    try {
      await promptEvent.prompt()
      const choice = await promptEvent.userChoice
      if (choice.outcome === 'accepted') setInstalled(true)
    } catch {
      setShowInstructions(true)
    }
  }

  if (installed) return null

  return <>
    <button className="install-app-button" onClick={() => void install()} aria-label="Install PRAISELY on this device"><Download size={15} /><span>Install app</span></button>
    {showInstructions && <div className="install-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setShowInstructions(false) }}>
      <section className="install-dialog" role="dialog" aria-modal="true" aria-labelledby="install-dialog-title" aria-describedby="install-dialog-description">
        <button className="install-dialog-close" onClick={() => setShowInstructions(false)} aria-label="Close install instructions"><X size={17} /></button>
        <span className="install-dialog-icon">{ios ? <Share size={19} /> : <Download size={19} />}</span>
        <p className="eyebrow"><span className="eyebrow-dot" /> PRAISELY APP</p>
        <h2 id="install-dialog-title">{ios ? 'Add PRAISELY to your Home Screen.' : 'Install PRAISELY on your device.'}</h2>
        <p id="install-dialog-description">{ios ? 'In Safari, tap the Share button, then choose Add to Home Screen. Turn on Open as Web App if it appears, then tap Add.' : 'Open your browser menu and choose Install app or Add to Home screen. If the install option is missing, open this page in Chrome and try again.'}</p>
        {ios && <div className="install-share-hint"><Share size={16} /><span>Look for the Share button in Safari’s toolbar.</span></div>}
        <button className="button button-primary install-dialog-done" onClick={() => setShowInstructions(false)}>Got it</button>
      </section>
    </div>}
  </>
}
