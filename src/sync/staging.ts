import { applicationId } from 'expo-application'
import Constants from 'expo-constants'
import { Asset } from 'expo-asset'
import { saveScanResultCore } from '../storage/saveScanResultCore'
import { withScanFiles } from '../storage/photos/scanFileOperations'
import { processAndSaveScan, deleteScanPhotos } from '../storage/photos/photoStorage'
import { generateSecureUuid } from '../utils/uuid'
import { fixtureModel, fixtureResult } from './contract'
import { insertSyncScan, type Local } from './local'

const extra = Constants.expoConfig?.extra
export const staging = __DEV__ && applicationId === 'com.vedantkulkarni.projectvarna.staging' &&
  extra?.syncStaging === true
export const demo = !__DEV__ && applicationId === 'com.vedantkulkarni.projectvarna.demo' && extra?.syncMode === 'demo'
export const preview = !__DEV__ && applicationId === 'com.vedantkulkarni.projectvarna' && extra?.syncMode === 'preview'
export const syncUrl = staging || demo || preview ? String(extra?.syncUrl) : ''

export async function saveFixture(local: Local) {
  if (!staging && !demo) throw new Error('Synthetic mode required')
  const image = await Asset.fromModule(require('../../assets/images/favicon.png')).downloadAsync()
  if (!image.localUri) throw new Error('Missing fixture asset')
  const id = generateSecureUuid()
  const result = fixtureResult(id, new Date().toISOString())
  await withScanFiles(() => saveScanResultCore(image.localUri!, {
    success: true,
    gatekeeper: { passed: true },
    processingTimeMs: 0,
    riskAssessment: { riskLevel: result.riskLevel, message: 'Synthetic', recommendConsultation: false },
    modelOutput: { logits: [], probabilities: result.probabilities, topClass: result.topClass,
      topConfidence: 0.75, malignantProbability: result.malignantProbability },
  }, {
    createId: () => id,
    now: () => result.createdAt,
    processPhoto: processAndSaveScan,
    deletePhotos: deleteScanPhotos,
    createRecord: input => insertSyncScan(local.db, { ...input, modelVersion: fixtureModel }, local.current),
  }, { ownerId: local.owner, isCurrent: local.current }))
  local.changed()
}
