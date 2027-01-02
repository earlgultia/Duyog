import { useRegisterSW } from 'virtual:pwa-register/react'
import { useCallback, useEffect, useRef, useState } from 'react'

export function PwaStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  const registrationRef = useRef<ServiceWorkerRegistration | undefined>(undefined)
  const updateCheckInFlight = useRef(false)
  const wasBackgrounded = useRef(false)
  const checkForUpdate = useCallback(() => {
    const registration = registrationRef.current
    if (!registration || updateCheckInFlight.current || !navigator.onLine) return
    updateCheckInFlight.current = true
    void registration.update().catch(() => {}).finally(() => { updateCheckInFlight.current = false })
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
    let timer = 0
    const scheduleCheck = () => {
      window.clearTimeout(timer)
      if (document.visibilityState !== 'visible' || !navigator.onLine) return
      timer = window.setTimeout(() => {
        checkForUpdate()
        scheduleCheck()
      }, 60_000 + Math.random() * 30_000)
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkForUpdate()
        scheduleCheck()
        if (wasBackgrounded.current && needRefresh) {
          wasBackgrounded.current = false
          void updateServiceWorker(true)
        }
      } else {
        wasBackgrounded.current = true
        window.clearTimeout(timer)
      }
    }
    const onFocus = () => { checkForUpdate(); scheduleCheck() }
    const onOnline = () => { update(); checkForUpdate(); scheduleCheck() }
    const onOffline = () => { update(); window.clearTimeout(timer) }
    scheduleCheck()
    window.addEventListener('online', onOnline)
    window.addEventListener('focus', onFocus)
    window.addEventListener('offline', onOffline)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('focus', onFocus)
      window.removeEventListener('offline', onOffline)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [checkForUpdate, needRefresh, updateServiceWorker])

  useEffect(() => {
    if (!needRefresh || !wasBackgrounded.current || document.visibilityState !== 'visible') return
    wasBackgrounded.current = false
    void updateServiceWorker(true)
  }, [needRefresh, updateServiceWorker])

  if (online && !needRefresh) return null
  return <aside className="pwa-status" role="status">
    <span>{needRefresh ? 'A PRAISELY update is ready.' : 'You are offline. Cached app files are available; live rooms need a connection.'}</span>
    {needRefresh && <button className="button button-primary pwa-update-button" onClick={() => void updateServiceWorker(true)}>Update now</button>}
  </aside>
}
