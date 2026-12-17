import * as SQLite from 'expo-sqlite';

const DB_NAME = 'hisabkhata_offline_v1.db';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * Open and initialize the local SQLite database with required tables and indexes.
 * All user ledger data lives offline on the user's device.
 */
export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    const db = await SQLite.openDatabaseAsync(DB_NAME);
    await db.execAsync(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        business_name TEXT NOT NULL DEFAULT '',
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        is_verified INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS contacts (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        device_contact_id TEXT,
        name TEXT NOT NULL,
        phone TEXT NOT NULL,
        normalized_phone TEXT NOT NULL,
        is_synced_from_device INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );

      CREATE UNIQUE INDEX IF NOT EXISTS idx_contacts_user_phone
        ON contacts(user_id, normalized_phone);

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY NOT NULL,
        user_id TEXT NOT NULL,
        contact_id TEXT NOT NULL,
        type TEXT NOT NULL CHECK(type IN ('RECEIVED', 'GAVE')),
        amount REAL NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        transaction_date TEXT NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_user_contact
        ON transactions(user_id, contact_id, transaction_date DESC, created_at DESC);

      CREATE TABLE IF NOT EXISTS app_settings (
        user_id TEXT PRIMARY KEY NOT NULL,
        auto_contact_sync INTEGER NOT NULL DEFAULT 1,
        auto_sms_reminder INTEGER NOT NULL DEFAULT 1,
        last_contact_sync_at TEXT,
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      );
    `);

    dbInstance = db;
    return db;
  })();

  return initPromise;
}

/**
 * Generate a lightweight unique ID suitable for offline-first local rows.
 */
export function createLocalId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${random}`;
}
