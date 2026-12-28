import { useAuth } from '@clerk/expo'
import { useSQLiteContext } from 'expo-sqlite'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AppState } from 'react-native'
import { useSession } from '../context/SessionContext'
import { account, check, deleteData, toggle, type Account, type Local } from './local'
import { synchronize } from './engine'
import { saveFixture, preview, syncUrl } from './syncMode'

interface SyncValue {
  state: Account['state']
  failed: boolean
  pending: number
  revision: number
  retry: () => void
  save: () => Promise<void>
  toggle: (enable: boolean) => Promise<void>
  remove: (id?: string) => Promise<{ deleted: number, pending: number }>
}

const SyncContext = createContext<SyncValue | null>(null)
export const useSync = () => useContext(SyncContext)

export function useSyncRefresh(refresh: () => void) {
  const revision = useSync()?.revision
  const previous = useRef(revision)
  useEffect(() => {
    if (previous.current === revision) return
    previous.current = revision
    refresh()
  }, [revision, refresh])
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const { ownerKey, isSignedIn } = useSession()
  if (!syncUrl || !ownerKey || (preview && !isSignedIn)) return <>{children}</>
  return <ActiveSync key={ownerKey}>{children}</ActiveSync>
}

function ActiveSync({ children }: { children: ReactNode }) {
  const db = useSQLiteContext()
  const { activeOwnerId: owner, isCurrentOwner: current } = useSession()
  const { getToken, sessionId } = useAuth()
  const tokenReader = useRef(getToken)
  useLayoutEffect(() => { tokenReader.current = getToken }, [getToken])
  const [revision, setRevision] = useState(0)
  const [state, setState] = useState<Account['state']>('off')
  const [failed, setFailed] = useState(false)
  const [pending, setPending] = useState(0)
  const local: Local = useMemo(() => ({
    db, owner, current, preview, changed: () => setRevision(value => value + 1),
  }), [db, owner, current])
  const retryRef = useRef(() => {})
  const controller = useRef<AbortController | null>(null)
  const refresh = useCallback(async () => {
    if (!owner || !current()) return
    const row = await account(db, owner)
    const jobs = await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM sync_queue WHERE ownerId = ?', owner)
    if (current()) {
      setState(row.state)
      setPending(jobs?.n ?? 0)
    }
  }, [db, owner, current])

  useEffect(() => {
    if (!owner) return
    let alive = true
    let running = false
    let again = false
    const run = async () => {
      if (!alive || !current() || AppState.currentState !== 'active') return
      if (running) {
        again = true
        return
      }
      running = true
      const abort = new AbortController()
      controller.current = abort
      try {
        await synchronize(local, async (path, body) => {
          check(local)
          const token = await tokenReader.current({})
          check(local)
          if (!token || !sessionId || abort.signal.aborted) throw new Error('Session unavailable')
          const timer = setTimeout(() => abort.abort(), 75000)
          try {
            const reply = await fetch(syncUrl + (preview ? '/v1/preview' : '/v1/sync') + path, {
              method: body ? 'POST' : 'GET', signal: abort.signal,
              headers: { 'X-Varna-Session': sessionId, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
              body: body ? JSON.stringify(body) : undefined,
            })
            if (!reply.ok || abort.signal.aborted) throw new Error('Retry required')
            return reply.status === 204 ? undefined : await reply.json()
          } finally {
            clearTimeout(timer)
          }
        })
        if (alive) setFailed(false)
      } catch {
        if (alive) setFailed(true)
      } finally {
        if (alive) await refresh().catch(() => setFailed(true))
        running = false
        if (again) {
          again = false
          void run()
        }
      }
    }
    retryRef.current = () => { void run() }
    void run()
    const timer = setInterval(retryRef.current, 30000)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const networkModule = require('expo-network') as typeof import('expo-network')
    const network = networkModule.addNetworkStateListener(event => { if (event.isConnected) void run() })
    const listener = AppState.addEventListener('change', next => {
      if (next === 'active') void run()
    })
    return () => {
      alive = false
      controller.current?.abort()
      clearInterval(timer)
      network.remove()
      listener.remove()
    }
  }, [owner, local, sessionId, current, refresh])

  const value: SyncValue = {
    state, failed, pending, revision,
    retry: () => retryRef.current(),
    save: async () => {
      await saveFixture(local)
      retryRef.current()
    },
    toggle: async enable => {
      controller.current?.abort()
      await toggle(local, enable)
      await refresh()
      retryRef.current()
    },
    remove: async id => {
      controller.current?.abort()
      const result = await deleteData(local, id)
      await refresh()
      retryRef.current()
      return result
    },
  }
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}
