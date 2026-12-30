import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import QrScanner from 'qr-scanner'
import { ArrowLeft, Camera, ImagePlus, ScanLine } from 'lucide-react'
import { LoadingEqualizer as LoaderCircle } from '../../components/ui/loading-equalizer'
import { ButtonLink } from '../../components/ui/button'

function invitationPath(value: string) {
  try {
    const scanned = new URL(value.trim(), window.location.origin)
    if (scanned.origin !== window.location.origin) return null
    const match = scanned.pathname.match(/^\/join\/([A-Za-z0-9_-]{20,100})\/?$/)
    return match ? `/join/${match[1]}` : null
  } catch { return null }
}

export function QrScanPage() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const scannerRef = useRef<QrScanner | null>(null)
  const handledRef = useRef(false)
  const navigate = useNavigate()
  const [cameraActive, setCameraActive] = useState(false)
  const [error, setError] = useState('')
  const [working, setWorking] = useState(false)

  function handleCode(value: string) {
    const path = invitationPath(value)
    if (!path) { setError('This QR code is not a valid PRAISELY room invitation.'); return }
    handledRef.current = true
    scannerRef.current?.stop()
    navigate(path)
  }

  useEffect(() => {
    if (!cameraActive || !videoRef.current) return
    handledRef.current = false
    const scanner = new QrScanner(videoRef.current, (result) => {
      if (!handledRef.current) handleCode(result.data)
    }, { preferredCamera: 'environment', highlightScanRegion: true, highlightCodeOutline: true, returnDetailedScanResult: true })
    scannerRef.current = scanner
    void scanner.start().catch((cause: unknown) => {
      setError(cause instanceof Error ? `Camera could not start: ${cause.message}` : 'Camera access was denied or is unavailable.')
      setCameraActive(false)
    })
    return () => { scanner.destroy(); if (scannerRef.current === scanner) scannerRef.current = null }
  }, [cameraActive])

  async function scanImage(file?: File) {
    if (!file) return
    setWorking(true); setError('')
    try {
      const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true })
      handleCode(result.data)
    } catch { setError('No readable QR code was found in that image.') }
    setWorking(false)
  }

  return <main className="song-page"><header className="song-topbar"><Link className="brand" to="/dashboard"><img className="app-brand-icon" src="/praisely-app-icon-v5-512.png" alt="" aria-hidden="true" /><span>PRAISELY</span></Link><nav><Link to="/dashboard">Workspace</Link><span>Join a room</span></nav></header><div className="song-content qr-scan-content"><Link className="song-back" to="/dashboard"><ArrowLeft size={14} /> Workspace</Link><p className="eyebrow"><span className="eyebrow-dot" /> TEAM INVITATION</p><h1>Scan to join.</h1><p className="song-subtitle">Scan a PRAISELY room invitation. You’ll need to sign in before joining the team.</p>{error && <div className="song-error" role="alert">{error}</div>}<section className="qr-scan-card">{cameraActive ? <div className="qr-camera-frame"><video ref={videoRef} muted playsInline /><div className="qr-camera-target" /><span><ScanLine size={15} /> Aim at the room invitation QR code</span></div> : <div className="qr-camera-empty"><span><Camera size={23} /></span><b>Use your device camera</b><small>Camera access works on HTTPS sites and localhost.</small></div>}<div className="qr-scan-actions">{cameraActive ? <button className="button button-secondary" onClick={() => setCameraActive(false)}>Stop camera</button> : <button className="button button-primary" onClick={() => { setError(''); setCameraActive(true) }}><Camera size={15} /> Open camera</button>}<label className="button button-secondary qr-image-button">{working ? <LoaderCircle className="spin" size={15} /> : <ImagePlus size={15} />} Scan an image<input type="file" accept="image/*" disabled={working} onChange={(event) => { void scanImage(event.target.files?.[0]); event.currentTarget.value = '' }} /></label></div></section><div className="qr-scan-help"><p>Already have an invitation link?</p><ButtonLink to="/rooms" variant="ghost">Open your rooms <ArrowLeft size={13} /></ButtonLink></div></div></main>
}
