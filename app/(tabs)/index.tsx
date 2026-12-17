import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddContactModal } from '@/components/AddContactModal';
import { ThemedModal } from '@/components/ThemedModal';
import { Colors, Radius, webInputStyle } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useLedger } from '@/context/LedgerContext';
import type { ContactWithBalance } from '@/types/ledger';
import {
  formatPhoneDisplay,
  formatTaka,
  getInitials,
  toBanglaDigits,
} from '@/utils/formatters';
import { type ContactFilterTab, filterContacts } from '@/utils/ledgerCalculations';

const AVATAR_PALETTES = [
  { bg: '#DBEAFE', text: '#1D4ED8' },
  { bg: '#DCFCE7', text: '#15803D' },
  { bg: '#FEF3C7', text: '#B45309' },
  { bg: '#FCE7F3', text: '#BE185D' },
  { bg: '#EDE9FE', text: '#6D28D9' },
] as const;

function getAvatarPalette(name: string) {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) {
    sum += name.charCodeAt(i);
  }
  return AVATAR_PALETTES[sum % AVATAR_PALETTES.length];
}

export default function HomeScreen() {
  const router = useRouter();
  const { user, settings } = useAuth();
  const {
    contacts,
    summary,
    isLoading,
    isSyncingContacts,
    refreshLedger,
    syncContactsNow,
  } = useLedger();

  const [activeTab, setActiveTab] = useState<ContactFilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [addModalVisible, setAddModalVisible] = useState(false);
  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string } | null>(null);

  const filteredContacts = useMemo(
    () => filterContacts(contacts, activeTab, searchQuery),
    [contacts, activeTab, searchQuery]
  );

  const handleSyncPress = async () => {
    try {
      const result = await syncContactsNow();
      setNoticeModal({ title: 'কন্টাক্ট সিঙ্ক', message: result.message });
    } catch (err) {
      setNoticeModal({
        title: 'সিঙ্ক ত্রুটি',
        message: err instanceof Error ? err.message : 'কন্টাক্ট সিঙ্ক করা যায়নি।',
      });
    }
  };

  const renderContactCard = ({ item }: { item: ContactWithBalance }) => {
    const isReceivable = item.balance > 0;
    const isPayable = item.balance < 0;
    const palette = getAvatarPalette(item.name);

    return (
      <Pressable
        style={({ pressed }) => [styles.contactCard, pressed && styles.cardPressed]}
        onPress={() => router.push(`/customer/${item.id}`)}
      >
        <View style={styles.contactTopRow}>
          <View style={[styles.avatar, { backgroundColor: palette.bg }]}>
            <Text style={[styles.avatarText, { color: palette.text }]}>
              {getInitials(item.name)}
            </Text>
          </View>
          <View style={styles.contactInfo}>
            <Text style={styles.contactName} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.contactPhone}>{formatPhoneDisplay(item.phone)}</Text>
          </View>

          <View
            style={[
              styles.balanceBadge,
              isReceivable
                ? styles.badgeGreen
                : isPayable
                  ? styles.badgeRed
                  : styles.badgeNeutral,
            ]}
          >
            <Text
              style={[
                styles.balanceBadgeText,
                isReceivable
                  ? styles.badgeTextGreen
                  : isPayable
                    ? styles.badgeTextRed
                    : styles.badgeTextNeutral,
              ]}
            >
              {isReceivable
                ? `পাবেন ${formatTaka(item.balance)}`
                : isPayable
                  ? `দিবেন ${formatTaka(item.balance)}`
                  : 'হিসাব নেই (৳০)'}
            </Text>
          </View>
        </View>

        <View style={styles.quickActionRow}>
          <Pressable
            style={({ pressed }) => [
              styles.quickBtn,
              styles.quickBtnGreen,
              pressed && styles.btnPressed,
            ]}
            onPress={() =>
              router.push({
                pathname: '/transaction/add',
                params: { contactId: item.id, type: 'RECEIVED' },
              })
            }
          >
            <Text style={styles.quickBtnText}>৳ দিবে (পেলাম)</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.quickBtn,
              styles.quickBtnRed,
              pressed && styles.btnPressed,
            ]}
            onPress={() =>
              router.push({
                pathname: '/transaction/add',
                params: { contactId: item.id, type: 'GAVE' },
              })
            }
          >
            <Text style={styles.quickBtnText}>৳ পাবে (দিলাম)</Text>
          </Pressable>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>হিসাবখাতা</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {user?.businessName || user?.name || 'অফলাইন লেজার'}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            style={styles.iconCircle}
            onPress={() => router.push('/(tabs)/reports')}
          >
            <Ionicons name="person-circle-outline" size={24} color={Colors.primaryBlueDark} />
          </Pressable>
          <Pressable
            style={styles.iconCircle}
            onPress={() =>
              setNoticeModal({
                title: 'অফলাইন মোড সক্রিয়',
                message: 'আপনার সব লেনদেন ও কন্টাক্ট তথ্য শুধুমাত্র আপনার ডিভাইসেই নিরাপদে সংরক্ষিত আছে।',
              })
            }
          >
            <Ionicons name="notifications-outline" size={21} color={Colors.textPrimary} />
          </Pressable>
        </View>
      </View>

      {/* Search & Sync Status Pill */}
      <View style={styles.searchSyncWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color={Colors.textMuted} />
          <TextInput
            style={[styles.searchInput, webInputStyle]}
            placeholder="কাস্টমার খুঁজুন বা নম্বর লিখুন..."
            placeholderTextColor={Colors.textLight}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
              <Ionicons name="close-circle" size={18} color={Colors.textLight} />
            </Pressable>
          )}
        </View>

        <Pressable style={styles.syncStatusPill} onPress={handleSyncPress}>
          {isSyncingContacts ? (
            <ActivityIndicator size="small" color={Colors.primaryGreen} />
          ) : (
            <Ionicons
              name={settings.autoContactSync ? 'checkmark-circle' : 'sync-outline'}
              size={16}
              color={Colors.primaryGreen}
            />
          )}
          <Text style={styles.syncStatusText}>
            {settings.autoContactSync ? 'অটো কন্টাক্ট সিঙ্ক সচল' : 'কন্টাক্ট সিঙ্ক করুন'} (
            {toBanglaDigits(summary.totalContacts)}টি নম্বর)
          </Text>
          <Text style={styles.syncTapHint}>রিফ্রেশ</Text>
        </Pressable>
      </View>

      {/* Summary Cards */}
      <View style={styles.summaryRow}>
        <View style={[styles.summaryCard, styles.summaryGreen]}>
          <View pointerEvents="none" style={styles.summarySheen} />
          <Text style={styles.summaryLabel}>মোট পাবেন:</Text>
          <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatTaka(summary.totalReceivable)}
          </Text>
        </View>
        <View style={[styles.summaryCard, styles.summaryRed]}>
          <View pointerEvents="none" style={styles.summarySheen} />
          <Text style={styles.summaryLabel}>মোট দিবেন:</Text>
          <Text style={styles.summaryAmount} numberOfLines={1} adjustsFontSizeToFit>
            {formatTaka(summary.totalPayable)}
          </Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabs}>
        {(
          [
            { key: 'ALL', label: 'সকল কন্টাক্ট' },
            { key: 'RECEIVABLE', label: 'পাবেন' },
            { key: 'PAYABLE', label: 'দিবেন' },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.filterTab, active && styles.filterTabActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Contact List */}
      <FlatList
        data={filteredContacts}
        keyExtractor={(item) => item.id}
        renderItem={renderContactCard}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refreshLedger}
            colors={[Colors.primaryGreen]}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="people-outline" size={44} color={Colors.textLight} />
            <Text style={styles.emptyTitle}>কোনো কাস্টমার পাওয়া যায়নি</Text>
            <Text style={styles.emptySubtitle}>
              নিচের "নতুন কাস্টমার" বাটনে চাপ দিয়ে অথবা ফোনের কন্টাক্ট সিঙ্ক করে হিসাব শুরু করুন।
            </Text>
          </View>
        }
      />

      {/* Floating Add Customer Button */}
      <Pressable
        style={({ pressed }) => [styles.fab, pressed && styles.btnPressed]}
        onPress={() => setAddModalVisible(true)}
      >
        <Ionicons name="person-add" size={18} color={Colors.white} />
        <Text style={styles.fabText}>নতুন কাস্টমার</Text>
      </Pressable>

      <AddContactModal
        visible={addModalVisible}
        onClose={() => setAddModalVisible(false)}
        onCreated={(contact) => router.push(`/customer/${contact.id}`)}
      />

      <ThemedModal
        visible={noticeModal !== null}
        title={noticeModal?.title ?? ''}
        message={noticeModal?.message}
        icon="information-circle"
        iconColor={Colors.primaryGreen}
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
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 23,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: Colors.textMuted,
    fontWeight: '600',
    marginTop: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchSyncWrap: {
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    height: 42,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  syncStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryGreenSoft,
    borderWidth: 1,
    borderColor: Colors.primaryGreenLight,
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  syncStatusText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryGreenDark,
  },
  syncTapHint: {
    fontSize: 11.5,
    fontWeight: '700',
    color: Colors.primaryBlue,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  summaryCard: {
    flex: 1,
    borderRadius: Radius.lg,
    padding: 14,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  summarySheen: {
    position: 'absolute',
    top: -26,
    right: -22,
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
  },
  summaryGreen: {
    backgroundColor: '#16A34A',
  },
  summaryRed: {
    backgroundColor: '#DC2626',
  },
  summaryLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.94)',
  },
  summaryAmount: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.white,
    marginTop: 4,
  },
  filterTabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: 8,
  },
  filterTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  filterTabActive: {
    borderBottomColor: Colors.primaryBlue,
  },
  filterTabText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  filterTabTextActive: {
    color: Colors.primaryBlue,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 90,
    gap: 10,
  },
  contactCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 13,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  cardPressed: {
    opacity: 0.94,
  },
  contactTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '800',
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontSize: 15.5,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  contactPhone: {
    fontSize: 12.5,
    color: Colors.textMuted,
    marginTop: 2,
  },
  balanceBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: Radius.sm,
  },
  badgeGreen: {
    backgroundColor: Colors.primaryGreenLight,
  },
  badgeRed: {
    backgroundColor: Colors.primaryRedLight,
  },
  badgeNeutral: {
    backgroundColor: '#F1F5F9',
  },
  balanceBadgeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  badgeTextGreen: {
    color: Colors.primaryGreenDark,
  },
  badgeTextRed: {
    color: Colors.primaryRedDark,
  },
  badgeTextNeutral: {
    color: Colors.textMuted,
  },
  quickActionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickBtn: {
    flex: 1,
    height: 36,
    borderRadius: Radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickBtnGreen: {
    backgroundColor: Colors.primaryGreen,
  },
  quickBtnRed: {
    backgroundColor: Colors.primaryRed,
  },
  btnPressed: {
    opacity: 0.85,
  },
  quickBtnText: {
    color: Colors.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryBlue,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: Radius.full,
    shadowColor: Colors.primaryBlue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  fabText: {
    color: Colors.white,
    fontWeight: '800',
    fontSize: 13.5,
  },
});
