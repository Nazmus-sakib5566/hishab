import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatBanglaDate,
  formatPhoneDisplay,
  formatTaka,
  normalizePhoneNumber,
  toBanglaDigits,
} from '../utils/formatters.ts';
import {
  calculateBalanceFromTransactions,
  calculateLedgerSummary,
  filterContacts,
} from '../utils/ledgerCalculations.ts';

test('toBanglaDigits converts ASCII numbers to Bangla numerals', () => {
  assert.equal(toBanglaDigits('01712-345678'), '০১৭১২-৩৪৫৬৭৮');
  assert.equal(toBanglaDigits(25400), '২৫৪০০');
});

test('formatTaka formats amounts with South Asian grouping and Taka symbol', () => {
  assert.equal(formatTaka(25400), '৳২৫,৪০০');
  assert.equal(formatTaka(125400), '৳১,২৫,৪০০');
  assert.equal(formatTaka(-3500), '৳৩,৫০০');
});

test('formatBanglaDate formats ISO dates cleanly in Bangla', () => {
  assert.equal(formatBanglaDate('2026-12-17'), '১৭ ডিসে, ২০২৬');
});

test('normalizePhoneNumber and formatPhoneDisplay handle BD numbers', () => {
  assert.equal(normalizePhoneNumber('+880 1712-345678'), '01712345678');
  assert.equal(normalizePhoneNumber('8801823456789'), '01823456789');
  assert.equal(formatPhoneDisplay('+8801712345678'), '01712-345678');
});

test('calculateBalanceFromTransactions computes net receivable/payable accurately', () => {
  const balance = calculateBalanceFromTransactions([
    { type: 'GAVE', amount: 8500 }, // customer owes 8500
    { type: 'RECEIVED', amount: 5000 }, // customer paid 5000
  ]);
  assert.equal(balance, 3500); // পাবেন ৳৩,৫০০

  const negativeBalance = calculateBalanceFromTransactions([
    { type: 'GAVE', amount: 1000 },
    { type: 'RECEIVED', amount: 2200 },
  ]);
  assert.equal(negativeBalance, -1200); // দিবেন ৳১,২০০
});

test('calculateLedgerSummary aggregates total receivable, payable, due and settled counts', () => {
  const summary = calculateLedgerSummary([
    { balance: 3500 },
    { balance: -1200 },
    { balance: 0 },
    { balance: 21900 },
  ]);

  assert.equal(summary.totalReceivable, 25400);
  assert.equal(summary.totalPayable, 1200);
  assert.equal(summary.totalContacts, 4);
  assert.equal(summary.dueContactsCount, 3);
  assert.equal(summary.settledContactsCount, 1);
});

test('filterContacts filters by tab and search query', () => {
  const contacts = [
    {
      id: '1',
      userId: 'u1',
      deviceContactId: null,
      name: 'হাসান আলী',
      phone: '01712-345678',
      normalizedPhone: '01712345678',
      isSyncedFromDevice: true,
      createdAt: '',
      updatedAt: '',
      balance: 3500,
      transactionCount: 2,
      lastTransactionAt: null,
    },
    {
      id: '2',
      userId: 'u1',
      deviceContactId: null,
      name: 'করিম উদ্দিন',
      phone: '01823-456789',
      normalizedPhone: '01823456789',
      isSyncedFromDevice: true,
      createdAt: '',
      updatedAt: '',
      balance: -1200,
      transactionCount: 1,
      lastTransactionAt: null,
    },
    {
      id: '3',
      userId: 'u1',
      deviceContactId: null,
      name: 'রাফসান আহমেদ',
      phone: '01911-223344',
      normalizedPhone: '01911223344',
      isSyncedFromDevice: false,
      createdAt: '',
      updatedAt: '',
      balance: 0,
      transactionCount: 0,
      lastTransactionAt: null,
    },
  ];

  assert.equal(filterContacts(contacts, 'RECEIVABLE', '').length, 1);
  assert.equal(filterContacts(contacts, 'PAYABLE', '').length, 1);
  assert.equal(filterContacts(contacts, 'ALL', '01823')[0].id, '2');
  assert.equal(filterContacts(contacts, 'ALL', 'হাসান')[0].id, '1');
  assert.equal(filterContacts(contacts, 'PAYABLE', 'হাসান').length, 0);
});

test('edge cases: decimal amounts, zero balance settlement, and BD country code normalization', () => {
  assert.equal(formatTaka(1250.5), '৳১,২৫০.৫');
  assert.equal(normalizePhoneNumber('01712 345 678'), '01712345678');

  const settled = calculateBalanceFromTransactions([
    { type: 'GAVE', amount: 1500.75 },
    { type: 'RECEIVED', amount: 1500.75 },
  ]);
  assert.equal(settled, 0);
});
