// Keeps track of "who is logged in" for the whole app.
//   session = the Supabase login session (token)
//   account = { profile, roleData } loaded from the database for that user
import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { fetchAccount, logoutUser } from '../services/authService'
import { AuthContext } from './authContextObject'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [sessionLoading, setSessionLoading] = useState(true)
  // Remember WHICH user the loaded account belongs to, so a logout/login never shows stale data.
  const [loaded, setLoaded] = useState({ userId: null, data: null, error: null })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionLoading(false)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession) // keep this callback tiny: no other Supabase calls in here
    })
    return () => subscription.unsubscribe()
  }, [])

  const userId = session?.user?.id ?? null

  useEffect(() => {
    if (!userId) return
    let cancelled = false
    fetchAccount(userId)
      .then((data) => !cancelled && setLoaded({ userId, data, error: null }))
      .catch((err) => !cancelled && setLoaded({ userId, data: null, error: err.message }))
    return () => {
      cancelled = true
    }
  }, [userId])

  const isCurrent = loaded.userId === userId
  const account = isCurrent ? loaded.data : null
  const accountError = isCurrent ? loaded.error : null
  const loading = sessionLoading || (userId !== null && !isCurrent)

  const refreshAccount = useCallback(async () => {
    if (!userId) return
    const data = await fetchAccount(userId)
    setLoaded({ userId, data, error: null })
  }, [userId])

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      account,
      accountError,
      loading,
      refreshAccount,
      signOut: logoutUser,
    }),
    [session, account, accountError, loading, refreshAccount]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
