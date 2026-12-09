import type { SkinAssessmentResult } from '../ml/types.ts'
import { MODEL_VERSION, type CreateScanInput } from './types.ts'

export interface SaveScanDependencies {
  processPhoto: (temporaryUri: string, scanId: string) => Promise<{
    imagePath: string
    thumbnailPath: string
  }>
  createRecord: (input: CreateScanInput) => Promise<void>
  deletePhotos: (scanId: string) => Promise<void>
  createId: () => string
  now: () => string
}

export interface SaveScanOptions {
  isCurrent?: () => boolean
  ownerId?: string
  bodySite?: string | null
  symptomNotes?: string | null
}

export async function saveScanResultCore(
  temporaryUri: string,
  assessment: SkinAssessmentResult,
  dependencies: SaveScanDependencies,
  options?: SaveScanOptions,
): Promise<string> {
  if (!assessment.success || !assessment.modelOutput || !assessment.riskAssessment) {
    throw new Error('Cannot save an incomplete scan assessment')
  }

  const scanId = dependencies.createId()
  const timestamp = dependencies.now()

  try {
    const paths = await dependencies.processPhoto(temporaryUri, scanId)

    await dependencies.createRecord({
      id: scanId,
      createdAt: timestamp,
      updatedAt: timestamp,
      ownerId: options?.ownerId ?? '',
      bodySite: options?.bodySite ?? null,
      symptomNotes: options?.symptomNotes ?? null,
      modelVersion: MODEL_VERSION,
      imagePath: paths.imagePath,
      thumbnailPath: paths.thumbnailPath,
      riskLevel: assessment.riskAssessment.riskLevel,
      topClass: assessment.modelOutput.topClass,
      malignantProbability: assessment.modelOutput.malignantProbability,
      allProbabilities: assessment.modelOutput.probabilities,
    })

    return scanId
  } catch (error) {
    try {
      await dependencies.deletePhotos(scanId)
    } catch (cleanupError) {
      console.error('[Storage] Failed to roll back saved scan photos:', cleanupError)
    }
    throw error
  }
}
