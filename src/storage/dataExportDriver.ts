export interface ExportDirectory {
  uri: string
  writeFile: (fileName: string, contents: string) => string
}

export interface DataExportDriver {
  platform: string
  pickDirectory: (initialUri: string) => Promise<ExportDirectory | null>
  shareFile: (contents: string, fileName: string) => Promise<void>
}

/** Native dependencies load only when exporting; tests can supply a driver. */
export function getDataExportDriver(): DataExportDriver {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Directory, File, Paths } = require('expo-file-system') as typeof import('expo-file-system')
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Platform, Share } = require('react-native') as typeof import('react-native')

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
          file.write(contents)
          return file.uri
        },
      }
    },
    async shareFile(contents, fileName) {
      const file = new File(Paths.cache, fileName)
      try {
        file.create({ overwrite: true })
        file.write(contents)
        await Share.share({
          url: file.uri,
          message: 'Project Varna Skin Health Export (JSON)',
          title: 'Project Varna — Export Data',
        })
      } finally {
        try {
          if (file.exists) file.delete()
        } catch {
          // Preserve the original export/share error if temporary-file cleanup fails.
        }
      }
    },
  }
}
