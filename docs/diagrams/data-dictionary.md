> Historical schema proposal. Includes future MongoDB concepts and fields/statuses that differ from the implemented schema. See [storage architecture](../architecture/storage.md) and the [SQLite migrations](../../src/storage/db/migrations.ts) for the current app.

# Data Dictionary - Project Varna

This document outlines the database schema for both local SQLite storage and optional cloud-based MongoDB Atlas metadata synchronization.

## 1. Local Database (SQLite)
The **Source of Truth** on the mobile device. Photos are stored as files in the app's private folder, with relative paths stored here.

### Table: `ScanRecord`
Stores individual skin disease scan results.

| Field | Type | Constraint | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `id` | UUID | PK | Unique identifier generated on the phone. | Confirmed |
| `createdAt` | TIMESTAMP | Not Null | Timestamp of record creation. | Confirmed |
| `updatedAt` | TIMESTAMP | Not Null | Timestamp of last modification. | Confirmed |
| `deletedAt` | TIMESTAMP | Nullable | Soft-deletion marker (for sync). | Confirmed |
| `syncState` | TEXT | Not Null | `local-only`, `pending`, or `synced`. | Confirmed |
| `ownerId` | TEXT | Nullable | Clerk/User ID (null for guests). | Confirmed |
| `modelVersion` | TEXT | Not Null | Version of TFLite model used. | Confirmed |
| `imagePath` | TEXT | Not Null | Relative path to local full image file. | Confirmed |
| `thumbnailPath` | TEXT | Not Null | Relative path to local thumbnail file. | Confirmed |
| `riskLevel` | TEXT | Not Null | Calculated risk assessment. | Confirmed |
| `topClass` | TEXT | Not Null | Result of highest probability model class. | Confirmed |
| `malignantProbability` | REAL | Not Null | Probability of malignancy. | Confirmed |
| `allProbabilities` | JSON TEXT | Not Null | Serialized JSON with all class probabilities. | Confirmed |
| `bodySite` | TEXT | Nullable | Anatomical site of lesion. | Planned (Phase 3) |
| `symptomNotes` | TEXT | Nullable | User notes for lesion. | Planned (Phase 3) |
| `lesionId` | TEXT | Nullable | Identifier for longitudinal tracking. | Planned (Future) |

### Table: `Settings`
Stores application-level configuration.

| Field | Type | Constraint | Description | Status |
| :--- | :--- | :--- | :--- | :--- |
| `id` | INTEGER | PK | ID. | Confirmed |
| `syncEnabled` | BOOLEAN | Not Null | Flag for cloud synchronization. | Confirmed |
| `consentTimestamp` | TIMESTAMP | Nullable | Timestamp of synchronization consent. | Confirmed |
| `privacyVersion` | TEXT | Nullable | Version of privacy text agreed to. | Confirmed |

***

## 2. Cloud Database (MongoDB Atlas)
Optional backup and restore mechanism for scan metadata. **Photos are not stored in the cloud.**

### Collection: `Users`
Stores account-specific synchronization settings.

| Field | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `clerkId` | TEXT | PK | Clerk user identifier. |
| `syncEnabled` | BOOLEAN | Not Null | User preference for cloud sync. |
| `consentTimestamp` | TIMESTAMP | Nullable | Timestamp of last consent. |
| `privacyVersion` | TEXT | Nullable | Version of privacy text agreed to. |

### Collection: `Scans`
Stores backed-up scan metadata. Note: Restored cloud records do not include original photos.

| Field | Type | Constraint | Description |
| :--- | :--- | :--- | :--- |
| `scanId` | UUID | PK | Unique scan identifier. |
| `userId` | TEXT | FK | Reference to `Users.clerkId`. |
| `resultFields` | JSON | Not Null | Serialized scan results (risk, prob, etc). |
| `updatedAt` | TIMESTAMP | Not Null | Timestamp of last modification. |
| `deletedAt` | TIMESTAMP | Nullable | Soft-deletion marker. |

**Constraint:** A unique index on `(userId, scanId)` is enforced to prevent duplicates.
