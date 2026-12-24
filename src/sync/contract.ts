import { MODEL_VERSION } from '../storage/types.ts'
import type { LesionClass, RiskLevel } from '../ml/types.ts'

export const fixtureModel = 'varna-synthetic-v1'
export const consentVersion = 'staging-v1'
export const pageSize = 50

export function fixtureResult(id: string, createdAt: string) {
  return {
    id, createdAt, modelVersion: fixtureModel,
    riskLevel: 'low' as const, topClass: 'Melanocytic Nevi' as const,
    malignantProbability: 0.125,
    probabilities: [0.03125, 0.03125, 0.03125, 0.03125, 0.75, 0.0625, 0.03125, 0.03125],
  }
}

export type Result = Omit<ReturnType<typeof fixtureResult>, 'topClass' | 'riskLevel'> & {
  topClass: LesionClass
  riskLevel: RiskLevel
}
const classes: LesionClass[] = ['Melanoma', 'Basal Cell Carcinoma', 'Squamous Cell Carcinoma',
  'Actinic Keratosis', 'Melanocytic Nevi', 'Benign Keratosis', 'Dermatofibroma', 'Vascular Lesion']

function isPreviewResult(value: unknown): value is Result {
  if (!value || typeof value !== 'object') return false
  const row = value as Result
  if (!isId(row.id) || typeof row.createdAt !== 'string' || !Number.isFinite(Date.parse(row.createdAt)) ||
      new Date(row.createdAt).toISOString() !== row.createdAt || row.modelVersion !== MODEL_VERSION ||
      !['low', 'high', 'uncertain'].includes(row.riskLevel) || !classes.includes(row.topClass)) return false
  const fields = Object.keys(fixtureResult(row.id, row.createdAt))
  const p = row.probabilities
  const probability = (n: number) => Number.isFinite(n) && n >= 0 && n <= 1
  return Object.keys(row).length === fields.length && fields.every(key => Object.hasOwn(row, key)) &&
    Array.isArray(p) && p.length === classes.length && p.every(probability) &&
    probability(row.malignantProbability) && Math.abs(p.reduce((a, b) => a + b) - 1) < 0.0001 &&
    Math.abs(p[0] + p[1] + p[2] + p[3] - row.malignantProbability) < 0.0001 &&
    p[classes.indexOf(row.topClass)] === Math.max(...p)
}

export function policy(preview = false) {
  return preview
    ? { model: MODEL_VERSION, valid: isPreviewResult, consentVersion: 'preview-v1' }
    : { model: fixtureModel, valid: isFixture, consentVersion }
}

export function isId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

// Staging accepts only exact synthetic outputs, including the field list.
export function isFixture(value: unknown): value is Result {
  if (typeof value !== 'object' || !value) return false
  const item = value as Record<string, unknown>
  if (!isId(item.id) || typeof item.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(item.createdAt)) ||
      new Date(item.createdAt).toISOString() !== item.createdAt) return false
  const expected = fixtureResult(item.id, item.createdAt)
  return Object.keys(item).length === Object.keys(expected).length &&
    Object.entries(expected).every(([key, field]) => JSON.stringify(item[key]) === JSON.stringify(field))
}

export interface Control {
  generation: number
  wipe: number
  state: 'off' | 'enabled' | 'erasing'
  enabledBy: string | null
  consentAt: string | null
  deleted: string[]
  cursor: number
}

export interface ResultPage {
  results: Result[]
  cursor: number
}
