import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import {
  addTransaction,
  deleteContact,
  deleteTransaction,
  listAllTransactions,
  listContactsWithBalances,
  updateContactDetails,
  updateTransaction,
  upsertContact,
} from '@/db/ledgerRepository';
import { syncPhoneContactsToLedger } from '@/services/contactsService';
import type {
  ContactWithBalance,
  LedgerSummary,
  TransactionType,
  TransactionWithContact,
} from '@/types/ledger';
import { calculateLedgerSummary } from '@/utils/ledgerCalculations';

interface LedgerContextValue {
  contacts: ContactWithBalance[];
  recentTransactions: TransactionWithContact[];
  summary: LedgerSummary;
  isLoading: boolean;
  isSyncingContacts: boolean;
  refreshLedger: () => Promise<void>;
  syncContactsNow: () => Promise<{ syncedCount: number; message: string }>;
  createManualContact: (name: string, phone: string) => Promise<ContactWithBalance>;
  recordTransaction: (params: {
    contactId: string;
    type: TransactionType;
    amount: number;
    note?: string;
    transactionDate?: string;
  }) => Promise<void>;
  editTransaction: (params: {
    transactionId: string;
    type: TransactionType;
    amount: number;
    note: string;
    transactionDate: string;
  }) => Promise<void>;
  editContact: (params: {
    contactId: string;
    name: string;
    phone: string;
  }) => Promise<void>;
  removeTransaction: (transactionId: string) => Promise<void>;
  removeContact: (contactId: string) => Promise<void>;
}

const LedgerContext = createContext<LedgerContextValue | null>(null);

export function LedgerProvider({ children }: { children: React.ReactNode }) {
  const { user, settings, refreshSettings } = useAuth();
  const [contacts, setContacts] = useState<ContactWithBalance[]>([]);
  const [recentTransactions, setRecentTransactions] = useState<TransactionWithContact[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);

  const refreshLedger = useCallback(async () => {
    if (!user) {
      setContacts([]);
      setRecentTransactions([]);
      return;
    }

    setIsLoading(true);
    try {
      const [contactRows, txRows] = await Promise.all([
        listContactsWithBalances(user.id),
        listAllTransactions(user.id, 300),
      ]);
      setContacts(contactRows);
      setRecentTransactions(txRows);
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    refreshLedger();
  }, [refreshLedger]);

  // Trigger automatic phone contact sync once per session if enabled and never synced yet
  useEffect(() => {
    if (!user || !settings.autoContactSync || settings.lastContactSyncAt) return;

    let cancelled = false;
    (async () => {
      try {
        setIsSyncingContacts(true);
        const result = await syncPhoneContactsToLedger(user.id);
        if (!cancelled && result.permissionGranted) {
          await refreshSettings();
          await refreshLedger();
        }
      } catch {
        // Silent auto-sync failure; user can still sync manually or add contacts
      } finally {
        if (!cancelled) setIsSyncingContacts(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, settings.autoContactSync, settings.lastContactSyncAt, refreshLedger, refreshSettings]);

  const syncContactsNow = useCallback(async () => {
    if (!user) return { syncedCount: 0, message: 'প্রথমে লগইন করুন।' };
    setIsSyncingContacts(true);
    try {
      const result = await syncPhoneContactsToLedger(user.id);
      await refreshSettings();
      await refreshLedger();
      return { syncedCount: result.syncedCount, message: result.message };
    } finally {
      setIsSyncingContacts(false);
    }
  }, [user, refreshLedger, refreshSettings]);

  const createManualContact = useCallback(
    async (name: string, phone: string) => {
      if (!user) throw new Error('অ্যাকাউন্ট লগইন করা নেই।');
      const created = await upsertContact({
        userId: user.id,
        name,
        phone,
        isSyncedFromDevice: false,
      });
      await refreshLedger();
      return {
        ...created,
        balance: 0,
        transactionCount: 0,
        lastTransactionAt: null,
      };
    },
    [user, refreshLedger]
  );

  const recordTransaction = useCallback(
    async (params: {
      contactId: string;
      type: TransactionType;
      amount: number;
      note?: string;
      transactionDate?: string;
    }) => {
      if (!user) throw new Error('অ্যাকাউন্ট লগইন করা নেই।');
      await addTransaction({
        userId: user.id,
        ...params,
      });
      await refreshLedger();
    },
    [user, refreshLedger]
  );

  const editTransaction = useCallback(
    async (params: {
      transactionId: string;
      type: TransactionType;
      amount: number;
      note: string;
      transactionDate: string;
    }) => {
      if (!user) throw new Error('অ্যাকাউন্ট লগইন করা নেই।');
      await updateTransaction({
        userId: user.id,
        ...params,
      });
      await refreshLedger();
    },
    [user, refreshLedger]
  );

  const editContact = useCallback(
    async (params: { contactId: string; name: string; phone: string }) => {
      if (!user) throw new Error('অ্যাকাউন্ট লগইন করা নেই।');
      await updateContactDetails({
        userId: user.id,
        ...params,
      });
      await refreshLedger();
    },
    [user, refreshLedger]
  );

  const removeTransaction = useCallback(
    async (transactionId: string) => {
      if (!user) return;
      await deleteTransaction(user.id, transactionId);
      await refreshLedger();
    },
    [user, refreshLedger]
  );

  const removeContact = useCallback(
    async (contactId: string) => {
      if (!user) return;
      await deleteContact(user.id, contactId);
      await refreshLedger();
    },
    [user, refreshLedger]
  );

  const summary = useMemo(() => calculateLedgerSummary(contacts), [contacts]);

  return (
    <LedgerContext.Provider
      value={{
        contacts,
        recentTransactions,
        summary,
        isLoading,
        isSyncingContacts,
        refreshLedger,
        syncContactsNow,
        createManualContact,
        recordTransaction,
        editTransaction,
        editContact,
        removeTransaction,
        removeContact,
      }}
    >
      {children}
    </LedgerContext.Provider>
  );
}

export function useLedger(): LedgerContextValue {
  const ctx = useContext(LedgerContext);
  if (!ctx) {
    throw new Error('useLedger must be used inside LedgerProvider');
  }
  return ctx;
}
