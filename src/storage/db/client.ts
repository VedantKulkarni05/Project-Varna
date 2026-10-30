import type { SQLiteDatabase } from 'expo-sqlite'
import { migrateDbIfNeeded } from './migrations'

export const DATABASE_NAME = 'project-varna.db'

export async function initializeDatabase(db: SQLiteDatabase): Promise<void> {
  await migrateDbIfNeeded(db)
}
