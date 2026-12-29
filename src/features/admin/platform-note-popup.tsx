import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, BellRing, X } from 'lucide-react'
import { supabase } from '../../lib/supabase/client'
import './platform-console.css'
import { useAuth } from '../auth/auth-provider'

type PublishedNote = { id: string; title: string; body: string; created_at: string }

export function PlatformNotePopup() {
  const { user, loading } = useAuth()
  const [notes, setNotes] = useState<PublishedNote[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [dismissed, setDismissed] = useState(false)

  useEffect(() => {
    let alive = true
    if (loading) return () => { alive = false }
    setNotes([])
    setCurrentIndex(0)
    setDismissed(false)
    if (!user || user.app_metadata?.platform_role === 'super_admin' || !supabase) return () => { alive = false }
    void supabase.functions.invoke<{ notes: PublishedNote[] }>('platform-admin', { body: { action: 'list-active-notes' } }).then(({ data, error }) => {
      if (!alive) return
      if (error) { console.error('Published platform notes could not be loaded:', error.message); return }
      setNotes(data?.notes ?? [])
    }).catch((error: unknown) => {
      if (alive) console.error('Published platform notes could not be loaded:', error)
    })
    return () => { alive = false }
  }, [loading, user?.id, user?.app_metadata?.platform_role])

  useEffect(() => {
    if (dismissed || !notes.length) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setDismissed(true) }
    window.addEventListener('keydown', closeOnEscape)
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', closeOnEscape) }
  }, [dismissed, notes.length])

  if (loading || !user || user.app_metadata?.platform_role === 'super_admin' || dismissed || !notes.length) return null
  const note = notes[currentIndex]
  if (!note) return null

  return createPortal(<div className="user-platform-note-backdrop"><section className="user-platform-note" role="dialog" aria-modal="true" aria-labelledby="user-platform-note-title"><button type="button" className="user-platform-note-close" onClick={() => setDismissed(true)} aria-label="Close note"><X size={18} /></button><span className="user-platform-note-icon"><BellRing size={20} /></span><p className="user-platform-note-kicker">PRAISELY NOTICE</p><h2 id="user-platform-note-title">{note.title}</h2><p className="user-platform-note-body">{note.body}</p><footer>{notes.length > 1 ? <><span className="user-platform-note-count">{currentIndex + 1} of {notes.length}</span><div><button type="button" disabled={currentIndex === 0} aria-label="Previous note" onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))}><ArrowLeft size={15} /></button><button type="button" disabled={currentIndex >= notes.length - 1} aria-label="Next note" onClick={() => setCurrentIndex((index) => Math.min(notes.length - 1, index + 1))}><ArrowRight size={15} /></button></div></> : <span className="user-platform-note-count">FROM THE PRAISELY TEAM</span>}<button type="button" className="user-platform-note-got-it" onClick={() => setDismissed(true)}>Got it</button></footer></section></div>, document.body)
}
