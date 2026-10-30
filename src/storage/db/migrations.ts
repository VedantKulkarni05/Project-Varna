import type { SQLiteDatabase } from 'expo-sqlite'

export const DATABASE_VERSION = 1

export const INITIAL_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS scans (
  id TEXT PRIMARY KEY NOT NULL,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL,
  deletedAt TEXT,
  syncState TEXT NOT NULL DEFAULT 'local-only'
    CHECK (syncState IN ('local-only', 'pending', 'synced')),
  ownerId TEXT NOT NULL DEFAULT '',
  modelVersion TEXT NOT NULL,
  imagePath TEXT NOT NULL,
  thumbnailPath TEXT NOT NULL,
  riskLevel TEXT NOT NULL
    CHECK (riskLevel IN ('low', 'high', 'uncertain')),
  topClass TEXT NOT NULL,
  malignantProbability REAL NOT NULL,
  allProbabilities TEXT NOT NULL,
  bodySite TEXT,
  symptomNotes TEXT,
  lesionId TEXT
);

CREATE INDEX IF NOT EXISTS scans_created_at_idx ON scans (createdAt DESC);
CREATE INDEX IF NOT EXISTS scans_owner_id_idx ON scans (ownerId);
CREATE INDEX IF NOT EXISTS scans_risk_level_idx ON scans (riskLevel);
CREATE INDEX IF NOT EXISTS scans_lesion_id_idx ON scans (lesionId);

CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY NOT NULL CHECK (id = 1),
  syncEnabled INTEGER NOT NULL DEFAULT 0 CHECK (syncEnabled IN (0, 1)),
  consentAt TEXT,
  consentVersion TEXT
);

INSERT OR IGNORE INTO settings (id, syncEnabled) VALUES (1, 0);
`

export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  const versionRow = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version')
  const currentVersion = versionRow?.user_version ?? 0

  if (currentVersion > DATABASE_VERSION) {
    throw new Error(`Database version ${currentVersion} is newer than supported version ${DATABASE_VERSION}`)
  }

  if (currentVersion === DATABASE_VERSION) {
    return
  }

  // WAL mode must be set outside any transaction — SQLite forbids changing
  // journal mode from within a transaction.
  await db.execAsync('PRAGMA journal_mode = WAL;')

  await db.withTransactionAsync(async () => {
    if (currentVersion === 0) {
      await db.execAsync(INITIAL_SCHEMA_SQL)
    }

    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`)
  })
}
