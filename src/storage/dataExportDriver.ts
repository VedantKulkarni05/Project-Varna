import { generateSecureUuid } from '../utils/uuid.ts'

export interface ExportDirectory {
  uri: string
  writeFile(fileName: string, contents: string): string
}
export interface DataExportDriver {
  platform: string
  pickDirectory(initialUri: string): Promise<ExportDirectory | null>
  shareFile(contents: string, fileName: string, ownerId?: string, isCurrent?: () => boolean): Promise<void>
}

async function exportRoot() {
  const { Directory, Paths } = await import('expo-file-system')
  return new Directory(Paths.cache, 'varna-exports')
}

function ownerFolder(ownerId: string): string {
  return ownerId ? 'account-' + encodeURIComponent(ownerId) : 'guest'
}

export async function clearExportFiles(ownerId: string): Promise<void> {
  const { Directory } = await import('expo-file-system')
  const folder = new Directory(await exportRoot(), ownerFolder(ownerId))
  if (folder.exists) folder.delete()
}

export async function sweepExportFiles(now = Date.now()): Promise<void> {
  const { Directory, File } = await import('expo-file-system')
  const root = await exportRoot()
  if (!root.exists) return
  for (const folder of root.list()) {
    if (!(folder instanceof Directory)) continue
    for (const entry of folder.list()) {
      if (entry instanceof File && (entry.modificationTime ?? now) < now - 86_400_000) entry.delete()
    }
  }
}

/** Native dependencies load only when exporting; tests can supply a driver. */
export function getDataExportDriver(): DataExportDriver {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Directory, File } = require('expo-file-system') as typeof import('expo-file-system')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Platform } = require('react-native') as typeof import('react-native')

  return {
    platform: Platform.OS,
    async pickDirectory(initialUri) {
      const picked = await Directory.pickDirectoryAsync(initialUri)
      if (!picked?.uri) return null
      const directory = new Directory(picked.uri)
      return {
        uri: directory.uri,
        writeFile(fileName, contents) {
          const file = directory.createFile(fileName, 'application/json')
          try {
            file.write(contents)
            return file.uri
          } catch (error) {
            try { file.delete() } catch {}
            throw error
          }
        },
      }
    },
    async shareFile(contents, fileName, ownerId = '', isCurrent = () => true) {
      const { isAvailableAsync, shareAsync } = await import('expo-sharing')
      if (!(await isAvailableAsync())) throw new Error('File sharing is unavailable')
      const folder = new Directory(await exportRoot(), ownerFolder(ownerId))
      if (!isCurrent()) throw new Error('The active account changed')
      folder.create({ intermediates: true, idempotent: true })
      const file = new File(folder, fileName.replace(/\.json$/, '') + '_' + generateSecureUuid() + '.json')
      file.write(contents)
      try {
        await shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' })
      } catch (error) {
        try { if (file.exists) file.delete() } catch {}
        throw error
      }
    },
  }
}
