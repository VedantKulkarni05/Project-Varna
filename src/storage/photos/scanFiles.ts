import * as FileSystem from 'expo-file-system/legacy'

export async function removeTemporaryScanFile(file?: string | null): Promise<void> {
  if (!file || !FileSystem.cacheDirectory) return
  const uri = file.startsWith('/') ? 'file://' + file : file
  if (!uri.startsWith(FileSystem.cacheDirectory)) return
  const relative = uri.slice(FileSystem.cacheDirectory.length)
  if (!relative || relative.split('/').some((segment) => segment === '..' || segment === '.') || /%2e|%2f|%5c/i.test(relative)) return
  await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => {})
}

// These caches are used only by Varna's scan flow. Run once before opening the scanner.
export async function sweepScanCache(): Promise<void> {
  const root = FileSystem.cacheDirectory
  if (!root) return
  const entries = await FileSystem.readDirectoryAsync(root).catch(() => [])
  await Promise.all(entries.filter((entry) =>
    entry === 'ImageManipulator' || entry === 'ImagePicker' || entry === 'ExponentImagePicker' ||
    /^VisionCamera_[A-Za-z0-9_]+\.(jpe?g|heic|png)$/i.test(entry),
  ).map((entry) => removeTemporaryScanFile(root + entry)))
}
