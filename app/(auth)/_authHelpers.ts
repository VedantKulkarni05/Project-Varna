import type { Router } from 'expo-router'
import type { SQLiteDatabase } from 'expo-sqlite'

export function isSessionExistsError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false
  const err = error as { code?: string; message?: string }
  return (
    err.code === 'session_exists' ||
    /already\s+signed\s+in/i.test(err.message ?? '')
  )
}

export function getAuthErrorMessage(
  error: unknown,
  fallback = 'An unexpected error occurred. Please try again.',
): string {
  if (error instanceof Error) return error.message
  if (
    error &&
    typeof error === 'object' &&
    'message' in error &&
    typeof (error as { message: unknown }).message === 'string'
  ) {
    return (error as { message: string }).message
  }
  return fallback
}

export function generateFallbackUsername(name: string, email: string): string {
  const cleanName = (name || '').toLowerCase().replace(/[^a-z0-9_]/g, '')
  const cleanEmail = (email || '').split('@')[0].toLowerCase().replace(/[^a-z0-9_]/g, '')
  const base = cleanName.length >= 3 ? cleanName : cleanEmail.length >= 3 ? cleanEmail : 'user'
  const truncated = base.slice(0, 15)
  const suffix = Math.floor(1000 + Math.random() * 9000)
  return `${truncated}_${suffix}`
}

export interface PostAuthParams {
  db: SQLiteDatabase
  router: Router
  setSignedInSession: (user: {
    id: string
    email?: string | null
    fullName?: string | null
    username?: string | null
  }) => Promise<void>
  mergeGuestScans: (db: SQLiteDatabase, ownerId: string) => Promise<unknown>
  targetUserId?: string
  userId?: string | null
  user?: {
    id?: string
    fullName?: string | null
    firstName?: string | null
    lastName?: string | null
    username?: string | null
    primaryEmailAddress?: { emailAddress?: string | null } | null
  } | null
  session?: {
    user?: { id?: string }
  } | null
  client?: {
    sessions?: {
      id: string
      user?: { id?: string } | null
    }[]
  } | null
  createdSessionId?: string | null
  emailAddress?: string | null
  fullName?: string | null
  username?: string | null
}

export async function completeAuthAndNavigate({
  db,
  router,
  setSignedInSession,
  mergeGuestScans,
  targetUserId,
  userId,
  user,
  session,
  client,
  createdSessionId,
  emailAddress,
  fullName,
  username,
}: PostAuthParams): Promise<void> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Haptics = require('expo-haptics')
    void Haptics.notificationAsync?.(Haptics.NotificationFeedbackType?.Success)
  } catch {}

  const finalUserId =
    targetUserId ||
    userId ||
    user?.id ||
    session?.user?.id ||
    client?.sessions?.find((s) => s.id === createdSessionId)?.user?.id

  if (finalUserId) {
    try {
      await setSignedInSession({
        id: finalUserId,
        email: emailAddress || user?.primaryEmailAddress?.emailAddress || null,
        fullName:
          fullName ||
          user?.fullName ||
          [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
          null,
        username: username || user?.username || null,
      })
      await mergeGuestScans(db, finalUserId)
    } catch (err) {
      console.warn('[Auth] Guest scan merge / session save failed:', err)
    }
  }

  router.replace('/(tabs)')
}
