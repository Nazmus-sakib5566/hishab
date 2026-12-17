import type { ContactWithBalance, LedgerSummary, TransactionRecord } from '@/types/ledger';

/**
 * Compute net balance for a list of transactions:
 * GAVE ("পাবে / দিলাম") increases what the customer owes you (+amount).
 * RECEIVED ("দিবে / পেলাম") decreases what the customer owes you (-amount).
 */
export function calculateBalanceFromTransactions(
  transactions: Pick<TransactionRecord, 'type' | 'amount'>[]
): number {
  let balance = 0;
  for (const tx of transactions) {
    if (tx.type === 'GAVE') {
      balance += tx.amount;
    } else if (tx.type === 'RECEIVED') {
      balance -= tx.amount;
    }
  }
  return Math.round(balance * 100) / 100;
}

/**
 * Compute overall dashboard and report summary from contacts with balances.
 */
export function calculateLedgerSummary(contacts: Pick<ContactWithBalance, 'balance'>[]): LedgerSummary {
  let totalReceivable = 0;
  let totalPayable = 0;
  let dueContactsCount = 0;
  let settledContactsCount = 0;

  for (const contact of contacts) {
    if (contact.balance > 0) {
      totalReceivable += contact.balance;
      dueContactsCount += 1;
    } else if (contact.balance < 0) {
      totalPayable += Math.abs(contact.balance);
      dueContactsCount += 1;
    } else {
      settledContactsCount += 1;
    }
  }

  return {
    totalReceivable: Math.round(totalReceivable * 100) / 100,
    totalPayable: Math.round(totalPayable * 100) / 100,
    totalContacts: contacts.length,
    dueContactsCount,
    settledContactsCount,
  };
}

export type ContactFilterTab = 'ALL' | 'RECEIVABLE' | 'PAYABLE';

/**
 * Filter contacts by tab ("সকল কন্টাক্ট", "পাবেন", "দিবেন") and search query.
 */
export function filterContacts(
  contacts: ContactWithBalance[],
  tab: ContactFilterTab,
  query: string
): ContactWithBalance[] {
  const trimmedQuery = query.trim().toLowerCase();

  return contacts.filter((contact) => {
    if (tab === 'RECEIVABLE' && contact.balance <= 0) return false;
    if (tab === 'PAYABLE' && contact.balance >= 0) return false;

    if (!trimmedQuery) return true;
    return (
      contact.name.toLowerCase().includes(trimmedQuery) ||
      contact.phone.toLowerCase().includes(trimmedQuery) ||
      contact.normalizedPhone.includes(trimmedQuery)
    );
  });
}
