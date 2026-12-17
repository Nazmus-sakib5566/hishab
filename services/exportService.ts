import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import {
  exportUserBackupData,
  importUserBackupData,
  listContactsWithBalances,
} from '@/db/ledgerRepository';
import type { ContactWithBalance, TransactionRecord } from '@/types/ledger';
import { formatBanglaDate, formatTaka } from '@/utils/formatters';
import { calculateLedgerSummary } from '@/utils/ledgerCalculations';

/**
 * Generate and share a PDF statement for the entire Khata or a single customer.
 */
export async function exportKhataPdf(params: {
  userId: string;
  businessName: string;
  ownerName: string;
}): Promise<void> {
  const contacts = await listContactsWithBalances(params.userId);
  const summary = calculateLedgerSummary(contacts);
  const todayStr = formatBanglaDate(new Date().toISOString());

  const rowsHtml = contacts
    .filter((c) => c.balance !== 0 || c.transactionCount > 0)
    .map((c) => {
      const statusText =
        c.balance > 0
          ? `<span style="color:#15803D;font-weight:700;">পাবেন ${formatTaka(c.balance)}</span>`
          : c.balance < 0
            ? `<span style="color:#B91C1C;font-weight:700;">দিবেন ${formatTaka(c.balance)}</span>`
            : `<span style="color:#64748B;">পরিশোধিত (৳০)</span>`;
      return `
        <tr>
          <td>${escapeHtml(c.name)}</td>
          <td>${escapeHtml(c.phone)}</td>
          <td style="text-align:right;">${statusText}</td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: sans-serif; padding: 24px; color: #0F172A; }
        h1 { margin: 0 0 4px 0; color: #16A34A; font-size: 22px; }
        p.meta { margin: 0 0 18px 0; color: #475569; font-size: 13px; }
        .summary { display: flex; gap: 12px; margin-bottom: 20px; }
        .card { flex: 1; border: 1px solid #E2E8F0; border-radius: 10px; padding: 12px; }
        .label { font-size: 12px; color: #64748B; }
        .val-green { font-size: 18px; font-weight: 700; color: #16A34A; margin-top: 4px; }
        .val-red { font-size: 18px; font-weight: 700; color: #DC2626; margin-top: 4px; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th, td { border-bottom: 1px solid #E2E8F0; padding: 10px 8px; font-size: 13px; text-align: left; }
        th { background: #F8FAFC; color: #334155; }
      </style>
    </head>
    <body>
      <h1>হিসাবখাতা (HisabKhata) - খাতার রিপোর্ট</h1>
      <p class="meta">প্রতিষ্ঠান: ${escapeHtml(params.businessName || params.ownerName)} • তারিখ: ${todayStr}</p>
      <div class="summary">
        <div class="card">
          <div class="label">মোট পাবেন</div>
          <div class="val-green">${formatTaka(summary.totalReceivable)}</div>
        </div>
        <div class="card">
          <div class="label">মোট দিবেন</div>
          <div class="val-red">${formatTaka(summary.totalPayable)}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>কাস্টমারের নাম</th>
            <th>মোবাইল নম্বর</th>
            <th style="text-align:right;">বর্তমান জের</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="3" style="text-align:center;color:#64748B;">কোনো লেনদেন পাওয়া যায়নি</td></tr>'}
        </tbody>
      </table>
    </body>
    </html>
  `;

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'হিসাবখাতা পিডিএফ শেয়ার/সংরক্ষণ করুন',
      UTI: 'com.adobe.pdf',
    });
  } else {
    await Print.printAsync({ html });
  }
}

/**
 * Generate and share a PDF ledger statement for one specific customer.
 */
export async function exportCustomerLedgerPdf(params: {
  contact: ContactWithBalance;
  transactions: TransactionRecord[];
  businessName: string;
}): Promise<void> {
  const rowsHtml = params.transactions
    .map((tx) => {
      const sign = tx.type === 'RECEIVED' ? '+' : '-';
      const color = tx.type === 'RECEIVED' ? '#16A34A' : '#DC2626';
      const label =
        tx.note || (tx.type === 'RECEIVED' ? 'টাকা জমা দিল (দিবে)' : 'মালামাল/টাকা নিল (পাবে)');
      return `
        <tr>
          <td>${formatBanglaDate(tx.transactionDate)}</td>
          <td>${escapeHtml(label)}</td>
          <td style="text-align:right;color:${color};font-weight:700;">${sign}${formatTaka(tx.amount)}</td>
        </tr>
      `;
    })
    .join('');

  const balanceLabel =
    params.contact.balance > 0
      ? `পাবেন ${formatTaka(params.contact.balance)}`
      : params.contact.balance < 0
        ? `দিবেন ${formatTaka(params.contact.balance)}`
        : 'পরিশোধিত (৳০)';

  const html = `
    <!DOCTYPE html>
    <html lang="bn">
    <head>
      <meta charset="utf-8" />
      <style>
        body { font-family: sans-serif; padding: 24px; color: #0F172A; }
        h1 { margin: 0 0 4px 0; font-size: 20px; color: #0F172A; }
        p { margin: 0 0 14px 0; color: #475569; font-size: 13px; }
        .badge { display:inline-block; padding: 8px 14px; border-radius: 8px; background: #ECFDF5; color: #15803D; font-weight: 700; margin-bottom: 16px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border-bottom: 1px solid #E2E8F0; padding: 10px 8px; font-size: 13px; text-align: left; }
        th { background: #F8FAFC; }
      </style>
    </head>
    <body>
      <h1>${escapeHtml(params.contact.name)} (${escapeHtml(params.contact.phone)})</h1>
      <p>${escapeHtml(params.businessName || 'হিসাবখাতা')} • ব্যক্তিগত লেজার বিবরণী</p>
      <div class="badge">বর্তমান জের: ${balanceLabel}</div>
      <table>
        <thead>
          <tr>
            <th>তারিখ</th>
            <th>বিবরণ</th>
            <th style="text-align:right;">পরিমাণ</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml || '<tr><td colspan="3" style="text-align:center;color:#64748B;">কোনো লেনদেন নেই</td></tr>'}
        </tbody>
      </table>
    </body>
    </html>
  `;

  if (Platform.OS === 'web') {
    await Print.printAsync({ html });
    return;
  }

  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: `${params.contact.name} - লেজার পিডিএফ`,
      UTI: 'com.adobe.pdf',
    });
  }
}

/**
 * Save and share an offline JSON backup of the user's contacts and transactions.
 */
export async function exportLocalBackupFile(userId: string): Promise<string> {
  const backup = await exportUserBackupData(userId);
  const jsonString = JSON.stringify(backup, null, 2);
  const fileName = `hisabkhata_backup_${new Date().toISOString().slice(0, 10)}.json`;

  if (Platform.OS === 'web') {
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return fileName;
  }

  const directory = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!directory) {
    throw new Error('ফোনের স্টোরেজ ডিরেক্টরি পাওয়া যায়নি।');
  }

  const fileUri = `${directory}${fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, jsonString, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'হিসাবখাতা ডাটা ব্যাকআপ সংরক্ষণ করুন',
    });
  }

  return fileUri;
}

/**
 * Pick a JSON backup file from device storage and restore entries offline.
 */
export async function importLocalBackupFile(
  userId: string
): Promise<{ importedContacts: number; importedTransactions: number } | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets?.[0]?.uri) {
    return null;
  }

  const content = await FileSystem.readAsStringAsync(result.assets[0].uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const parsed = JSON.parse(content) as {
    contacts?: unknown;
    transactions?: unknown;
  };

  if (!Array.isArray(parsed.contacts) || !Array.isArray(parsed.transactions)) {
    throw new Error('সঠিক হিসাবখাতা ব্যাকআপ ফাইল নয়।');
  }

  return importUserBackupData(userId, {
    contacts: parsed.contacts as never,
    transactions: parsed.transactions as never,
  });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
