export type ScanPhotoSize = 'thumbnail' | 'full'

interface ScanPhotoPaths {
  id: string
  imagePath: string
  thumbnailPath: string
}

/** Resolve saved and legacy photo paths inside this scan's own private folder. */
export function getScanPhotoUris(
  documentDirectory: string | null,
  scan: ScanPhotoPaths,
  size: ScanPhotoSize,
): string[] {
  if (!documentDirectory?.startsWith('file://') || !/^[a-zA-Z0-9_-]+$/.test(scan.id)) return []
  if (!scan.imagePath && !scan.thumbnailPath) return []
  const root = documentDirectory.replace(/\/$/, '') + '/'
  const folder = 'scans/' + scan.id + '/'
  const slots = size === 'thumbnail'
    ? [[scan.thumbnailPath, 'thumbnail.jpg'], [scan.imagePath, 'image.jpg']]
    : [[scan.imagePath, 'image.jpg'], [scan.thumbnailPath, 'thumbnail.jpg']]
  const uris = new Set<string>()

  for (const [stored, defaultName] of slots) {
    let relative = stored?.replace(/^\//, '') ?? ''
    if (stored?.startsWith('file://')) {
      const offset = stored.lastIndexOf('/' + folder)
      relative = offset < 0 ? '' : stored.slice(offset + 1)
    }
    if (relative.startsWith(folder) && /^[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp)$/i.test(relative.slice(folder.length))) {
      uris.add(root + relative)
    }
    uris.add(root + folder + defaultName)
  }

  return [...uris]
}
