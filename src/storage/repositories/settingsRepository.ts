import type { SQLiteDatabase } from 'expo-sqlite'
import type { ScanSettings } from '../types'

interface SettingsRow {
  syncEnabled: number
  consentAt: string | null
  consentVersion: string | null
}

export async function getSettings(db: SQLiteDatabase): Promise<ScanSettings> {
  const row = await db.getFirstAsync<SettingsRow>(
    'SELECT syncEnabled, consentAt, consentVersion FROM settings WHERE id = 1',
  )

  return {
    syncEnabled: row?.syncEnabled === 1,
    consentAt: row?.consentAt ?? null,
    consentVersion: row?.consentVersion ?? null,
  }
}

export async function updateSettings(
  db: SQLiteDatabase,
  settings: ScanSettings,
): Promise<void> {
  await db.runAsync(
    `UPDATE settings
     SET syncEnabled = ?, consentAt = ?, consentVersion = ?
     WHERE id = 1`,
    settings.syncEnabled ? 1 : 0,
    settings.consentAt,
    settings.consentVersion,
  )
}
