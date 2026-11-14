export { DATABASE_NAME, initializeDatabase } from './db/client'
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
    listScanIds,
    listScans,
    mergeGuestScans,
    updateScanNotes,
} from './repositories/scanRepository'
export { getSettings, updateSettings } from './repositories/settingsRepository'
export {
    createReminder,
    deleteAllRemindersByOwner,
    deleteReminder,
    deleteRemindersByScanId,
    getReminderById,
    getReminderByScanId,
    listReminders,
    togglePauseReminder,
    updateReminder,
} from './repositories/reminderRepository'
export {
    clearLocalSession,
    getLocalSession,
    LOCAL_AUTH_SESSION_KEY,
    saveGuestSession,
    saveSignedInSession,
} from './auth/sessionStore'
export type { LocalAuthSession } from './auth/sessionStore'
export { saveScanResult } from './saveScanResult'
export { deleteUserData, exportUserData } from './userData'
export type { UserDataExportResult } from './userData'
export type { SaveScanDependencies, SaveScanOptions } from './saveScanResultCore'
export type {
    CreateReminderInput,
    CreateScanInput,
    DashboardStats,
    ReminderFrequency,
    ReminderRecord,
    ScanListOptions,
    ScanRecord,
    ScanSettings,
    SyncState,
    UpdateReminderInput,
} from './types'
