import * as Contacts from 'expo-contacts';
import { Linking, Platform } from 'react-native';
import { updateUserSettings } from '@/db/authRepository';
import { bulkSyncDeviceContacts } from '@/db/ledgerRepository';
import { formatTaka } from '@/utils/formatters';

export interface ContactSyncResult {
  permissionGranted: boolean;
  syncedCount: number;
  syncedAt: string | null;
  message: string;
}

/**
 * Request device contacts permission and sync phone numbers into the offline SQLite contacts table.
 */
export async function syncPhoneContactsToLedger(userId: string): Promise<ContactSyncResult> {
  if (Platform.OS === 'web') {
    return {
      permissionGranted: false,
      syncedCount: 0,
      syncedAt: null,
      message: 'ওয়েব ব্রাউজারে ফোনের কন্টাক্ট সিঙ্ক সাপোর্ট করে না; ম্যানুয়ালি কাস্টমার যোগ করুন।',
    };
  }

  const { status } = await Contacts.requestPermissionsAsync();
  if (status !== 'granted') {
    return {
      permissionGranted: false,
      syncedCount: 0,
      syncedAt: null,
      message: 'ফোনের কন্টাক্ট পারমিশন দেওয়া হয়নি। সেটিংস থেকে অনুমতি দিন।',
    };
  }

  const { data } = await Contacts.getContactsAsync({
    fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
    sort: Contacts.SortTypes.FirstName,
  });

  const validItems: { deviceContactId: string; name: string; phone: string }[] = [];

  for (const contact of data) {
    const primaryPhone = contact.phoneNumbers?.[0]?.number?.trim();
    const displayName = contact.name?.trim();
    if (!primaryPhone || !displayName) continue;

    validItems.push({
      deviceContactId: contact.id,
      name: displayName,
      phone: primaryPhone,
    });
  }

  const syncedCount = await bulkSyncDeviceContacts(userId, validItems);
  const syncedAt = new Date().toISOString();
  await updateUserSettings(userId, { lastContactSyncAt: syncedAt });

  return {
    permissionGranted: true,
    syncedCount,
    syncedAt,
    message: `${syncedCount}টি কন্টাক্ট সফলভাবে সিঙ্ক হয়েছে।`,
  };
}

/**
 * Open the phone dialer for a customer's number.
 */
export async function callCustomerPhone(phone: string): Promise<void> {
  const sanitized = phone.replace(/[^\d+]/g, '');
  if (!sanitized) return;
  const url = `tel:${sanitized}`;
  const supported = await Linking.canOpenURL(url);
  if (supported) {
    await Linking.openURL(url);
  }
}

/**
 * Open the SMS composer with a pre-filled Bangla payment reminder ("তাগাদা").
 */
export async function sendSmsReminder(params: {
  phone: string;
  customerName: string;
  balance: number;
  businessName?: string;
}): Promise<void> {
  const sanitized = params.phone.replace(/[^\d+]/g, '');
  if (!sanitized) return;

  const shopLabel = params.businessName?.trim() || 'হিসাবখাতা';
  const amountText = formatTaka(Math.abs(params.balance));
  const message =
    params.balance > 0
      ? `আসসালামু আলাইকুম ${params.customerName}, ${shopLabel}-এ আপনার বর্তমান বকেয়া ${amountText}। অনুগ্রহ করে সুবিধামতো পরিশোধ করবেন। ধন্যবাদ।`
      : `আসসালামু আলাইকুম ${params.customerName}, ${shopLabel}-এ আপনার জের ${amountText} পাওনা রয়েছে। ধন্যবাদ।`;

  const separator = Platform.OS === 'ios' ? '&' : '?';
  const url = `sms:${sanitized}${separator}body=${encodeURIComponent(message)}`;
  const supported = await Linking.canOpenURL(url);
  if (supported) {
    await Linking.openURL(url);
  }
}
