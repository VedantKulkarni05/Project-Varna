/**
 * Photo Storage Service — Phase 2.2
 *
 * Handles all file-system operations for scan photos:
 *   - Copy the temporary capture into a permanent, app-private scan folder
 *   - Resize the saved image and generate a thumbnail
 *   - Delete a single scan's photo folder
 *   - Delete every scan folder for an explicit device-wide reset
 *   - Sweep orphaned folders whose scan IDs are no longer in the database
 *
 * DESIGN NOTES
 * ─────────────
 * • All paths returned are *relative* to the app documents directory
 *   (e.g. "scans/<id>/image.jpg"). Absolute URIs are never stored in
 *   the database; they are reconstructed at read-time via `resolveAbsoluteUri`.
 * • `expo-file-system/legacy` is used for directory-level operations
 *   (makeDirectoryAsync, copyAsync, deleteAsync) because the new OOP API
 *   does not yet expose a stable cross-platform directory-list API on SDK 54.
 * • Image resizing uses the new `ImageManipulator.manipulate()` context API
 *   (the deprecated `manipulateAsync` wrapper is intentionally avoided).
 */

import * as FileSystem from 'expo-file-system/legacy'
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator'

// ─── Constants ───────────────────────────────────────────────────────────────

/** Root folder inside the app documents directory that holds all scan subfolders. */
export const SCANS_FOLDER = 'scans'

/** Max long-edge size (px) for the persisted full-res image. */
const SAVED_IMAGE_MAX_PX = 1024

/** Long-edge size (px) for the thumbnail used in lists. */
const THUMBNAIL_PX = 200

/** JPEG quality for the saved image (0–1). */
const SAVED_IMAGE_QUALITY = 0.82

/** JPEG quality for the thumbnail. */
const THUMBNAIL_QUALITY = 0.75

// ─── Path helpers ─────────────────────────────────────────────────────────────

/**
 * Returns the absolute URI of the scans root folder.
 * (documentDirectory always ends with '/')
 */
function scansRootUri(): string {
  return `${FileSystem.documentDirectory}${SCANS_FOLDER}/`
}

/**
 * Returns the absolute URI of a single scan's folder.
 */
function scanFolderUri(scanId: string): string {
  return `${scansRootUri()}${scanId}/`
}

/**
 * Converts an absolute URI back to a path relative to documentDirectory.
 * Stored in the database; portable across app updates and restores.
 */
export function toRelativePath(absoluteUri: string): string {
  const base = FileSystem.documentDirectory ?? ''
  if (absoluteUri.startsWith(base)) {
    return absoluteUri.slice(base.length)
  }
  // Already relative or base not resolvable — return as-is.
  return absoluteUri
}

/**
 * Reconstructs the absolute `file://` URI from a relative path.
 * Use this when passing a path to <Image> or expo-image.
 */
export function resolveAbsoluteUri(relativePath: string): string {
  return `${FileSystem.documentDirectory}${relativePath}`
}

// ─── Core operations ─────────────────────────────────────────────────────────

export interface SavedScanPaths {
  /** Relative path of the full-size saved image, e.g. "scans/<id>/image.jpg" */
  imagePath: string
  /** Relative path of the thumbnail, e.g. "scans/<id>/thumbnail.jpg" */
  thumbnailPath: string
}

/**
 * Copies a temporary photo into permanent app-private storage, resizes it,
 * and generates a thumbnail.
 *
 * Call this *only* when the user taps "Save to History". Never call it for
 * images that were rejected by the gatekeeper or that the user retook.
 *
 * @param tempUri   The `file://` URI of the temporary photo (from VisionCamera
 *                  or ImagePicker — typically in the cache directory).
 * @param scanId    UUID of the scan record being created.
 * @returns         Relative paths for imagePath and thumbnailPath.
 */
export async function processAndSaveScan(
  tempUri: string,
  scanId: string,
): Promise<SavedScanPaths> {
  const folderUri = scanFolderUri(scanId)

  // 1. Ensure the scan folder exists.
  await FileSystem.makeDirectoryAsync(folderUri, { intermediates: true })

  let intermediateImageUri: string | null = null
  let intermediateThumbUri: string | null = null

  try {
    // 2. Resize the main image (long edge ≤ SAVED_IMAGE_MAX_PX) and save it.
    const imageDestUri = `${folderUri}image.jpg`
    const ctx = ImageManipulator.manipulate(tempUri)
    ctx.resize({ width: SAVED_IMAGE_MAX_PX })
    const imageRef = await ctx.renderAsync()
    const imageResult = await imageRef.saveAsync({
      format: SaveFormat.JPEG,
      compress: SAVED_IMAGE_QUALITY,
    })
    intermediateImageUri = imageResult.uri

    // 3. Copy the resized result into the permanent folder.
    //    saveAsync writes to the cache directory; we move it into the scan folder.
    await FileSystem.copyAsync({ from: imageResult.uri, to: imageDestUri })

    // 4. Generate thumbnail (long edge = THUMBNAIL_PX) from the already-downsampled image.
    //    Downsampling from the 1024px intermediate rather than the raw 12–50MP camera capture
    //    avoids a second full bitmap decode, cutting peak memory and processing latency.
    const thumbDestUri = `${folderUri}thumbnail.jpg`
    const thumbCtx = ImageManipulator.manipulate(imageResult.uri)
    thumbCtx.resize({ width: THUMBNAIL_PX })
    const thumbRef = await thumbCtx.renderAsync()
    const thumbResult = await thumbRef.saveAsync({
      format: SaveFormat.JPEG,
      compress: THUMBNAIL_QUALITY,
    })
    intermediateThumbUri = thumbResult.uri
    await FileSystem.copyAsync({ from: thumbResult.uri, to: thumbDestUri })

    return {
      imagePath: toRelativePath(imageDestUri),
      thumbnailPath: toRelativePath(thumbDestUri),
    }
  } finally {
    // 5. Clean up temporary intermediate files generated in the cache directory.
    const cleanupTasks: Promise<unknown>[] = []
    if (intermediateImageUri) {
      cleanupTasks.push(
        FileSystem.deleteAsync(intermediateImageUri, { idempotent: true }).catch(() => {}),
      )
    }
    if (intermediateThumbUri) {
      cleanupTasks.push(
        FileSystem.deleteAsync(intermediateThumbUri, { idempotent: true }).catch(() => {}),
      )
    }
    if (cleanupTasks.length > 0) {
      await Promise.allSettled(cleanupTasks)
    }
  }
}

/**
 * Deletes the photo folder for a single scan.
 * Call this alongside the database delete so photos and rows are removed together.
 *
 * @param scanId  UUID of the scan whose folder should be removed.
 */
export async function deleteScanPhotos(scanId: string): Promise<void> {
  const folderUri = scanFolderUri(scanId)
  try {
    await FileSystem.deleteAsync(folderUri, { idempotent: true })
  } catch (err) {
    // Log but do not throw — a missing folder should not block a DB delete.
    console.warn(`[PhotoStorage] deleteScanPhotos: could not remove ${folderUri}:`, err)
  }
}

/**
 * Deletes the entire scans root folder.
 * Device-wide operation: wipes photos belonging to every owner. Account privacy
 * actions must use deleteUserData() and its per-scan photo cleanup instead.
 */
export async function deleteAllPhotos(): Promise<void> {
  const rootUri = scansRootUri()
  try {
    await FileSystem.deleteAsync(rootUri, { idempotent: true })
  } catch (err) {
    console.warn('[PhotoStorage] deleteAllPhotos: could not remove scans folder:', err)
  }
}

/**
 * Removes any scan folder whose ID is not present in `knownScanIds`.
 * Run this once at app startup to recover from crashes or interrupted saves.
 *
 * @param knownScanIds  Set (or array) of scan IDs currently in the database.
 */
export async function cleanupOrphanPhotos(
  knownScanIds: readonly string[] | ReadonlySet<string>,
): Promise<void> {
  const rootUri = scansRootUri()

  // Check that the root folder actually exists before trying to read it.
  const rootInfo = await FileSystem.getInfoAsync(rootUri)
  if (!rootInfo.exists) {
    return // Nothing to clean up.
  }

  const knownSet =
    knownScanIds instanceof Set
      ? knownScanIds
      : new Set(knownScanIds)

  let entries: string[]
  try {
    entries = await FileSystem.readDirectoryAsync(rootUri)
  } catch (err) {
    console.warn('[PhotoStorage] cleanupOrphanPhotos: could not list scans folder:', err)
    return
  }

  const deletions = entries
    .filter((entry) => !knownSet.has(entry))
    .map((entry) =>
      FileSystem.deleteAsync(`${rootUri}${entry}`, { idempotent: true }).catch(
        (err) =>
          console.warn(`[PhotoStorage] cleanupOrphanPhotos: could not remove ${entry}:`, err),
      ),
    )

  await Promise.all(deletions)
}
