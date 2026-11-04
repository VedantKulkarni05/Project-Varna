import type { SkinAssessmentResult } from '../ml/types.ts'
import type { SQLiteDatabase } from 'expo-sqlite'
import { createScan } from './repositories/scanRepository'
import { deleteScanPhotos, processAndSaveScan } from './photos/photoStorage'
import { saveScanResultCore, type SaveScanOptions } from './saveScanResultCore'

export type { SaveScanDependencies, SaveScanOptions } from './saveScanResultCore'

export async function saveScanResult(
  db: SQLiteDatabase,
  temporaryUri: string,
  assessment: SkinAssessmentResult,
  options?: SaveScanOptions,
): Promise<string> {
  return saveScanResultCore(
    temporaryUri,
    assessment,
    {
      processPhoto: processAndSaveScan,
      createRecord: (input) => createScan(db, input),
      deletePhotos: deleteScanPhotos,
      createId: createScanId,
      now: () => new Date().toISOString(),
    },
    options,
  )
}

function createScanId(): string {
  const randomUuid = globalThis.crypto?.randomUUID
  if (randomUuid) {
    return randomUuid()
  }

  const timestamp = Date.now().toString(16).padStart(12, '0')
  const randomPart = Array.from({ length: 20 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('')

  return `${timestamp.slice(0, 8)}-${timestamp.slice(8)}-4${randomPart.slice(0, 3)}-${(
    8 + Math.floor(Math.random() * 4)
  ).toString(16)}${randomPart.slice(3, 6)}-${randomPart.slice(6, 18)}`
}
