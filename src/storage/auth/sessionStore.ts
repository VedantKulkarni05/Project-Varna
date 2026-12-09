import type * as SecureStore from 'expo-secure-store'

export const LOCAL_AUTH_SESSION_KEY = 'varna_auth_session'

export interface LocalAuthSession {
  role: 'signed_in' | 'guest'
  userId: string
  email: string | null
  fullName: string | null
  username: string | null
  lastSyncAt: string
}

export interface SessionStorageDriver {
  getItemAsync: (
    key: string,
    options?: SecureStore.SecureStoreOptions,
  ) => Promise<string | null>
  setItemAsync: (
    key: string,
    value: string,
    options?: SecureStore.SecureStoreOptions,
  ) => Promise<void>
  deleteItemAsync: (
    key: string,
    options?: SecureStore.SecureStoreOptions,
  ) => Promise<void>
}

/**
 * Statically typed equivalent of SecureStore.AFTER_FIRST_UNLOCK.
 * Used for iOS Keychain accessibility to protect encrypted session tokens
 * after first device unlock, while keeping headless Node.js test runs native-free.
 */
export const KEYCHAIN_AFTER_FIRST_UNLOCK: SecureStore.KeychainAccessibilityConstant = 1

function getSecureStoreOptions(): SecureStore.SecureStoreOptions {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const secureStore = require('expo-secure-store')
    return {
      keychainAccessible: secureStore.AFTER_FIRST_UNLOCK ?? KEYCHAIN_AFTER_FIRST_UNLOCK,
    }
  } catch {
    return {
      keychainAccessible: KEYCHAIN_AFTER_FIRST_UNLOCK,
    }
  }
}

let customDriver: SessionStorageDriver | null = null
let defaultDriver: SessionStorageDriver | null = null

export function setSessionStorageDriver(driver: SessionStorageDriver | null) {
  customDriver = driver
}

function getDefaultDriver(): SessionStorageDriver {
  if (!defaultDriver) {
    try {
      // Lazy load to allow execution in non-native test harnesses
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      defaultDriver = require('expo-secure-store')
    } catch {
      defaultDriver = {
        getItemAsync: async () => null,
        setItemAsync: async () => {},
        deleteItemAsync: async () => {},
      }
    }
  }
  return defaultDriver!
}

function getDriver(): SessionStorageDriver {
  return customDriver ?? getDefaultDriver()
}

/**
 * Reads the local authentication badge from encrypted storage.
 * Returns null if no active session exists (first-time launch or logged out).
 */
export async function getLocalSession(): Promise<LocalAuthSession | null> {
  try {
    const raw = await getDriver().getItemAsync(
      LOCAL_AUTH_SESSION_KEY,
      getSecureStoreOptions(),
    )
    if (!raw) return null

    const parsed = JSON.parse(raw) as Partial<LocalAuthSession>
    if (!parsed || (parsed.role !== 'signed_in' && parsed.role !== 'guest')) {
      return null
    }

    return {
      role: parsed.role,
      userId: parsed.role === 'signed_in' ? (parsed.userId ?? '') : '',
      email: parsed.email ?? null,
      fullName: parsed.fullName ?? null,
      username: parsed.username ?? null,
      lastSyncAt: parsed.lastSyncAt ?? new Date().toISOString(),
    }
  } catch (err) {
    console.warn('[SessionStore] Failed to read local session:', err)
    return null
  }
}

/**
 * Persists an active signed-in user session in encrypted local storage.
 */
export async function saveSignedInSession(user: {
  id: string
  email?: string | null
  fullName?: string | null
  username?: string | null
}): Promise<LocalAuthSession> {
  const session: LocalAuthSession = {
    role: 'signed_in',
    userId: user.id,
    email: user.email ?? null,
    fullName: user.fullName ?? null,
    username: user.username ?? null,
    lastSyncAt: new Date().toISOString(),
  }

  await getDriver().setItemAsync(
    LOCAL_AUTH_SESSION_KEY,
    JSON.stringify(session),
    getSecureStoreOptions(),
  )

  return session
}

/**
 * Persists an offline guest session in encrypted local storage.
 */
export async function saveGuestSession(): Promise<LocalAuthSession> {
  const session: LocalAuthSession = {
    role: 'guest',
    userId: '',
    email: null,
    fullName: null,
    username: null,
    lastSyncAt: new Date().toISOString(),
  }

  await getDriver().setItemAsync(
    LOCAL_AUTH_SESSION_KEY,
    JSON.stringify(session),
    getSecureStoreOptions(),
  )

  return session
}

/**
 * Removes the local session badge upon explicit sign out or reset.
 */
const SIGN_OUT_PENDING_KEY = 'varna.signout.pending'

export async function pendingSignOut(): Promise<'remote' | 'local' | null> {
  const status = await getDriver().getItemAsync(SIGN_OUT_PENDING_KEY, getSecureStoreOptions())
  return status === 'remote' || status === 'local' ? status : null
}

export async function markSignOutPending(mode: 'remote' | 'local'): Promise<void> {
  await getDriver().setItemAsync(SIGN_OUT_PENDING_KEY, mode, getSecureStoreOptions())
}

export async function finishLocalSignOut(): Promise<void> {
  await getDriver().deleteItemAsync(SIGN_OUT_PENDING_KEY, getSecureStoreOptions())
}

export async function clearLocalSession(): Promise<void> {
  await getDriver().deleteItemAsync(LOCAL_AUTH_SESSION_KEY, getSecureStoreOptions())
}
