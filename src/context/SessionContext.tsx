import { useAuth, useSession as useClerkSession, useUser } from '@clerk/expo'
import React, { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  clearLocalSession, finishLocalSignOut, getLocalSession, markSignOutPending, pendingSignOut,
  saveGuestSession, saveSignedInSession, type LocalAuthSession,
} from '../storage/auth/sessionStore'
import { getActiveAccount, selectLocalSession } from '../auth/sessionPolicy'

interface ScanContext { bodySite: string; symptomNotes: string }

interface SessionContextValue {
  session: LocalAuthSession | null
  activeOwnerId: string
  isGuest: boolean
  isSignedIn: boolean
  isInitializing: boolean
  isClerkLoaded: boolean
  hasPendingSignIn: boolean
  signOutPending: boolean
  isCurrentOwner: () => boolean
  ownerKey: string | null
  startAccountAccess: () => void
  setGuestSession: () => Promise<void>
  signOutSession: () => Promise<void>
  setScanContext: (context: ScanContext) => void
  takeScanContext: () => ScanContext | null
}

const SessionContext = createContext<SessionContextValue | null>(null)

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, sessionId, signOut } = useAuth()
  const { isLoaded: isClerkSessionLoaded, session: clerkSession } = useClerkSession()
  const { user } = useUser()
  const [stored, setStored] = useState<LocalAuthSession | null>(null)
  const [isInitializing, setInitializing] = useState(true)
  const [locked, setLocked] = useState(false)
  const [guestPreference, setGuestPreference] = useState<boolean | null>(null)
  const lock = useRef(false)
  const signOutMode = useRef<'remote' | 'local' | null>(null)
  const writes = useRef<Promise<unknown>>(Promise.resolve())
  const currentToken = useRef<object | null>(null)
  const scanContext = useRef<{ token: object; data: ScanContext } | null>(null)
  const serialize = useCallback(<T,>(work: () => Promise<T>): Promise<T> => {
    const next = writes.current.then(work, work)
    writes.current = next.catch(() => {})
    return next
  }, [])

  useEffect(() => {
    let mounted = true
    void Promise.all([getLocalSession(), pendingSignOut()]).then(([session, pending]) => {
      if (!mounted || lock.current) return
      if (pending) {
        signOutMode.current = pending
        lock.current = true
        setLocked(true)
      } else {
        setStored(session)
      }
    }).catch(() => {
      if (mounted) {
        signOutMode.current = 'remote'
        lock.current = true
        setLocked(true)
      }
    }).finally(() => {
      if (mounted) setInitializing(false)
    })
    return () => { mounted = false }
  }, [])

  const isClerkLoaded = isLoaded && isClerkSessionLoaded
  const clerkStatus = clerkSession?.status
  const resourceSessionId = clerkSession?.id
  const resourceUserId = clerkSession?.user?.id
  const activeAccount = useMemo(() => getActiveAccount({
    isLoaded: isClerkLoaded, isSignedIn, userId, sessionId, status: clerkStatus,
    resourceSessionId, resourceUserId,
  }), [isClerkLoaded, isSignedIn, userId, sessionId, clerkStatus, resourceSessionId, resourceUserId])

  const liveSession = useMemo<LocalAuthSession | null>(() => {
    if (!activeAccount) return null
    const { userId } = activeAccount
    const matching = user?.id === userId ? user : null
    const fallback = stored?.role === 'signed_in' && stored.userId === userId ? stored : null
    return {
      role: 'signed_in',
      userId,
      email: matching?.primaryEmailAddress?.emailAddress ?? fallback?.email ?? null,
      fullName: matching?.fullName ?? fallback?.fullName ?? null,
      username: matching?.username ?? fallback?.username ?? null,
      lastSyncAt: fallback?.lastSyncAt ?? new Date().toISOString(),
    }
  }, [activeAccount, user, stored])

  const prefersGuest = guestPreference ?? stored?.role === 'guest'

  useEffect(() => {
    if (locked || isInitializing || prefersGuest) return
    if (liveSession) {
      const { userId, email, fullName, username } = liveSession
      if (stored?.userId === userId && stored.email === email && stored.fullName === fullName && stored.username === username) return
      let current = true
      void serialize(async () => {
        if (!current || lock.current) return
        const saved = await saveSignedInSession({ id: userId, email, fullName, username })
        if (current && !lock.current) setStored(saved)
      }).catch(() => {})
      return () => { current = false }
    }
    if (isClerkLoaded && isSignedIn === false && stored?.role === 'signed_in') {
      setStored(null)
      void serialize(clearLocalSession).catch(() => {})
    }
  }, [isClerkLoaded, isSignedIn, liveSession, stored, locked, isInitializing, prefersGuest, serialize])

  const session = selectLocalSession(locked, isInitializing, liveSession, stored, prefersGuest)
  const ownerKey = session ? session.role + ':' + session.userId + ':' +
    (session.role === 'signed_in' ? activeAccount?.sessionId ?? '' : '') : null
  // Each owner lifetime gets a distinct token, including A → B → A.
  const token = useMemo(() => ownerKey === null ? null : {}, [ownerKey])
  useLayoutEffect(() => {
    currentToken.current = token
    if (scanContext.current?.token !== token) scanContext.current = null
    return () => { currentToken.current = null }
  }, [token])
  const isCurrentOwner = useCallback(() => token !== null && currentToken.current === token, [token])

  const setScanContext = useCallback((data: ScanContext) => {
    if (token && isCurrentOwner()) scanContext.current = { token, data }
  }, [token, isCurrentOwner])
  const takeScanContext = useCallback(() => {
    if (!isCurrentOwner() || scanContext.current?.token !== token) return null
    const data = scanContext.current?.data ?? null
    scanContext.current = null
    return data
  }, [token, isCurrentOwner])

  const startAccountAccess = useCallback(() => setGuestPreference(false), [])

  const setGuestSession = useCallback(async () => {
    if (lock.current || (liveSession && !prefersGuest)) {
      throw new Error('Finish signing out before starting guest mode')
    }
    // A guest selection made during Clerk restore stays in effect until auth is requested.
    setGuestPreference(true)
    try {
      const saved = await serialize(saveGuestSession)
      if (!lock.current) setStored(saved)
    } catch (error) {
      setGuestPreference(guestPreference)
      throw error
    }
  }, [guestPreference, liveSession, prefersGuest, serialize])

  const signOutSession = useCallback(async () => {
    currentToken.current = null
    lock.current = true
    setLocked(true)
    setStored(null)
    const mode = signOutMode.current ?? (isSignedIn || stored?.role === 'signed_in' ? 'remote' : 'local')
    signOutMode.current = mode
    await serialize(async () => {
      await markSignOutPending(mode)
      await clearLocalSession()
      if (mode === 'remote') await signOut()
      await finishLocalSignOut()
    })
    signOutMode.current = null
    lock.current = false
    setLocked(false)
  }, [isSignedIn, stored?.role, serialize, signOut])

  return (
    <SessionContext.Provider value={{
      session, activeOwnerId: session?.userId ?? '', isGuest: session?.role === 'guest',
      isSignedIn: session?.role === 'signed_in', isInitializing, isClerkLoaded,
      hasPendingSignIn: isClerkLoaded && clerkStatus === 'pending', signOutPending: locked, ownerKey, isCurrentOwner,
      startAccountAccess, setGuestSession, signOutSession, setScanContext, takeScanContext,
    }}>
      {children}
    </SessionContext.Provider>
  )
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext)
  if (!context) throw new Error('useSession must be used within a SessionProvider')
  return context
}

// Remount private screens on owner changes so cached rows, modals and scans never cross accounts.
export function ownerScreen(Screen: React.ComponentType) {
  return function OwnerScreen() {
    const { ownerKey } = useSession()
    return ownerKey === null ? null : <Screen key={ownerKey} />
  }
}
