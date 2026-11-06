import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import {
  clearLocalSession,
  getLocalSession,
  saveGuestSession,
  saveSignedInSession,
  type LocalAuthSession,
} from '../storage'

export interface SessionContextValue {
  session: LocalAuthSession | null
  activeOwnerId: string
  isGuest: boolean
  isSignedIn: boolean
  isInitializing: boolean
  setGuestSession: () => Promise<void>
  setSignedInSession: (user: {
    id: string
    email?: string | null
    fullName?: string | null
    username?: string | null
  }) => Promise<void>
  signOutSession: () => Promise<void>
  refreshSession: () => Promise<void>
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<LocalAuthSession | null>(null)
  const [isInitializing, setIsInitializing] = useState(true)

  const refreshSession = useCallback(async () => {
    try {
      const stored = await getLocalSession()
      setSession(stored)
    } finally {
      setIsInitializing(false)
    }
  }, [])

  useEffect(() => {
    void refreshSession()
  }, [refreshSession])

  const handleSetGuestSession = useCallback(async () => {
    const saved = await saveGuestSession()
    setSession(saved)
  }, [])

  const handleSetSignedInSession = useCallback(
    async (user: {
      id: string
      email?: string | null
      fullName?: string | null
      username?: string | null
    }) => {
      const saved = await saveSignedInSession(user)
      setSession(saved)
    },
    [],
  )

  const handleSignOutSession = useCallback(async () => {
    await clearLocalSession()
    setSession(null)
  }, [])

  const value = useMemo<SessionContextValue>(() => {
    const activeOwnerId =
      session?.role === 'signed_in' ? (session.userId ?? '') : ''
    const isGuest = session?.role === 'guest'
    const isSignedIn = session?.role === 'signed_in'

    return {
      session,
      activeOwnerId,
      isGuest,
      isSignedIn,
      isInitializing,
      setGuestSession: handleSetGuestSession,
      setSignedInSession: handleSetSignedInSession,
      signOutSession: handleSignOutSession,
      refreshSession,
    }
  }, [
    session,
    isInitializing,
    handleSetGuestSession,
    handleSetSignedInSession,
    handleSignOutSession,
    refreshSession,
  ])

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  )
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext)
  if (!context) {
    throw new Error('useSession must be used within a SessionProvider')
  }
  return context
}

