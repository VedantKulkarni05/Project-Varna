import type { SQLiteDatabase } from 'expo-sqlite'

export const DATABASE_VERSION = 4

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

CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY NOT NULL,
  ownerId TEXT NOT NULL DEFAULT '',
  scanId TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('hourly', 'daily', 'weekly', 'monthly', 'custom')),
  scheduledAt TEXT NOT NULL,
  customIntervalHours INTEGER,
  notificationId TEXT,
  isPaused INTEGER NOT NULL DEFAULT 0 CHECK (isPaused IN (0, 1)),
  privacyMode INTEGER NOT NULL DEFAULT 0 CHECK (privacyMode IN (0, 1)),
  bodySite TEXT,
  lesionClass TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS reminders_owner_id_idx ON reminders (ownerId);
CREATE INDEX IF NOT EXISTS reminders_scan_id_idx ON reminders (scanId);
CREATE INDEX IF NOT EXISTS reminders_scheduled_at_idx ON reminders (scheduledAt);
`

export const MIGRATION_V2_SQL = `
CREATE TABLE IF NOT EXISTS reminders (
  id TEXT PRIMARY KEY NOT NULL,
  ownerId TEXT NOT NULL DEFAULT '',
  scanId TEXT NOT NULL,
  frequency TEXT NOT NULL CHECK (frequency IN ('hourly', 'daily', 'weekly', 'monthly', 'custom')),
  scheduledAt TEXT NOT NULL,
  customIntervalHours INTEGER,
  notificationId TEXT,
  isPaused INTEGER NOT NULL DEFAULT 0 CHECK (isPaused IN (0, 1)),
  privacyMode INTEGER NOT NULL DEFAULT 0 CHECK (privacyMode IN (0, 1)),
  bodySite TEXT,
  lesionClass TEXT,
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS reminders_owner_id_idx ON reminders (ownerId);
CREATE INDEX IF NOT EXISTS reminders_scan_id_idx ON reminders (scanId);
CREATE INDEX IF NOT EXISTS reminders_scheduled_at_idx ON reminders (scheduledAt);
`

export const MIGRATION_V3_SQL = `
ALTER TABLE reminders ADD COLUMN repeats INTEGER NOT NULL DEFAULT 0 CHECK (repeats IN (0, 1));

CREATE TABLE IF NOT EXISTS privacy_cleanup (
  ownerId TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('scan-photos', 'notification', 'exports')),
  target TEXT NOT NULL,
  PRIMARY KEY (ownerId, kind, target)
);
`

export const MIGRATION_V4_SQL = `
ALTER TABLE scans ADD COLUMN seedEligible INTEGER NOT NULL DEFAULT 0;
CREATE TABLE sync_accounts (
  ownerId TEXT PRIMARY KEY NOT NULL CHECK (ownerId <> ''),
  state TEXT NOT NULL DEFAULT 'off',
  generation INTEGER NOT NULL DEFAULT 0,
  wipe INTEGER NOT NULL DEFAULT 0,
  consentAt TEXT,
  consentVersion TEXT,
  controlCursor INTEGER NOT NULL DEFAULT 0,
  resultCursor INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE sync_queue (
  operation TEXT PRIMARY KEY NOT NULL,
  ownerId TEXT NOT NULL CHECK (ownerId <> ''),
  action TEXT NOT NULL CHECK (action IN ('enable','disable','wipe','delete-scan','results')),
  target TEXT NOT NULL DEFAULT '',
  UNIQUE(ownerId, action, target)
);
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
    } else if (currentVersion === 1) {
      await db.execAsync(MIGRATION_V2_SQL)
    }

    if (currentVersion < 3) await db.execAsync(MIGRATION_V3_SQL)
    await db.execAsync(MIGRATION_V4_SQL)
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`)
  })
}
