import type { LocalAuthSession } from '../storage/auth/sessionStore'

interface ClerkIdentity {
  isLoaded: boolean
  isSignedIn?: boolean
  userId?: string | null
  sessionId?: string | null
  resourceSessionId?: string | null
  resourceUserId?: string | null
  status?: string | null
}

export function getActiveAccount(identity: ClerkIdentity) {
  const { isLoaded, isSignedIn, userId, sessionId, status, resourceSessionId, resourceUserId } = identity
  if (!isLoaded || !isSignedIn || status !== 'active' || !userId || !sessionId) return null
  if (sessionId !== resourceSessionId || userId !== resourceUserId) return null
  return { userId, sessionId }
}

export function selectLocalSession(
  locked: boolean,
  initializing: boolean,
  active: LocalAuthSession | null,
  stored: LocalAuthSession | null,
  prefersGuest: boolean,
): LocalAuthSession | null {
  if (locked || initializing) return null
  const guest = stored?.role === 'guest' ? stored : null
  return prefersGuest ? guest : active ?? guest
}

export function getStartupRoute({
  isSignedIn, isGuest, isClerkLoaded, hasPendingSignIn, showWelcomeWhileLoading,
}: {
  isSignedIn: boolean
  isGuest: boolean
  isClerkLoaded: boolean
  hasPendingSignIn: boolean
  showWelcomeWhileLoading: boolean
}) {
  if (isSignedIn) return '/(tabs)'
  if (isGuest) return '/(tabs)'
  if (hasPendingSignIn) return '/(auth)/login'
  if (isClerkLoaded || showWelcomeWhileLoading) return '/onboarding'
  return null
}
