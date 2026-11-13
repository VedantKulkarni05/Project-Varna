import type { ScanRecord } from '../storage/types.ts'

/**
 * Initial SAF URI pointing to Android's public Download folder so the system
 * directory picker opens directly inside Download.
 */
export const ANDROID_DOWNLOAD_INITIAL_URI =
  'content://com.android.externalstorage.documents/tree/primary%3ADownload/document/primary%3ADownload'

export interface ExportedScanEntry {
  id: string
  createdAt: string
  riskLevel: ScanRecord['riskLevel']
  topClass: ScanRecord['topClass']
  malignantProbability: number
  probabilities: unknown
  bodySite: string | null
  symptomNotes: string | null
  imagePath: string
  thumbnailPath: string
}

export interface ScanDataExportPayload {
  exportedAt: string
  ownerId: string
  totalScans: number
  version: string
  scans: ExportedScanEntry[]
}

/**
 * Builds a timestamped `.json` filename for exported scan records.
 */
export function buildExportFileName(timestamp: number = Date.now()): string {
  return `varna_export_${timestamp}.json`
}

/**
 * Builds the canonical JSON payload for user privacy data exports.
 */
export function buildScanExportPayload(options: {
  ownerId: string
  scans: readonly ScanRecord[]
  exportedAt?: string
}): ScanDataExportPayload {
  const { ownerId, scans, exportedAt = new Date().toISOString() } = options

  return {
    exportedAt,
    ownerId: ownerId || 'guest',
    totalScans: scans.length,
    version: '1.0.0',
    scans: scans.map((s) => {
      let parsedProbabilities: unknown = s.allProbabilities
      try {
        parsedProbabilities = JSON.parse(s.allProbabilities)
      } catch {
        // Preserve raw string if malformed
      }
      return {
        id: s.id,
        createdAt: s.createdAt,
        riskLevel: s.riskLevel,
        topClass: s.topClass,
        malignantProbability: s.malignantProbability,
        probabilities: parsedProbabilities,
        bodySite: s.bodySite,
        symptomNotes: s.symptomNotes,
        imagePath: s.imagePath,
        thumbnailPath: s.thumbnailPath,
      }
    }),
  }
}

/**
 * Converts a SAF content:// or file:// directory URI into a clear human-readable path label.
 */
export function formatExportLocationLabel(uri?: string | null): string {
  if (!uri) return 'Selected device folder'

  if (uri.startsWith('file://')) {
    return 'App Documents storage'
  }

  // Extract raw /document/ or /tree/ segment BEFORE percent-decoding `%2F` slashes
  const docMatch = uri.match(/\/document\/([^/]+)$/)
  const treeMatch = uri.match(/\/tree\/([^/]+)/)
  const rawSegment = docMatch?.[1] ?? treeMatch?.[1] ?? uri

  let token = rawSegment
  try {
    token = decodeURIComponent(rawSegment)
  } catch {
    // Keep raw token if percent-decoding fails
  }

  if (token.startsWith('primary:')) {
    const relative = token.slice('primary:'.length).replace(/^\/+/, '')
    return relative || 'Internal Storage'
  }

  if (uri.includes('com.android.providers.downloads.documents')) {
    return 'Downloads'
  }

  if (token.includes(':')) {
    const [, afterColon] = token.split(':', 2)
    return afterColon?.trim() || 'Selected device folder'
  }

  return 'Selected device folder'
}

/**
 * Extracts the display filename from an exported SAF or file URI.
 */
export function formatExportFileName(fileUri?: string | null, fallbackName = 'varna_export.json'): string {
  if (!fileUri) return fallbackName

  let decoded = fileUri
  try {
    decoded = decodeURIComponent(fileUri)
  } catch {
    // Keep raw URI if malformed percent encoding
  }

  const lastSlash = decoded.split('/').pop() ?? ''
  const afterColon = lastSlash.includes(':') ? lastSlash.split(':').pop() ?? '' : lastSlash
  const candidate = afterColon.split('/').pop()?.trim()

  if (!candidate || candidate.startsWith('document') || !candidate.includes('.')) {
    return fallbackName
  }

  return candidate
}

/**
 * Detects whether an error indicates user dismissal of Android's document/directory picker.
 */
export function isPickerCancelledError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '')
  return /cancel/i.test(msg)
}

/**
 * Detects errors caused by Android Scoped Storage blocking creation inside a protected root folder.
 */
export function isProtectedAndroidFolderError(error: unknown): boolean {
  const msg = error instanceof Error ? error.message : String(error ?? '')
  return /could not be created|securityexception|not writable|unsupportedoperation|permission/i.test(msg)
}
