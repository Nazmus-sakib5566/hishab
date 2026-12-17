import { createLocalId, readWebStore, writeWebStore } from '@/db/database.web';
import type {
  ContactRecord,
  ContactWithBalance,
  TransactionRecord,
  TransactionType,
  TransactionWithContact,
} from '@/types/ledger';
import { normalizePhoneNumber } from '@/utils/formatters';
import { calculateBalanceFromTransactions } from '@/utils/ledgerCalculations';

function enrichContacts(
  contacts: ContactRecord[],
  transactions: TransactionRecord[]
): ContactWithBalance[] {
  const txByContact = new Map<string, TransactionRecord[]>();
  for (const tx of transactions) {
    const list = txByContact.get(tx.contactId);
    if (list) list.push(tx);
    else txByContact.set(tx.contactId, [tx]);
  }

  return contacts
    .map((c) => {
      const txs = txByContact.get(c.id) ?? [];
      const balance = calculateBalanceFromTransactions(txs);
      const lastTransactionAt =
        txs.length > 0
          ? txs.reduce((latest, item) => (item.createdAt > latest ? item.createdAt : latest), txs[0].createdAt)
          : null;

      return {
        ...c,
        balance,
        transactionCount: txs.length,
        lastTransactionAt,
      };
    })
    .sort((a, b) => {
      if (a.lastTransactionAt && !b.lastTransactionAt) return -1;
      if (!a.lastTransactionAt && b.lastTransactionAt) return 1;
      if (a.lastTransactionAt && b.lastTransactionAt) {
        return b.lastTransactionAt.localeCompare(a.lastTransactionAt);
      }
      return a.name.localeCompare(b.name);
    });
}

export async function listContactsWithBalances(userId: string): Promise<ContactWithBalance[]> {
  const store = readWebStore();
  const userContacts = store.contacts.filter((c) => c.userId === userId);
  const userTxs = store.transactions.filter((t) => t.userId === userId);
  return enrichContacts(userContacts, userTxs);
}

export async function getContactById(
  userId: string,
  contactId: string
): Promise<ContactWithBalance | null> {
  const all = await listContactsWithBalances(userId);
  return all.find((c) => c.id === contactId) ?? null;
}

export async function upsertContact(params: {
  userId: string;
  name: string;
  phone: string;
  deviceContactId?: string | null;
  isSyncedFromDevice?: boolean;
}): Promise<ContactRecord> {
  const store = readWebStore();
  const normalizedPhone = normalizePhoneNumber(params.phone) || `manual_${Date.now()}`;
  const now = new Date().toISOString();

  const existing = store.contacts.find(
    (c) => c.userId === params.userId && c.normalizedPhone === normalizedPhone
  );

  if (existing) {
    const updated: ContactRecord = {
      ...existing,
      name: params.name.trim(),
      phone: params.phone.trim(),
      deviceContactId: params.deviceContactId ?? existing.deviceContactId,
      isSyncedFromDevice: existing.isSyncedFromDevice || Boolean(params.isSyncedFromDevice),
      updatedAt: now,
    };
    store.contacts = store.contacts.map((c) => (c.id === existing.id ? updated : c));
    writeWebStore(store);
    return updated;
  }

  const created: ContactRecord = {
    id: createLocalId('cnt'),
    userId: params.userId,
    deviceContactId: params.deviceContactId ?? null,
    name: params.name.trim(),
    phone: params.phone.trim(),
    normalizedPhone,
    isSyncedFromDevice: Boolean(params.isSyncedFromDevice),
    createdAt: now,
    updatedAt: now,
  };
  store.contacts.push(created);
  writeWebStore(store);
  return created;
}

export async function bulkSyncDeviceContacts(
  userId: string,
  items: { deviceContactId: string; name: string; phone: string }[]
): Promise<number> {
  let count = 0;
  for (const item of items) {
    await upsertContact({
      userId,
      name: item.name,
      phone: item.phone,
      deviceContactId: item.deviceContactId,
      isSyncedFromDevice: true,
    });
    count += 1;
  }
  return count;
}

export async function listTransactionsForContact(
  userId: string,
  contactId: string
): Promise<TransactionRecord[]> {
  const store = readWebStore();
  return store.transactions
    .filter((t) => t.userId === userId && t.contactId === contactId)
    .sort((a, b) => {
      const dateCmp = b.transactionDate.localeCompare(a.transactionDate);
      return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
    });
}

export async function listAllTransactions(
  userId: string,
  limit = 200
): Promise<TransactionWithContact[]> {
  const store = readWebStore();
  const contactMap = new Map(
    store.contacts.filter((c) => c.userId === userId).map((c) => [c.id, c])
  );

  return store.transactions
    .filter((t) => t.userId === userId && contactMap.has(t.contactId))
    .sort((a, b) => {
      const dateCmp = b.transactionDate.localeCompare(a.transactionDate);
      return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
    })
    .slice(0, limit)
    .map((t) => {
      const contact = contactMap.get(t.contactId)!;
      return {
        ...t,
        contactName: contact.name,
        contactPhone: contact.phone,
      };
    });
}

export async function addTransaction(params: {
  userId: string;
  contactId: string;
  type: TransactionType;
  amount: number;
  note?: string;
  transactionDate?: string;
}): Promise<TransactionRecord> {
  if (params.amount <= 0 || !Number.isFinite(params.amount)) {
    throw new Error('সঠিক টাকার পরিমাণ লিখুন।');
  }

  const store = readWebStore();
  const now = new Date().toISOString();
  const created: TransactionRecord = {
    id: createLocalId('txn'),
    userId: params.userId,
    contactId: params.contactId,
    type: params.type,
    amount: Math.round(params.amount * 100) / 100,
    note: (params.note ?? '').trim(),
    transactionDate: params.transactionDate || now.slice(0, 10),
    createdAt: now,
  };

  store.transactions.push(created);
  writeWebStore(store);
  return created;
}

export async function updateTransaction(params: {
  userId: string;
  transactionId: string;
  type: TransactionType;
  amount: number;
  note: string;
  transactionDate: string;
}): Promise<void> {
  if (params.amount <= 0 || !Number.isFinite(params.amount)) {
    throw new Error('সঠিক টাকার পরিমাণ লিখুন।');
  }

  const store = readWebStore();
  const roundedAmount = Math.round(params.amount * 100) / 100;
  store.transactions = store.transactions.map((t) =>
    t.id === params.transactionId && t.userId === params.userId
      ? {
          ...t,
          type: params.type,
          amount: roundedAmount,
          note: params.note.trim(),
          transactionDate: params.transactionDate,
        }
      : t
  );
  writeWebStore(store);
}

export async function updateContactDetails(params: {
  userId: string;
  contactId: string;
  name: string;
  phone: string;
}): Promise<void> {
  const store = readWebStore();
  const normalizedPhone = normalizePhoneNumber(params.phone) || `manual_${Date.now()}`;
  const now = new Date().toISOString();
  store.contacts = store.contacts.map((c) =>
    c.id === params.contactId && c.userId === params.userId
      ? {
          ...c,
          name: params.name.trim(),
          phone: params.phone.trim(),
          normalizedPhone,
          updatedAt: now,
        }
      : c
  );
  writeWebStore(store);
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  const store = readWebStore();
  store.transactions = store.transactions.filter(
    (t) => !(t.id === transactionId && t.userId === userId)
  );
  writeWebStore(store);
}

export async function deleteContact(userId: string, contactId: string): Promise<void> {
  const store = readWebStore();
  store.contacts = store.contacts.filter((c) => !(c.id === contactId && c.userId === userId));
  store.transactions = store.transactions.filter(
    (t) => !(t.contactId === contactId && t.userId === userId)
  );
  writeWebStore(store);
}

export async function exportUserBackupData(userId: string): Promise<{
  version: number;
  exportedAt: string;
  contacts: ContactRecord[];
  transactions: TransactionRecord[];
}> {
  const store = readWebStore();
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    contacts: store.contacts.filter((c) => c.userId === userId),
    transactions: store.transactions.filter((t) => t.userId === userId),
  };
}

export async function importUserBackupData(
  userId: string,
  payload: {
    contacts: ContactRecord[];
    transactions: TransactionRecord[];
  }
): Promise<{ importedContacts: number; importedTransactions: number }> {
  let importedContacts = 0;
  let importedTransactions = 0;
  const contactIdMap = new Map<string, string>();
  const store = readWebStore();

  for (const c of payload.contacts) {
    const normalized = normalizePhoneNumber(c.phone) || c.normalizedPhone || c.id;
    const existing = store.contacts.find(
      (row) => row.userId === userId && row.normalizedPhone === normalized
    );
    if (existing) {
      contactIdMap.set(c.id, existing.id);
    } else {
      const newId = createLocalId('cnt');
      contactIdMap.set(c.id, newId);
      store.contacts.push({
        ...c,
        id: newId,
        userId,
        normalizedPhone: normalized,
      });
      importedContacts += 1;
    }
  }

  for (const t of payload.transactions) {
    const mappedId = contactIdMap.get(t.contactId);
    if (!mappedId) continue;
    store.transactions.push({
      ...t,
      id: createLocalId('txn'),
      userId,
      contactId: mappedId,
    });
    importedTransactions += 1;
  }

  writeWebStore(store);
  return { importedContacts, importedTransactions };
}
