import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import {
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInSection, listItemEntering, PressableScale, Skeleton } from '@/components/motion';
import { ThemedModal } from '@/components/ThemedModal';
import { Colors, Radius, webInputStyle } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useLedger } from '@/context/LedgerContext';
import { getContactById, listTransactionsForContact } from '@/db/ledgerRepository';
import { callCustomerPhone, sendSmsReminder } from '@/services/contactsService';
import { exportCustomerLedgerPdf } from '@/services/exportService';
import type { ContactWithBalance, TransactionRecord } from '@/types/ledger';
import { formatBanglaDate, formatPhoneDisplay, formatTaka } from '@/utils/formatters';

export default function CustomerLedgerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { removeTransaction, editContact, removeContact } = useLedger();

  const [contact, setContact] = useState<ContactWithBalance | null>(null);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedTx, setSelectedTx] = useState<TransactionRecord | null>(null);
  const [menuVisible, setMenuVisible] = useState(false);
  const [editContactVisible, setEditContactVisible] = useState(false);
  const [deleteContactConfirm, setDeleteContactConfirm] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string } | null>(null);

  const loadLedger = useCallback(async () => {
    if (!user || !id) return;
    setLoading(true);
    try {
      const [c, txs] = await Promise.all([
        getContactById(user.id, id),
        listTransactionsForContact(user.id, id),
      ]);
      setContact(c);
      setTransactions(txs);
    } finally {
      setLoading(false);
    }
  }, [user, id]);

  useFocusEffect(
    useCallback(() => {
      loadLedger();
    }, [loadLedger])
  );

  const handleExportPdf = async () => {
    if (!contact) return;
    try {
      await exportCustomerLedgerPdf({
        contact,
        transactions,
        businessName: user?.businessName || user?.name || 'হিসাবখাতা',
      });
    } catch (err) {
      setNoticeModal({
        title: 'পিডিএফ ত্রুটি',
        message: err instanceof Error ? err.message : 'পিডিএফ তৈরি করা যায়নি।',
      });
    }
  };

  const handleSaveContactEdit = async () => {
    if (!contact) return;
    if (!editName.trim() || editPhone.replace(/\D/g, '').length < 6) {
      setNoticeModal({ title: 'তথ্য অসম্পূর্ণ', message: 'সঠিক নাম ও মোবাইল নম্বর দিন।' });
      return;
    }
    await editContact({
      contactId: contact.id,
      name: editName,
      phone: editPhone,
    });
    setEditContactVisible(false);
    await loadLedger();
  };

  if (loading && !contact) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.skeletonWrap}>
          <Skeleton style={{ height: 44, width: '60%' }} />
          <Skeleton style={{ height: 150, borderRadius: 20 }} />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} style={{ height: 64, borderRadius: 14 }} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  if (!contact) {
    return (
      <SafeAreaView style={styles.center}>
        <Text style={styles.notFound}>কাস্টমার পাওয়া যায়নি।</Text>
        <PressableScale style={styles.backFallback} onPress={() => router.back()}>
          <Text style={styles.backFallbackText}>ফিরে যান</Text>
        </PressableScale>
      </SafeAreaView>
    );
  }

  const isReceivable = contact.balance > 0;
  const isPayable = contact.balance < 0;
  const cardBg = isReceivable
    ? Colors.primaryGreen
    : isPayable
      ? Colors.primaryRed
      : '#475569';

  const balanceText = isReceivable
    ? `${formatTaka(contact.balance)} পাবেন`
    : isPayable
      ? `${formatTaka(contact.balance)} দিবেন`
      : '৳০ (পরিশোধিত)';

  const renderTransaction = ({ item, index }: { item: TransactionRecord; index: number }) => {
    const isReceived = item.type === 'RECEIVED';
    const isLast = index === transactions.length - 1;

    return (
      <Animated.View entering={listItemEntering(index)}>
      <PressableScale
        scaleTo={0.98}
        style={styles.timelineRow}
        onPress={() => setSelectedTx(item)}
      >
        <View style={styles.timelineRail}>
          <View
            style={[
              styles.timelineDot,
              { backgroundColor: isReceived ? Colors.primaryGreen : Colors.primaryRed },
            ]}
          />
          {!isLast && <View style={styles.timelineLine} />}
        </View>

        <View style={styles.timelineCard}>
          <View style={styles.timelineLeft}>
            <Text style={styles.timelineDate}>{formatBanglaDate(item.transactionDate)}</Text>
            <Text style={styles.timelineTitle}>
              {item.note || (isReceived ? 'টাকা জমা দিল (দিবে)' : 'মালামাল নিল (বাকী)')}
            </Text>
          </View>

          <View style={styles.timelineRight}>
            <View
              style={[
                styles.txBadge,
                isReceived ? styles.txBadgeGreen : styles.txBadgeRed,
              ]}
            >
              <Text
                style={[
                  styles.txBadgeText,
                  isReceived ? styles.txTextGreen : styles.txTextRed,
                ]}
              >
                {isReceived ? '+' : '-'}
                {formatTaka(item.amount)}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={Colors.textLight} />
          </View>
        </View>
      </PressableScale>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Bar */}
      <View style={styles.header}>
        <PressableScale style={styles.headerIcon} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </PressableScale>
        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerName} numberOfLines={1}>
            {contact.name}
          </Text>
          <Text style={styles.headerPhone}>{formatPhoneDisplay(contact.phone)}</Text>
        </View>

        <View style={styles.headerActions}>
          <PressableScale
            style={styles.headerIcon}
            onPress={() => callCustomerPhone(contact.phone)}
          >
            <Ionicons name="call-outline" size={20} color={Colors.textPrimary} />
          </PressableScale>
          <PressableScale
            style={styles.headerIcon}
            onPress={() =>
              sendSmsReminder({
                phone: contact.phone,
                customerName: contact.name,
                balance: contact.balance,
                businessName: user?.businessName || user?.name,
              })
            }
          >
            <Ionicons name="chatbox-ellipses-outline" size={20} color={Colors.textPrimary} />
          </PressableScale>
          <PressableScale style={styles.headerIcon} onPress={handleExportPdf}>
            <Ionicons name="document-text-outline" size={20} color={Colors.primaryBlue} />
          </PressableScale>
          <PressableScale style={styles.headerIcon} onPress={() => setMenuVisible(true)}>
            <Ionicons name="ellipsis-vertical" size={19} color={Colors.textSecondary} />
          </PressableScale>
        </View>
      </View>

      {/* Balance Banner Card */}
      <FadeInSection delay={40} style={[styles.balanceCard, { backgroundColor: cardBg }]}>
        <View pointerEvents="none" style={styles.balanceSheen} />
        <Text style={styles.balanceLabel}>বর্তমান জের:</Text>
        <Text style={styles.balanceValue}>{balanceText}</Text>

        <View style={styles.bannerActions}>
          <PressableScale
            style={styles.smsBtn}
            onPress={() =>
              sendSmsReminder({
                phone: contact.phone,
                customerName: contact.name,
                balance: contact.balance,
                businessName: user?.businessName || user?.name,
              })
            }
          >
            <Ionicons name="mail-outline" size={16} color={Colors.white} />
            <Text style={styles.smsBtnText}>তাগাদা পাঠান (SMS)</Text>
          </PressableScale>

          <PressableScale
            style={styles.callBtn}
            onPress={() => callCustomerPhone(contact.phone)}
          >
            <Ionicons name="call-outline" size={16} color={Colors.textPrimary} />
            <Text style={styles.callBtnText}>কল করুন</Text>
          </PressableScale>
        </View>
      </FadeInSection>

      {/* Timeline List */}
      <Animated.FlatList
        data={transactions}
        keyExtractor={(item) => item.id}
        renderItem={renderTransaction}
        itemLayoutAnimation={LinearTransition.duration(220)}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          transactions.length > 0 ? (
            <Text style={styles.hintText}>* সংশোধন বা মুছতে যেকোনো এন্ট্রিতে ট্যাপ করুন</Text>
          ) : undefined
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="receipt-outline" size={44} color={Colors.textLight} />
            <Text style={styles.emptyTitle}>এখনো কোনো লেনদেন হয়নি</Text>
            <Text style={styles.emptySub}>
              নিচের "+ টাকা দিবে" অথবা "− টাকা পাবে" বাটনে ক্লিক করে প্রথম হিসাব লিখুন।
            </Text>
          </View>
        }
      />

      {/* Sticky Bottom Action Buttons */}
      <View style={styles.bottomBar}>
        <PressableScale
          style={({ pressed }) => [
            styles.bottomBtn,
            { backgroundColor: Colors.primaryGreen },
            pressed && { opacity: 0.88 },
          ]}
          onPress={() =>
            router.push({
              pathname: '/transaction/add',
              params: { contactId: contact.id, type: 'RECEIVED' },
            })
          }
        >
          <Text style={styles.bottomBtnText}>+ টাকা দিবে</Text>
        </PressableScale>

        <PressableScale
          style={({ pressed }) => [
            styles.bottomBtn,
            { backgroundColor: Colors.primaryRed },
            pressed && { opacity: 0.88 },
          ]}
          onPress={() =>
            router.push({
              pathname: '/transaction/add',
              params: { contactId: contact.id, type: 'GAVE' },
            })
          }
        >
          <Text style={styles.bottomBtnText}>− টাকা পাবে</Text>
        </PressableScale>
      </View>

      {/* Transaction Action Modal */}
      <ThemedModal
        visible={selectedTx !== null}
        title="লেনদেন বিবরণ"
        message={
          selectedTx
            ? `${formatBanglaDate(selectedTx.transactionDate)} • ${selectedTx.type === 'RECEIVED' ? 'দিবে / পেলাম' : 'পাবে / দিলাম'}: ${formatTaka(selectedTx.amount)}${selectedTx.note ? `\nনোট: ${selectedTx.note}` : ''}`
            : ''
        }
        icon="receipt-outline"
        iconColor={selectedTx?.type === 'RECEIVED' ? Colors.primaryGreen : Colors.primaryRed}
        onClose={() => setSelectedTx(null)}
        actions={[
          {
            label: 'সংশোধন করুন (Edit)',
            variant: 'primary',
            onPress: () => {
              const tx = selectedTx;
              setSelectedTx(null);
              if (!tx) return;
              router.push({
                pathname: '/transaction/add',
                params: {
                  contactId: contact.id,
                  transactionId: tx.id,
                  type: tx.type,
                  amount: String(tx.amount),
                  note: tx.note,
                  date: tx.transactionDate,
                },
              });
            },
          },
          {
            label: 'মুছে ফেলুন (Delete)',
            variant: 'danger',
            onPress: async () => {
              const tx = selectedTx;
              setSelectedTx(null);
              if (!tx) return;
              await removeTransaction(tx.id);
              await loadLedger();
            },
          },
          { label: 'বন্ধ করুন', variant: 'cancel', onPress: () => setSelectedTx(null) },
        ]}
      />

      {/* Contact Options Modal */}
      <ThemedModal
        visible={menuVisible}
        title={contact.name}
        message={formatPhoneDisplay(contact.phone)}
        icon="person-circle-outline"
        iconColor={Colors.primaryBlue}
        onClose={() => setMenuVisible(false)}
        actions={[
          {
            label: 'তথ্য এডিট করুন',
            variant: 'primary',
            onPress: () => {
              setMenuVisible(false);
              setEditName(contact.name);
              setEditPhone(contact.phone);
              setEditContactVisible(true);
            },
          },
          {
            label: 'কাস্টমার ও সব হিসাব মুছুন',
            variant: 'danger',
            onPress: () => {
              setMenuVisible(false);
              setDeleteContactConfirm(true);
            },
          },
          { label: 'বাতিল', variant: 'cancel', onPress: () => setMenuVisible(false) },
        ]}
      />

      {/* Delete Contact Confirm Modal */}
      <ThemedModal
        visible={deleteContactConfirm}
        title="কাস্টমার মুছবেন?"
        message={`${contact.name}-এর সব লেনদেন স্থায়ীভাবে মুছে যাবে। আপনি কি নিশ্চিত?`}
        icon="warning-outline"
        iconColor={Colors.primaryRed}
        onClose={() => setDeleteContactConfirm(false)}
        actions={[
          {
            label: 'হ্যাঁ, মুছে ফেলুন',
            variant: 'danger',
            onPress: async () => {
              setDeleteContactConfirm(false);
              await removeContact(contact.id);
              router.back();
            },
          },
          { label: 'না', variant: 'cancel', onPress: () => setDeleteContactConfirm(false) },
        ]}
      />

      {/* Edit Contact Modal */}
      <Modal
        visible={editContactVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEditContactVisible(false)}
      >
        <View style={styles.editBackdrop}>
          <View style={styles.editCard}>
            <Text style={styles.editTitle}>কাস্টমার তথ্য সংশোধন</Text>
            <Text style={styles.editLabel}>নাম</Text>
            <TextInput
              style={[styles.editInput, webInputStyle]}
              value={editName}
              onChangeText={setEditName}
              placeholder="নাম"
            />
            <Text style={styles.editLabel}>মোবাইল নম্বর</Text>
            <TextInput
              style={[styles.editInput, webInputStyle]}
              value={editPhone}
              onChangeText={setEditPhone}
              keyboardType="phone-pad"
              placeholder="মোবাইল নম্বর"
            />
            <View style={styles.editActions}>
              <PressableScale
                style={styles.editCancelBtn}
                onPress={() => setEditContactVisible(false)}
              >
                <Text style={styles.editCancelText}>বাতিল</Text>
              </PressableScale>
              <PressableScale style={styles.editSaveBtn} onPress={handleSaveContactEdit}>
                <Text style={styles.editSaveText}>সংরক্ষণ</Text>
              </PressableScale>
            </View>
          </View>
        </View>
      </Modal>

      <ThemedModal
        visible={noticeModal !== null}
        title={noticeModal?.title ?? ''}
        message={noticeModal?.message}
        icon="information-circle"
        iconColor={Colors.primaryBlue}
        onClose={() => setNoticeModal(null)}
        actions={[{ label: 'ঠিক আছে', variant: 'primary', onPress: () => setNoticeModal(null) }]}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  skeletonWrap: {
    padding: 16,
    gap: 12,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    gap: 12,
  },
  notFound: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  backFallback: {
    backgroundColor: Colors.primaryBlue,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  backFallbackText: {
    color: Colors.white,
    fontWeight: '700',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    flex: 1,
  },
  headerName: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerPhone: {
    fontSize: 12,
    color: Colors.textMuted,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  balanceCard: {
    marginHorizontal: 16,
    borderRadius: Radius.xl,
    padding: 16,
    marginBottom: 14,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 4,
  },
  balanceSheen: {
    position: 'absolute',
    top: -32,
    right: -24,
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  balanceLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.9)',
  },
  balanceValue: {
    fontSize: 24,
    fontWeight: '800',
    color: Colors.white,
    marginTop: 4,
    marginBottom: 14,
  },
  bannerActions: {
    flexDirection: 'row',
    gap: 10,
  },
  smsBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.primaryBlue,
    height: 40,
    borderRadius: Radius.md,
  },
  smsBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  callBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.white,
    height: 40,
    borderRadius: Radius.md,
  },
  callBtnText: {
    color: Colors.textPrimary,
    fontWeight: '700',
    fontSize: 13,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  hintText: {
    fontSize: 11,
    color: Colors.textMuted,
    marginBottom: 8,
  },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 10,
  },
  timelineRail: {
    width: 16,
    alignItems: 'center',
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: Radius.full,
    marginTop: 18,
  },
  timelineLine: {
    width: 2,
    flex: 1,
    backgroundColor: Colors.borderStrong,
    marginTop: 4,
  },
  timelineCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    marginBottom: 10,
    gap: 8,
  },
  timelineLeft: {
    flex: 1,
  },
  timelineDate: {
    fontSize: 11.5,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  timelineTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 2,
  },
  timelineRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  txBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.sm,
  },
  txBadgeGreen: {
    backgroundColor: Colors.primaryGreenLight,
  },
  txBadgeRed: {
    backgroundColor: Colors.primaryRedLight,
  },
  txBadgeText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  txTextGreen: {
    color: Colors.primaryGreenDark,
  },
  txTextRed: {
    color: Colors.primaryRedDark,
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 44,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 10,
  },
  emptySub: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  bottomBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  bottomBtn: {
    flex: 1,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBtnText: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  editBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  editCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 20,
    gap: 8,
  },
  editTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  editLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  editInput: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 14.5,
    color: Colors.textPrimary,
    backgroundColor: Colors.surfaceMuted,
    marginBottom: 6,
  },
  editActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  editCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editCancelText: {
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  editSaveBtn: {
    flex: 1,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editSaveText: {
    fontWeight: '700',
    color: Colors.white,
  },
});
