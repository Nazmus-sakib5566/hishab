import type { AppSettings, ContactRecord, TransactionRecord, UserAccount } from '@/types/ledger';

const WEB_STORE_KEY = 'hisabkhata_web_offline_store_v1';

export interface WebStoreData {
  users: UserAccount[];
  contacts: ContactRecord[];
  transactions: TransactionRecord[];
  settingsByUser: Record<string, AppSettings>;
}

const EMPTY_STORE: WebStoreData = {
  users: [],
  contacts: [],
  transactions: [],
  settingsByUser: {},
};

let memoryFallback: WebStoreData = {
  users: [],
  contacts: [],
  transactions: [],
  settingsByUser: {},
};

export function readWebStore(): WebStoreData {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(WEB_STORE_KEY);
      if (!raw) return { ...EMPTY_STORE, users: [], contacts: [], transactions: [], settingsByUser: {} };
      const parsed = JSON.parse(raw) as Partial<WebStoreData>;
      return {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        contacts: Array.isArray(parsed.contacts) ? parsed.contacts : [],
        transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
        settingsByUser: parsed.settingsByUser && typeof parsed.settingsByUser === 'object' ? parsed.settingsByUser : {},
      };
    }
  } catch {
    // Fallback to in-memory store
  }
  return memoryFallback;
}

export function writeWebStore(next: WebStoreData): void {
  memoryFallback = next;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(WEB_STORE_KEY, JSON.stringify(next));
    }
  } catch {
    // Ignore quota errors in restricted web contexts
  }
}

export async function getDatabase(): Promise<null> {
  return null;
}

export function createLocalId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${random}`;
}
