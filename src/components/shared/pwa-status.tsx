import { useRegisterSW } from 'virtual:pwa-register/react'
import { useEffect, useState } from 'react'

export function PwaStatus() {
  const [online, setOnline] = useState(navigator.onLine)
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW()

  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])

  if (online && !needRefresh) return null
  return <aside className="pwa-status" role="status">
    <span>{needRefresh ? 'A DUYOG update is ready.' : 'You are offline. Cached app files are available; live rooms need a connection.'}</span>
    {needRefresh && <button className="button button-secondary" onClick={() => void updateServiceWorker(true)}>Update now</button>}
  </aside>
}
