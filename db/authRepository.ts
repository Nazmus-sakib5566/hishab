import * as Crypto from 'expo-crypto';
import { createLocalId, getDatabase } from '@/db/database';
import type { AppSettings, UserAccount } from '@/types/ledger';

interface UserRow {
  id: string;
  name: string;
  business_name: string;
  email: string;
  password_hash: string;
  is_verified: number;
  created_at: string;
}

interface SettingsRow {
  user_id: string;
  auto_contact_sync: number;
  auto_sms_reminder: number;
  last_contact_sync_at: string | null;
}

function mapUserRow(row: UserRow): UserAccount {
  return {
    id: row.id,
    name: row.name,
    businessName: row.business_name,
    email: row.email,
    passwordHash: row.password_hash,
    isVerified: row.is_verified === 1,
    createdAt: row.created_at,
  };
}

/**
 * Hash password locally with SHA-256 + normalized email salt for offline login verification.
 */
export async function hashPassword(email: string, password: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `hisabkhata:${normalizedEmail}:${password}`
  );
}

export async function findUserByEmail(email: string): Promise<UserAccount | null> {
  const db = await getDatabase();
  const normalizedEmail = email.trim().toLowerCase();
  const row = await db.getFirstAsync<UserRow>(
    'SELECT * FROM users WHERE email = ?',
    [normalizedEmail]
  );
  return row ? mapUserRow(row) : null;
}

export async function findUserById(userId: string): Promise<UserAccount | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<UserRow>(
    'SELECT * FROM users WHERE id = ?',
    [userId]
  );
  return row ? mapUserRow(row) : null;
}

/**
 * Save a newly verified user account locally into SQLite and initialize default settings.
 */
export async function createVerifiedUser(params: {
  name: string;
  businessName?: string;
  email: string;
  password: string;
}): Promise<UserAccount> {
  const db = await getDatabase();
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = await findUserByEmail(normalizedEmail);
  const passwordHash = await hashPassword(normalizedEmail, params.password);
  const businessName = (params.businessName ?? '').trim();
  const now = new Date().toISOString();

  if (existing) {
    if (existing.isVerified) {
      throw new Error('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।');
    }
    await db.runAsync(
      `UPDATE users
       SET name = ?, business_name = ?, password_hash = ?, is_verified = 1
       WHERE id = ?`,
      [params.name.trim(), businessName, passwordHash, existing.id]
    );
    return {
      ...existing,
      name: params.name.trim(),
      businessName,
      passwordHash,
      isVerified: true,
    };
  }

  const userId = createLocalId('usr');

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO users (id, name, business_name, email, password_hash, is_verified, created_at)
       VALUES (?, ?, ?, ?, ?, 1, ?)`,
      [userId, params.name.trim(), businessName, normalizedEmail, passwordHash, now]
    );

    await db.runAsync(
      `INSERT OR IGNORE INTO app_settings (user_id, auto_contact_sync, auto_sms_reminder, last_contact_sync_at)
       VALUES (?, 1, 1, NULL)`,
      [userId]
    );
  });

  return {
    id: userId,
    name: params.name.trim(),
    businessName,
    email: normalizedEmail,
    passwordHash,
    isVerified: true,
    createdAt: now,
  };
}

/**
 * Offline login against local SQLite users table.
 */
export async function authenticateLocalUser(email: string, password: string): Promise<UserAccount> {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await findUserByEmail(normalizedEmail);

  if (!user) {
    throw new Error('এই ফোনে এই ইমেইলের কোনো অ্যাকাউন্ট পাওয়া যায়নি। নতুন অ্যাকাউন্ট খুলুন।');
  }

  if (!user.isVerified) {
    throw new Error('অ্যাকাউন্টটি এখনো ইমেইল OTP দিয়ে ভেরিফাই করা হয়নি।');
  }

  const inputHash = await hashPassword(normalizedEmail, password);
  if (inputHash !== user.passwordHash) {
    throw new Error('ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।');
  }

  return user;
}

export async function getUserSettings(userId: string): Promise<AppSettings> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<SettingsRow>(
    'SELECT * FROM app_settings WHERE user_id = ?',
    [userId]
  );

  if (!row) {
    await db.runAsync(
      `INSERT OR IGNORE INTO app_settings (user_id, auto_contact_sync, auto_sms_reminder, last_contact_sync_at)
       VALUES (?, 1, 1, NULL)`,
      [userId]
    );
    return {
      autoContactSync: true,
      autoSmsReminder: true,
      lastContactSyncAt: null,
    };
  }

  return {
    autoContactSync: row.auto_contact_sync === 1,
    autoSmsReminder: row.auto_sms_reminder === 1,
    lastContactSyncAt: row.last_contact_sync_at,
  };
}

export async function updateUserSettings(
  userId: string,
  partial: Partial<AppSettings>
): Promise<AppSettings> {
  const current = await getUserSettings(userId);
  const next: AppSettings = {
    autoContactSync: partial.autoContactSync ?? current.autoContactSync,
    autoSmsReminder: partial.autoSmsReminder ?? current.autoSmsReminder,
    lastContactSyncAt:
      partial.lastContactSyncAt !== undefined ? partial.lastContactSyncAt : current.lastContactSyncAt,
  };

  const db = await getDatabase();
  await db.runAsync(
    `INSERT INTO app_settings (user_id, auto_contact_sync, auto_sms_reminder, last_contact_sync_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
       auto_contact_sync = excluded.auto_contact_sync,
       auto_sms_reminder = excluded.auto_sms_reminder,
       last_contact_sync_at = excluded.last_contact_sync_at`,
    [
      userId,
      next.autoContactSync ? 1 : 0,
      next.autoSmsReminder ? 1 : 0,
      next.lastContactSyncAt,
    ]
  );

  return next;
}
