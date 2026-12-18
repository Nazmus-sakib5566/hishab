import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInSection, haptic, PressableScale } from '@/components/motion';
import { AddContactModal } from '@/components/AddContactModal';
import { ThemedModal } from '@/components/ThemedModal';
import { Colors, Radius, webInputStyle } from '@/constants/theme';
import { useLedger } from '@/context/LedgerContext';
import type { TransactionType } from '@/types/ledger';
import { formatBanglaDate, formatPhoneDisplay, toBanglaDigits } from '@/utils/formatters';

const KEYPAD_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['backspace', '0', '.'],
] as const;

const NOTE_PRESETS: Record<TransactionType, string[]> = {
  RECEIVED: ['টাকা জমা দিল', 'বকেয়া পরিশোধ', 'অগ্রিম জমা'],
  GAVE: ['বাকী মাল ক্রয়', 'নগদ টাকা দিলাম', 'পূর্বের জের'],
};

function getIsoDateOffset(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

export default function AddTransactionScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    contactId?: string;
    type?: string;
    transactionId?: string;
    amount?: string;
    note?: string;
    date?: string;
  }>();
  const { contacts, recordTransaction, editTransaction } = useLedger();

  const isEditMode = Boolean(params.transactionId);
  const initialType: TransactionType = params.type === 'GAVE' ? 'GAVE' : 'RECEIVED';

  const [selectedContactId, setSelectedContactId] = useState<string>(
    params.contactId || contacts[0]?.id || ''
  );
  const [txType, setTxType] = useState<TransactionType>(initialType);
  const [amountRaw, setAmountRaw] = useState<string>(params.amount ?? '');
  const [note, setNote] = useState<string>(params.note ?? '');
  const [txDate, setTxDate] = useState<string>(params.date || getIsoDateOffset(0));
  const [dateModalVisible, setDateModalVisible] = useState(false);
  const [customDateInput, setCustomDateInput] = useState(txDate);
  const [addContactVisible, setAddContactVisible] = useState(false);
  const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

  useEffect(() => {
    if (errorModal) haptic('error');
  }, [errorModal]);
  const [saving, setSaving] = useState(false);

  const selectedContact = useMemo(
    () => contacts.find((c) => c.id === selectedContactId) ?? null,
    [contacts, selectedContactId]
  );

  const isReceived = txType === 'RECEIVED';
  const accentColor = isReceived ? Colors.primaryGreen : Colors.primaryRed;

  const formattedInputAmount = useMemo(() => {
    if (!amountRaw) return '০';
    const [intPart, decPart] = amountRaw.split('.');
    const numInt = Number(intPart || '0');
    const groupedInt = numInt.toLocaleString('en-IN');
    const banglaInt = toBanglaDigits(groupedInt);
    if (decPart !== undefined) {
      return `${banglaInt}.${toBanglaDigits(decPart)}`;
    }
    return banglaInt;
  }, [amountRaw]);

  const handleKeyPress = (key: string) => {
    if (key === 'backspace') {
      setAmountRaw((prev) => prev.slice(0, -1));
      return;
    }
    if (key === '.') {
      setAmountRaw((prev) => {
        if (prev.includes('.')) return prev;
        return prev === '' ? '0.' : `${prev}.`;
      });
      return;
    }
    setAmountRaw((prev) => {
      if (prev.includes('.')) {
        const [, dec] = prev.split('.');
        if ((dec?.length ?? 0) >= 2) return prev;
      }
      if (prev.length >= 10) return prev;
      if (prev === '0') return key;
      return `${prev}${key}`;
    });
  };

  const handleSave = async () => {
    if (!selectedContact) {
      setErrorModal({
        title: 'কাস্টমার নির্বাচন করুন',
        message: 'লেনদেন সংরক্ষণ করতে অনুগ্রহ করে একজন কাস্টমার নির্বাচন করুন।',
      });
      return;
    }

    const numericAmount = Number(amountRaw);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setErrorModal({
        title: 'সঠিক পরিমাণ দিন',
        message: 'অনুগ্রহ করে ০-এর বেশি টাকার পরিমাণ লিখুন।',
      });
      return;
    }

    setSaving(true);
    try {
      if (isEditMode && params.transactionId) {
        await editTransaction({
          transactionId: params.transactionId,
          type: txType,
          amount: numericAmount,
          note,
          transactionDate: txDate,
        });
      } else {
        await recordTransaction({
          contactId: selectedContact.id,
          type: txType,
          amount: numericAmount,
          note,
          transactionDate: txDate,
        });
      }
      haptic('success');
      router.back();
    } catch (err) {
      setErrorModal({
        title: 'সংরক্ষণ করা যায়নি',
        message: err instanceof Error ? err.message : 'ত্রুটি হয়েছে।',
      });
    } finally {
      setSaving(false);
    }
  };

  const applyCustomDate = () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(customDateInput.trim())) {
      setTxDate(customDateInput.trim());
      setDateModalVisible(false);
    } else {
      setErrorModal({
        title: 'সঠিক তারিখ লিখুন',
        message: 'YYYY-MM-DD ফরম্যাটে তারিখ দিন (যেমন: 2026-12-17)।',
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Bar */}
      <View style={styles.header}>
        <PressableScale style={styles.backBtn} onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </PressableScale>
        <Text style={styles.headerTitle}>
          {isEditMode ? 'লেনদেন সংশোধন করুন' : 'টাকা যোগ করুন'}
        </Text>
      </View>

      <ScrollView
        style={styles.flex}
        contentContainerStyle={styles.scrollBody}
        keyboardShouldPersistTaps="handled"
      >
        {/* Customer Title or Picker */}
        {selectedContact && (params.contactId || isEditMode) ? (
          <View style={styles.customerHeader}>
            <Text style={styles.customerTitle}>
              {selectedContact.name} ({formatPhoneDisplay(selectedContact.phone)})
            </Text>
          </View>
        ) : contacts.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pickerRow}>
            {contacts.map((c) => (
              <PressableScale
                key={c.id}
                style={[
                  styles.contactChip,
                  c.id === selectedContactId && styles.contactChipActive,
                ]}
                onPress={() => setSelectedContactId(c.id)}
              >
                <Text
                  style={[
                    styles.contactChipText,
                    c.id === selectedContactId && styles.contactChipTextActive,
                  ]}
                >
                  {c.name}
                </Text>
              </PressableScale>
            ))}
          </ScrollView>
        ) : (
          <PressableScale
            style={styles.emptyContactBanner}
            onPress={() => setAddContactVisible(true)}
          >
            <Ionicons name="person-add-outline" size={18} color={Colors.primaryBlueDark} />
            <Text style={styles.emptyContactBannerText}>প্রথমে একজন কাস্টমার যোগ করুন</Text>
          </PressableScale>
        )}

        {/* Segmented Type Toggle */}
        <View style={styles.segmentWrap}>
          <PressableScale
            style={[
              styles.segmentBtn,
              isReceived && { backgroundColor: Colors.primaryGreen },
            ]}
            onPress={() => setTxType('RECEIVED')}
          >
            <Text style={[styles.segmentText, isReceived && styles.segmentTextActive]}>
              দিবে / পেলাম (+)
            </Text>
          </PressableScale>
          <PressableScale
            style={[
              styles.segmentBtn,
              !isReceived && { backgroundColor: Colors.primaryRed },
            ]}
            onPress={() => setTxType('GAVE')}
          >
            <Text style={[styles.segmentText, !isReceived && styles.segmentTextActive]}>
              পাবে / দিলাম (-)
            </Text>
          </PressableScale>
        </View>

        {/* Amount Display */}
        <View style={styles.amountSection}>
          <Text style={styles.fieldLabel}>টাকার পরিমাণ</Text>
          <View style={[styles.amountDisplayRow, { borderBottomColor: accentColor }]}>
            <Text style={styles.currencySymbol}>৳</Text>
            <Text
              style={[
                styles.amountValue,
                !amountRaw && { color: Colors.textLight },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {formattedInputAmount}
            </Text>
            <View style={[styles.amountCursor, { backgroundColor: accentColor }]} />
          </View>
        </View>

        {/* Note Input */}
        <View style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>বিবরণ / নোট (ঐচ্ছিক)</Text>
          <TextInput
            style={[styles.textInput, webInputStyle]}
            placeholder="যেমন: বাকী মাল ক্রয় বা টাকা জমা"
            placeholderTextColor={Colors.textLight}
            value={note}
            onChangeText={setNote}
          />
          <View style={styles.presetsRow}>
            {NOTE_PRESETS[txType].map((preset) => (
              <PressableScale
                key={preset}
                style={styles.presetChip}
                onPress={() => setNote(preset)}
              >
                <Text style={styles.presetText}>{preset}</Text>
              </PressableScale>
            ))}
          </View>
        </View>

        {/* Date Picker Row */}
        <View style={styles.fieldWrap}>
          <Text style={styles.fieldLabel}>তারিখ</Text>
          <PressableScale
            style={styles.dateRow}
            onPress={() => {
              setCustomDateInput(txDate);
              setDateModalVisible(true);
            }}
          >
            <Text style={styles.dateText}>{formatBanglaDate(txDate)}</Text>
            <Ionicons name="calendar-outline" size={20} color={Colors.textMuted} />
          </PressableScale>
        </View>
      </ScrollView>

      {/* Custom Numeric Keypad & Save Button */}
      <View style={styles.keypadContainer}>
        <View style={styles.keypadGrid}>
          {KEYPAD_ROWS.map((row, rowIndex) => (
            <View key={rowIndex} style={styles.keypadRow}>
              {row.map((key) => (
                <PressableScale
                  key={key}
                  style={({ pressed }) => [
                    styles.keyBtn,
                    pressed && styles.keyBtnPressed,
                  ]}
                  onPress={() => handleKeyPress(key)}
                >
                  {key === 'backspace' ? (
                    <Ionicons name="backspace-outline" size={22} color={Colors.textPrimary} />
                  ) : (
                    <Text style={styles.keyText}>{key}</Text>
                  )}
                </PressableScale>
              ))}
            </View>
          ))}
        </View>

        <PressableScale
          style={({ pressed }) => [
            styles.saveBtn,
            { backgroundColor: accentColor },
            saving && styles.disabledBtn,
            pressed && { opacity: 0.9 },
          ]}
          onPress={handleSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={Colors.white} />
          ) : (
            <Text style={styles.saveBtnText}>
              {isEditMode ? 'আপডেট করুন (Update Entry)' : 'সংরক্ষণ করুন (Save Entry)'}
            </Text>
          )}
        </PressableScale>
      </View>

      {/* Date Modal */}
      <Modal
        visible={dateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setDateModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>তারিখ নির্বাচন করুন</Text>
            <View style={styles.quickDatesRow}>
              <PressableScale
                style={styles.quickDateChip}
                onPress={() => {
                  setTxDate(getIsoDateOffset(0));
                  setDateModalVisible(false);
                }}
              >
                <Text style={styles.quickDateText}>আজ</Text>
              </PressableScale>
              <PressableScale
                style={styles.quickDateChip}
                onPress={() => {
                  setTxDate(getIsoDateOffset(-1));
                  setDateModalVisible(false);
                }}
              >
                <Text style={styles.quickDateText}>গতকাল</Text>
              </PressableScale>
            </View>

            <Text style={styles.modalLabel}>অথবা তারিখ লিখুন (YYYY-MM-DD)</Text>
            <TextInput
              style={[styles.textInput, webInputStyle]}
              value={customDateInput}
              onChangeText={setCustomDateInput}
              placeholder="2026-12-17"
            />

            <View style={styles.modalActions}>
              <PressableScale
                style={styles.modalCancel}
                onPress={() => setDateModalVisible(false)}
              >
                <Text style={styles.modalCancelText}>বাতিল</Text>
              </PressableScale>
              <PressableScale style={styles.modalConfirm} onPress={applyCustomDate}>
                <Text style={styles.modalConfirmText}>ঠিক আছে</Text>
              </PressableScale>
            </View>
          </View>
        </View>
      </Modal>

      <AddContactModal
        visible={addContactVisible}
        onClose={() => setAddContactVisible(false)}
        onCreated={(contact) => setSelectedContactId(contact.id)}
      />

      <ThemedModal
        visible={errorModal !== null}
        title={errorModal?.title ?? ''}
        message={errorModal?.message}
        icon="alert-circle"
        iconColor={Colors.primaryRed}
        onClose={() => setErrorModal(null)}
        actions={[{ label: 'ঠিক আছে', variant: 'primary', onPress: () => setErrorModal(null) }]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.surface,
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  scrollBody: {
    padding: 16,
    gap: 14,
  },
  customerHeader: {
    paddingVertical: 2,
  },
  customerTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  pickerRow: {
    flexDirection: 'row',
  },
  emptyContactBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryBlueLight,
  },
  emptyContactBannerText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.primaryBlueDark,
  },
  contactChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.full,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 8,
  },
  contactChipActive: {
    backgroundColor: Colors.primaryBlue,
    borderColor: Colors.primaryBlue,
  },
  contactChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  contactChipTextActive: {
    color: Colors.white,
  },
  segmentWrap: {
    flexDirection: 'row',
    backgroundColor: '#F1F5F9',
    borderRadius: Radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: Radius.sm,
    alignItems: 'center',
  },
  segmentText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: Colors.textSecondary,
  },
  segmentTextActive: {
    color: Colors.white,
  },
  amountSection: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  amountDisplayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 2,
    paddingBottom: 6,
    gap: 8,
  },
  currencySymbol: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  amountValue: {
    fontSize: 34,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  amountCursor: {
    width: 2.5,
    height: 30,
    borderRadius: 2,
  },
  fieldWrap: {
    gap: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14.5,
    color: Colors.textPrimary,
    backgroundColor: Colors.surfaceMuted,
  },
  presetsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 2,
  },
  presetChip: {
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  presetText: {
    fontSize: 11.5,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 44,
    backgroundColor: Colors.surfaceMuted,
  },
  dateText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  keypadContainer: {
    backgroundColor: Colors.background,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    gap: 10,
  },
  keypadGrid: {
    gap: 8,
  },
  keypadRow: {
    flexDirection: 'row',
    gap: 8,
  },
  keyBtn: {
    flex: 1,
    height: 46,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  keyBtnPressed: {
    backgroundColor: '#E2E8F0',
  },
  keyText: {
    fontSize: 20,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  saveBtn: {
    height: 50,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.7,
  },
  saveBtnText: {
    color: Colors.white,
    fontSize: 15.5,
    fontWeight: '800',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 20,
    gap: 12,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  quickDatesRow: {
    flexDirection: 'row',
    gap: 10,
  },
  quickDateChip: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: Colors.primaryBlueLight,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  quickDateText: {
    color: Colors.primaryBlueDark,
    fontWeight: '700',
    fontSize: 14,
  },
  modalLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  modalCancel: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  modalConfirm: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontWeight: '700',
    color: Colors.white,
  },
});
