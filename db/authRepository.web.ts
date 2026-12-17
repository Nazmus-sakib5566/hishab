import * as Crypto from 'expo-crypto';
import { createLocalId, readWebStore, writeWebStore } from '@/db/database.web';
import type { AppSettings, UserAccount } from '@/types/ledger';

export async function hashPassword(email: string, password: string): Promise<string> {
  const normalizedEmail = email.trim().toLowerCase();
  const payload = `hisabkhata:${normalizedEmail}:${password}`;
  try {
    return await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, payload);
  } catch {
    // Deterministic fallback when Web Crypto subtle is unavailable on non-HTTPS LAN URLs
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i += 1) {
      hash ^= payload.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return `fnv_${(hash >>> 0).toString(16)}`;
  }
}

export async function findUserByEmail(email: string): Promise<UserAccount | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const store = readWebStore();
  return store.users.find((u) => u.email === normalizedEmail) ?? null;
}

export async function findUserById(userId: string): Promise<UserAccount | null> {
  const store = readWebStore();
  return store.users.find((u) => u.id === userId) ?? null;
}

export async function createVerifiedUser(params: {
  name: string;
  businessName?: string;
  email: string;
  password: string;
}): Promise<UserAccount> {
  const store = readWebStore();
  const normalizedEmail = params.email.trim().toLowerCase();
  const existing = store.users.find((u) => u.email === normalizedEmail);
  const passwordHash = await hashPassword(normalizedEmail, params.password);
  const businessName = (params.businessName ?? '').trim();
  const now = new Date().toISOString();

  if (existing) {
    if (existing.isVerified) {
      throw new Error('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।');
    }
    const updated: UserAccount = {
      ...existing,
      name: params.name.trim(),
      businessName,
      passwordHash,
      isVerified: true,
    };
    store.users = store.users.map((u) => (u.id === existing.id ? updated : u));
    writeWebStore(store);
    return updated;
  }

  const created: UserAccount = {
    id: createLocalId('usr'),
    name: params.name.trim(),
    businessName,
    email: normalizedEmail,
    passwordHash,
    isVerified: true,
    createdAt: now,
  };

  store.users.push(created);
  if (!store.settingsByUser[created.id]) {
    store.settingsByUser[created.id] = {
      autoContactSync: true,
      autoSmsReminder: true,
      lastContactSyncAt: null,
    };
  }
  writeWebStore(store);
  return created;
}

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
  const store = readWebStore();
  const existing = store.settingsByUser[userId];
  if (existing) return existing;

  const defaults: AppSettings = {
    autoContactSync: true,
    autoSmsReminder: true,
    lastContactSyncAt: null,
  };
  store.settingsByUser[userId] = defaults;
  writeWebStore(store);
  return defaults;
}

export async function updateUserSettings(
  userId: string,
  partial: Partial<AppSettings>
): Promise<AppSettings> {
  const store = readWebStore();
  const current = store.settingsByUser[userId] ?? {
    autoContactSync: true,
    autoSmsReminder: true,
    lastContactSyncAt: null,
  };

  const next: AppSettings = {
    autoContactSync: partial.autoContactSync ?? current.autoContactSync,
    autoSmsReminder: partial.autoSmsReminder ?? current.autoSmsReminder,
    lastContactSyncAt:
      partial.lastContactSyncAt !== undefined ? partial.lastContactSyncAt : current.lastContactSyncAt,
  };

  store.settingsByUser[userId] = next;
  writeWebStore(store);
  return next;
}
