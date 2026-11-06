export { DATABASE_NAME, initializeDatabase } from './db/client'
export { DATABASE_VERSION, migrateDbIfNeeded } from './db/migrations'
export {
    cleanupOrphanPhotos,
    deleteAllPhotos,
    deleteScanPhotos,
    processAndSaveScan,
    resolveAbsoluteUri,
    toRelativePath,
} from './photos/photoStorage'
export {
    createScan,
    deleteAllScans,
    deleteScan,
    calculateScanStreak,
    getDashboardStats,
    getScanById,
    listScans,
    mergeGuestScans,
    updateScanNotes,
} from './repositories/scanRepository'
export { getSettings, updateSettings } from './repositories/settingsRepository'
export {
    clearLocalSession,
    getLocalSession,
    LOCAL_AUTH_SESSION_KEY,
    saveGuestSession,
    saveSignedInSession,
} from './auth/sessionStore'
export type { LocalAuthSession } from './auth/sessionStore'
export { saveScanResult } from './saveScanResult'
export type { SaveScanDependencies, SaveScanOptions } from './saveScanResultCore'
export type {
    CreateScanInput,
    DashboardStats,
    ScanListOptions,
    ScanRecord,
    ScanSettings,
    SyncState
} from './types'
