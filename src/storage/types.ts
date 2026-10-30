import type { LesionClass, RiskLevel } from '../ml/types'

export const MODEL_VERSION = 'ProjectVarnaNet_9279478c711f000c28cf75819b791209d52e881c267e7d49ea9db3b44e2e5f1a'

export type SyncState = 'local-only' | 'pending' | 'synced'

export interface ScanRecord {
  id: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  syncState: SyncState
  ownerId: string
  modelVersion: string
  imagePath: string
  thumbnailPath: string
  riskLevel: RiskLevel
  topClass: LesionClass
  malignantProbability: number
  allProbabilities: string
  bodySite: string | null
  symptomNotes: string | null
  lesionId: string | null
}

export interface CreateScanInput {
  id: string
  createdAt: string
  updatedAt: string
  ownerId?: string
  modelVersion?: string
  imagePath: string
  thumbnailPath: string
  riskLevel: RiskLevel
  topClass: LesionClass
  malignantProbability: number
  allProbabilities: readonly number[]
  bodySite?: string | null
  symptomNotes?: string | null
  lesionId?: string | null
}

export interface ScanListOptions {
  ownerId?: string
  riskLevel?: RiskLevel
  search?: string
}

export interface DashboardStats {
  totalScans: number
  lastScanAt: string | null
  streak: number
}

export interface ScanSettings {
  syncEnabled: boolean
  consentAt: string | null
  consentVersion: string | null
}
