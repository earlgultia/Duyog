import { useRegisterSW } from 'virtual:pwa-register/react'
import { useCallback, useEffect, useRef, useState } from 'react'

export function PwaStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const checkForUpdate = useCallback(() => {
    void registrationRef.current?.update().catch(() => {})
  }, [])
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({
    immediate: true,
    onRegisteredSW: (_serviceWorkerUrl, registration) => {
      registrationRef.current = registration
      void registration?.update().catch(() => {})
    },
  })

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkForUpdate()
    }
    const interval = window.setInterval(checkForUpdate, 60_000)
    window.addEventListener('online', update)
    window.addEventListener('online', checkForUpdate)
    window.addEventListener('focus', checkForUpdate)
    window.addEventListener('offline', update)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('online', update)
      window.removeEventListener('online', checkForUpdate)
      window.removeEventListener('focus', checkForUpdate)
      window.removeEventListener('offline', update)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [checkForUpdate])

  if (online && !needRefresh) return null
  return <aside className="pwa-status" role="status">
    <span>{needRefresh ? 'A PRAISELY update is ready.' : 'You are offline. Cached app files are available; live rooms need a connection.'}</span>
    {needRefresh && <button className="button button-primary pwa-update-button" onClick={() => void updateServiceWorker(true)}>Update now</button>}
  </aside>
}
