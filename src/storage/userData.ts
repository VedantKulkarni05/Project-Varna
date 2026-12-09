import type { SQLiteDatabase } from 'expo-sqlite'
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
import { listScans } from './repositories/scanRepository.ts'

export type UserDataExportResult =
  | { status: 'saved'; destinationLabel: string; fileName: string }
  | { status: 'share-sheet' }
  | { status: 'cancelled' }

export async function exportUserData(
  db: SQLiteDatabase,
  ownerId: string,
  options: { driver?: DataExportDriver; onProtectedFolder?: () => void; isCurrent?: () => boolean } = {},
): Promise<UserDataExportResult> {
  const isCurrent = options.isCurrent ?? (() => true)
  if (!isCurrent()) return { status: 'cancelled' }
  const scans = await listScans(db, { ownerId })
  const fileName = buildExportFileName()
  if (!isCurrent()) return { status: 'cancelled' }
  const contents = JSON.stringify(buildScanExportPayload({ ownerId, scans }), null, 2)
  const driver = options.driver ?? getDataExportDriver()

  if (driver.platform === 'android') {
    let directory: ExportDirectory | null = null
    try {
      directory = await driver.pickDirectory(ANDROID_DOWNLOAD_INITIAL_URI)
      if (!directory) return { status: 'cancelled' }
    } catch (error) {
      if (isPickerCancelledError(error)) return { status: 'cancelled' }
      console.warn('[UserData] Android directory picker fallback to Share Sheet:', error)
    }

    if (!isCurrent()) return { status: 'cancelled' }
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

  if (!isCurrent()) return { status: 'cancelled' }
  await driver.shareFile(contents, fileName, ownerId, isCurrent)
  return { status: 'share-sheet' }
}

export { deleteOwnerScans, pendingCleanupCount, retryPrivacyCleanup } from './privacyCleanup.ts'
