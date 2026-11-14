import type { SQLiteDatabase } from 'expo-sqlite'
import { cancelAllReminders } from '../notifications/notificationService.ts'
import {
  ANDROID_DOWNLOAD_INITIAL_URI,
  buildExportFileName,
  buildScanExportPayload,
  formatExportFileName,
  formatExportLocationLabel,
  isPickerCancelledError,
  isProtectedAndroidFolderError,
} from '../utils/dataExport.ts'
import { getDataExportDriver, type DataExportDriver, type ExportDirectory } from './dataExportDriver.ts'
import { deleteAllScans, listScans } from './repositories/scanRepository.ts'

export type UserDataExportResult =
  | { status: 'saved'; destinationLabel: string; fileName: string }
  | { status: 'share-sheet' }
  | { status: 'cancelled' }

export async function exportUserData(
  db: SQLiteDatabase,
  ownerId: string,
  options: { driver?: DataExportDriver; onProtectedFolder?: () => void } = {},
): Promise<UserDataExportResult> {
  const scans = await listScans(db, { ownerId })
  const fileName = buildExportFileName()
  const contents = JSON.stringify(buildScanExportPayload({ ownerId, scans }), null, 2)
  const driver = options.driver ?? getDataExportDriver()

  if (driver.platform === 'android') {
    let directory: ExportDirectory | null = null
    try {
      directory = await driver.pickDirectory(ANDROID_DOWNLOAD_INITIAL_URI)
    } catch (error) {
      if (isPickerCancelledError(error)) return { status: 'cancelled' }
      console.warn('[UserData] Android directory picker fallback to Share Sheet:', error)
    }

    if (directory) {
      try {
        const fileUri = directory.writeFile(fileName, contents)
        return {
          status: 'saved',
          destinationLabel: formatExportLocationLabel(directory.uri),
          fileName: formatExportFileName(fileUri, fileName),
        }
      } catch (error) {
        console.warn('[UserData] Failed to save in selected Android directory:', error)
        if (isProtectedAndroidFolderError(error)) options.onProtectedFolder?.()
      }
    }
  }

  await driver.shareFile(contents, fileName)
  return { status: 'share-sheet' }
}

async function deleteStoredScanPhotos(scanId: string): Promise<void> {
  const { deleteScanPhotos } = await import('./photos/photoStorage.ts')
  await deleteScanPhotos(scanId)
}

/** Deletes health records, reminders, and photo folders belonging to one owner. */
export async function deleteUserData(
  db: SQLiteDatabase,
  ownerId: string,
  deletePhotos: (scanId: string) => Promise<void> = deleteStoredScanPhotos,
): Promise<void> {
  await cancelAllReminders(db, ownerId)
  await deleteAllScans(db, ownerId, async (scanIds) => {
    for (const scanId of scanIds) await deletePhotos(scanId)
  })
}
