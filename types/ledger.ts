export type TransactionType = 'RECEIVED' | 'GAVE';
// RECEIVED = 'দিবে / পেলাম (+)' -> customer paid you -> reduces what they owe you
// GAVE = 'পাবে / দিলাম (-)' -> you gave money/goods to customer -> increases what they owe you

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  businessName: string;
  passwordHash: string;
  isVerified: boolean;
  createdAt: string;
}

export interface ContactRecord {
  id: string;
  userId: string;
  deviceContactId: string | null;
  name: string;
  phone: string;
  normalizedPhone: string;
  isSyncedFromDevice: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ContactWithBalance extends ContactRecord {
  /**
   * Net balance from the business owner's perspective:
   * > 0 => Customer owes you ("পাবেন")
   * < 0 => You owe customer ("দিবেন")
   * = 0 => Settled ("হিসাব নেই")
   */
  balance: number;
  transactionCount: number;
  lastTransactionAt: string | null;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  contactId: string;
  type: TransactionType;
  amount: number;
  note: string;
  transactionDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface TransactionWithContact extends TransactionRecord {
  contactName: string;
  contactPhone: string;
}

export interface LedgerSummary {
  totalReceivable: number; // মোট পাবেন
  totalPayable: number; // মোট দিবেন
  totalContacts: number;
  dueContactsCount: number; // বকেয়া কন্টাক্ট (balance != 0)
  settledContactsCount: number; // পরিশোধিত (balance == 0)
}

export interface AppSettings {
  autoContactSync: boolean;
  autoSmsReminder: boolean;
  lastContactSyncAt: string | null;
}
