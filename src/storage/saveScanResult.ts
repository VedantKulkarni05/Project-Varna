import type { SkinAssessmentResult } from '../ml/types.ts'
import type { SQLiteDatabase } from 'expo-sqlite'
import { preview } from '../sync/syncMode'
import { insertSyncScan } from '../sync/local'
import { createScan } from './repositories/scanRepository'
import { deleteScanPhotos, processAndSaveScan } from './photos/photoStorage'
import { saveScanResultCore, type SaveScanOptions } from './saveScanResultCore'
import { withScanFiles } from './photos/scanFileOperations'
import { generateSecureUuid } from '../utils/uuid.ts'

export type { SaveScanDependencies, SaveScanOptions } from './saveScanResultCore'

export async function saveScanResult(
  db: SQLiteDatabase,
  temporaryUri: string,
  assessment: SkinAssessmentResult,
  options?: SaveScanOptions,
): Promise<string> {
  return withScanFiles(() => saveScanResultCore(
    temporaryUri,
    assessment,
    {
      processPhoto: processAndSaveScan,
      createRecord: (input) => {
        if (options?.isCurrent && !options.isCurrent()) throw new Error('The active account changed')
        if (preview && input.ownerId && options?.isCurrent) {
          return insertSyncScan(db, input, options.isCurrent, true)
        }
        return createScan(db, input)
      },
      deletePhotos: deleteScanPhotos,
      createId: generateSecureUuid,
      now: () => new Date().toISOString(),
    },
    options,
  ))
}
