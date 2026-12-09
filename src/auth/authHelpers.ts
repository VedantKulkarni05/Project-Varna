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
  if (isSessionExistsError(error)) {
    return 'A sign-in is already in progress. Close and reopen Varna to resume it.'
  }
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
