import { createLocalId, getDatabase } from '@/db/database';
import type {
  ContactRecord,
  ContactWithBalance,
  TransactionRecord,
  TransactionType,
  TransactionWithContact,
} from '@/types/ledger';
import { normalizePhoneNumber } from '@/utils/formatters';

interface ContactBalanceRow {
  id: string;
  user_id: string;
  device_contact_id: string | null;
  name: string;
  phone: string;
  normalized_phone: string;
  is_synced_from_device: number;
  created_at: string;
  updated_at: string;
  balance: number | null;
  transaction_count: number | null;
  last_transaction_at: string | null;
}

interface TransactionRow {
  id: string;
  user_id: string;
  contact_id: string;
  type: TransactionType;
  amount: number;
  note: string;
  transaction_date: string;
  created_at: string;
}

interface TransactionWithContactRow extends TransactionRow {
  contact_name: string;
  contact_phone: string;
}

function mapContactBalanceRow(row: ContactBalanceRow): ContactWithBalance {
  return {
    id: row.id,
    userId: row.user_id,
    deviceContactId: row.device_contact_id,
    name: row.name,
    phone: row.phone,
    normalizedPhone: row.normalized_phone,
    isSyncedFromDevice: row.is_synced_from_device === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    balance: Math.round((row.balance ?? 0) * 100) / 100,
    transactionCount: row.transaction_count ?? 0,
    lastTransactionAt: row.last_transaction_at,
  };
}

function mapTransactionRow(row: TransactionRow): TransactionRecord {
  return {
    id: row.id,
    userId: row.user_id,
    contactId: row.contact_id,
    type: row.type,
    amount: row.amount,
    note: row.note,
    transactionDate: row.transaction_date,
    createdAt: row.created_at,
  };
}

export async function listContactsWithBalances(userId: string): Promise<ContactWithBalance[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<ContactBalanceRow>(
    `SELECT
       c.*,
       COALESCE(SUM(CASE
         WHEN t.type = 'GAVE' THEN t.amount
         WHEN t.type = 'RECEIVED' THEN -t.amount
         ELSE 0
       END), 0) AS balance,
       COUNT(t.id) AS transaction_count,
       MAX(t.created_at) AS last_transaction_at
     FROM contacts c
     LEFT JOIN transactions t ON t.contact_id = c.id AND t.user_id = c.user_id
     WHERE c.user_id = ?
     GROUP BY c.id
     ORDER BY
       CASE WHEN MAX(t.created_at) IS NOT NULL THEN 0 ELSE 1 END,
       MAX(t.created_at) DESC,
       c.name COLLATE NOCASE ASC`,
    [userId]
  );
  return rows.map(mapContactBalanceRow);
}

export async function getContactById(
  userId: string,
  contactId: string
): Promise<ContactWithBalance | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<ContactBalanceRow>(
    `SELECT
       c.*,
       COALESCE(SUM(CASE
         WHEN t.type = 'GAVE' THEN t.amount
         WHEN t.type = 'RECEIVED' THEN -t.amount
         ELSE 0
       END), 0) AS balance,
       COUNT(t.id) AS transaction_count,
       MAX(t.created_at) AS last_transaction_at
     FROM contacts c
     LEFT JOIN transactions t ON t.contact_id = c.id AND t.user_id = c.user_id
     WHERE c.user_id = ? AND c.id = ?
     GROUP BY c.id`,
    [userId, contactId]
  );
  return row ? mapContactBalanceRow(row) : null;
}

export async function upsertContact(params: {
  userId: string;
  name: string;
  phone: string;
  deviceContactId?: string | null;
  isSyncedFromDevice?: boolean;
}): Promise<ContactRecord> {
  const db = await getDatabase();
  const normalizedPhone = normalizePhoneNumber(params.phone) || `manual_${Date.now()}`;
  const now = new Date().toISOString();

  const existing = await db.getFirstAsync<{ id: string; created_at: string }>(
    'SELECT id, created_at FROM contacts WHERE user_id = ? AND normalized_phone = ?',
    [params.userId, normalizedPhone]
  );

  if (existing) {
    await db.runAsync(
      `UPDATE contacts
       SET name = ?, phone = ?, device_contact_id = COALESCE(?, device_contact_id),
           is_synced_from_device = CASE WHEN ? = 1 THEN 1 ELSE is_synced_from_device END,
           updated_at = ?
       WHERE id = ?`,
      [
        params.name.trim(),
        params.phone.trim(),
        params.deviceContactId ?? null,
        params.isSyncedFromDevice ? 1 : 0,
        now,
        existing.id,
      ]
    );

    return {
      id: existing.id,
      userId: params.userId,
      deviceContactId: params.deviceContactId ?? null,
      name: params.name.trim(),
      phone: params.phone.trim(),
      normalizedPhone,
      isSyncedFromDevice: Boolean(params.isSyncedFromDevice),
      createdAt: existing.created_at,
      updatedAt: now,
    };
  }

  const id = createLocalId('cnt');
  await db.runAsync(
    `INSERT INTO contacts (id, user_id, device_contact_id, name, phone, normalized_phone, is_synced_from_device, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.userId,
      params.deviceContactId ?? null,
      params.name.trim(),
      params.phone.trim(),
      normalizedPhone,
      params.isSyncedFromDevice ? 1 : 0,
      now,
      now,
    ]
  );

  return {
    id,
    userId: params.userId,
    deviceContactId: params.deviceContactId ?? null,
    name: params.name.trim(),
    phone: params.phone.trim(),
    normalizedPhone,
    isSyncedFromDevice: Boolean(params.isSyncedFromDevice),
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Bulk upsert contacts synced from the user's phone address book inside one SQLite transaction.
 */
export async function bulkSyncDeviceContacts(
  userId: string,
  items: { deviceContactId: string; name: string; phone: string }[]
): Promise<number> {
  if (items.length === 0) return 0;

  const db = await getDatabase();
  const now = new Date().toISOString();
  let syncedCount = 0;

  await db.withTransactionAsync(async () => {
    const seen = new Set<string>();
    for (const item of items) {
      const normalized = normalizePhoneNumber(item.phone);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);

      const id = createLocalId('cnt');
      await db.runAsync(
        `INSERT INTO contacts (id, user_id, device_contact_id, name, phone, normalized_phone, is_synced_from_device, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
         ON CONFLICT(user_id, normalized_phone) DO UPDATE SET
           name = excluded.name,
           device_contact_id = COALESCE(excluded.device_contact_id, contacts.device_contact_id),
           is_synced_from_device = 1,
           updated_at = excluded.updated_at`,
        [id, userId, item.deviceContactId, item.name.trim(), item.phone.trim(), normalized, now, now]
      );
      syncedCount += 1;
    }
  });

  return syncedCount;
}

export async function listTransactionsForContact(
  userId: string,
  contactId: string
): Promise<TransactionRecord[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TransactionRow>(
    `SELECT * FROM transactions
     WHERE user_id = ? AND contact_id = ?
     ORDER BY transaction_date DESC, created_at DESC`,
    [userId, contactId]
  );
  return rows.map(mapTransactionRow);
}

export async function listAllTransactions(
  userId: string,
  limit = 200
): Promise<TransactionWithContact[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<TransactionWithContactRow>(
    `SELECT t.*, c.name AS contact_name, c.phone AS contact_phone
     FROM transactions t
     INNER JOIN contacts c ON c.id = t.contact_id
     WHERE t.user_id = ?
     ORDER BY t.transaction_date DESC, t.created_at DESC
     LIMIT ?`,
    [userId, limit]
  );

  return rows.map((row) => ({
    ...mapTransactionRow(row),
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
  }));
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

  const db = await getDatabase();
  const id = createLocalId('txn');
  const now = new Date().toISOString();
  const txDate = params.transactionDate || now.slice(0, 10);
  const roundedAmount = Math.round(params.amount * 100) / 100;

  await db.runAsync(
    `INSERT INTO transactions (id, user_id, contact_id, type, amount, note, transaction_date, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      params.userId,
      params.contactId,
      params.type,
      roundedAmount,
      (params.note ?? '').trim(),
      txDate,
      now,
    ]
  );

  return {
    id,
    userId: params.userId,
    contactId: params.contactId,
    type: params.type,
    amount: roundedAmount,
    note: (params.note ?? '').trim(),
    transactionDate: txDate,
    createdAt: now,
  };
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

  const db = await getDatabase();
  const roundedAmount = Math.round(params.amount * 100) / 100;
  await db.runAsync(
    `UPDATE transactions
     SET type = ?, amount = ?, note = ?, transaction_date = ?
     WHERE id = ? AND user_id = ?`,
    [
      params.type,
      roundedAmount,
      params.note.trim(),
      params.transactionDate,
      params.transactionId,
      params.userId,
    ]
  );
}

export async function updateContactDetails(params: {
  userId: string;
  contactId: string;
  name: string;
  phone: string;
}): Promise<void> {
  const db = await getDatabase();
  const normalizedPhone = normalizePhoneNumber(params.phone) || `manual_${Date.now()}`;
  const now = new Date().toISOString();
  await db.runAsync(
    `UPDATE contacts
     SET name = ?, phone = ?, normalized_phone = ?, updated_at = ?
     WHERE id = ? AND user_id = ?`,
    [params.name.trim(), params.phone.trim(), normalizedPhone, now, params.contactId, params.userId]
  );
}

export async function deleteTransaction(userId: string, transactionId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM transactions WHERE id = ? AND user_id = ?', [
    transactionId,
    userId,
  ]);
}

export async function deleteContact(userId: string, contactId: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM contacts WHERE id = ? AND user_id = ?', [contactId, userId]);
}

/**
 * Export full user ledger snapshot for offline local JSON backup.
 */
export async function exportUserBackupData(userId: string): Promise<{
  version: number;
  exportedAt: string;
  contacts: ContactRecord[];
  transactions: TransactionRecord[];
}> {
  const db = await getDatabase();
  const contactsRows = await db.getAllAsync<{
    id: string;
    user_id: string;
    device_contact_id: string | null;
    name: string;
    phone: string;
    normalized_phone: string;
    is_synced_from_device: number;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM contacts WHERE user_id = ?', [userId]);

  const txRows = await db.getAllAsync<TransactionRow>(
    'SELECT * FROM transactions WHERE user_id = ?',
    [userId]
  );

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    contacts: contactsRows.map((c) => ({
      id: c.id,
      userId: c.user_id,
      deviceContactId: c.device_contact_id,
      name: c.name,
      phone: c.phone,
      normalizedPhone: c.normalized_phone,
      isSyncedFromDevice: c.is_synced_from_device === 1,
      createdAt: c.created_at,
      updatedAt: c.updated_at,
    })),
    transactions: txRows.map(mapTransactionRow),
  };
}

/**
 * Restore contacts and transactions from an exported JSON backup for the current user.
 */
export async function importUserBackupData(
  userId: string,
  payload: {
    contacts: ContactRecord[];
    transactions: TransactionRecord[];
  }
): Promise<{ importedContacts: number; importedTransactions: number }> {
  const db = await getDatabase();
  let importedContacts = 0;
  let importedTransactions = 0;

  await db.withTransactionAsync(async () => {
    const contactIdMap = new Map<string, string>();

    for (const c of payload.contacts) {
      const normalized = normalizePhoneNumber(c.phone) || c.normalizedPhone || c.id;
      const existing = await db.getFirstAsync<{ id: string }>(
        'SELECT id FROM contacts WHERE user_id = ? AND normalized_phone = ?',
        [userId, normalized]
      );

      if (existing) {
        contactIdMap.set(c.id, existing.id);
      } else {
        const newId = createLocalId('cnt');
        contactIdMap.set(c.id, newId);
        await db.runAsync(
          `INSERT INTO contacts (id, user_id, device_contact_id, name, phone, normalized_phone, is_synced_from_device, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            newId,
            userId,
            c.deviceContactId ?? null,
            c.name,
            c.phone,
            normalized,
            c.isSyncedFromDevice ? 1 : 0,
            c.createdAt || new Date().toISOString(),
            c.updatedAt || new Date().toISOString(),
          ]
        );
        importedContacts += 1;
      }
    }

    for (const t of payload.transactions) {
      const mappedContactId = contactIdMap.get(t.contactId);
      if (!mappedContactId) continue;

      const newTxId = createLocalId('txn');
      await db.runAsync(
        `INSERT INTO transactions (id, user_id, contact_id, type, amount, note, transaction_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newTxId,
          userId,
          mappedContactId,
          t.type,
          t.amount,
          t.note ?? '',
          t.transactionDate,
          t.createdAt || new Date().toISOString(),
        ]
      );
      importedTransactions += 1;
    }
  });

  return { importedContacts, importedTransactions };
}
