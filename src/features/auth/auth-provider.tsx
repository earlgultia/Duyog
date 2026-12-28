import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'

type AuthValue = { user: User | null; session: Session | null; loading: boolean; signOut: () => Promise<void> }
const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let alive = true
    let unsubscribe = () => {}
    void import('../../lib/supabase/client').then(({ supabase }) => {
      if (!alive || !supabase) { if (alive) setLoading(false); return }
      void supabase.auth.getSession().then(({ data, error }) => {
        if (!alive) return
        if (error) console.error('Could not restore the Supabase session:', error.message)
        setSession(data.session)
        setLoading(false)
      })
      const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => {
        setSession(nextSession)
        setLoading(false)
      })
      unsubscribe = () => subscription.unsubscribe()
    })
    return () => { alive = false; unsubscribe() }
  }, [])

  const signOut = async () => {
    const { supabase } = await import('../../lib/supabase/client')
    if (supabase) {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
    }
  }
  const value = useMemo(() => ({ user: session?.user ?? null, session, loading, signOut }), [session, loading])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
