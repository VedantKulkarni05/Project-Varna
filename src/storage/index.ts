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
    updateScanNotes,
} from './repositories/scanRepository'
export { getSettings, updateSettings } from './repositories/settingsRepository'
export { saveScanResult } from './saveScanResult'
export type { SaveScanDependencies } from './saveScanResultCore'
export type {
    CreateScanInput,
    DashboardStats,
    ScanListOptions,
    ScanRecord,
    ScanSettings,
    SyncState
} from './types'
