import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { LinearTransition, ZoomIn } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddContactModal } from '@/components/AddContactModal';
import {
  AnimatedNumber,
  FadeInSection,
  listItemEntering,
  PressableScale,
  SegmentedTabs,
} from '@/components/motion';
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

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return 'শুভ রাত্রি';
  if (hour < 12) return 'শুভ সকাল';
  if (hour < 16) return 'শুভ দুপুর';
  if (hour < 19) return 'শুভ বিকাল';
  return 'শুভ সন্ধ্যা';
}

const FILTER_OPTIONS = [
  { key: 'ALL', label: 'সকল কন্টাক্ট' },
  { key: 'RECEIVABLE', label: 'পাবেন' },
  { key: 'PAYABLE', label: 'দিবেন' },
] as const;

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

  const renderContactCard = ({ item, index }: { item: ContactWithBalance; index: number }) => {
    const isReceivable = item.balance > 0;
    const isPayable = item.balance < 0;
    const palette = getAvatarPalette(item.name);

    return (
      <Animated.View entering={listItemEntering(index)}>
      <PressableScale
        scaleTo={0.98}
        style={styles.contactCard}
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
          <PressableScale
            scaleTo={0.95}
            style={[styles.quickBtn, styles.quickBtnGreen]}
            onPress={() =>
              router.push({
                pathname: '/transaction/add',
                params: { contactId: item.id, type: 'RECEIVED' },
              })
            }
          >
            <Ionicons name="arrow-down" size={14} color={Colors.white} />
            <Text style={styles.quickBtnText}>দিবে (পেলাম)</Text>
          </PressableScale>
          <PressableScale
            scaleTo={0.95}
            style={[styles.quickBtn, styles.quickBtnRed]}
            onPress={() =>
              router.push({
                pathname: '/transaction/add',
                params: { contactId: item.id, type: 'GAVE' },
              })
            }
          >
            <Ionicons name="arrow-up" size={14} color={Colors.white} />
            <Text style={styles.quickBtnText}>পাবে (দিলাম)</Text>
          </PressableScale>
        </View>
      </PressableScale>
      </Animated.View>
    );
  };

  const netBalance = summary.totalReceivable - summary.totalPayable;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      {/* Header */}
      <FadeInSection style={styles.header}>
        <View style={styles.headerLeft}>
          <Text style={styles.headerGreeting}>{getGreeting()} 👋</Text>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {user?.businessName || user?.name || 'হিসাবখাতা'}
          </Text>
        </View>

        <View style={styles.headerRight}>
          <PressableScale
            scaleTo={0.9}
            style={styles.iconCircle}
            onPress={() =>
              setNoticeModal({
                title: 'অফলাইন মোড সক্রিয়',
                message: 'আপনার সব লেনদেন ও কন্টাক্ট তথ্য শুধুমাত্র আপনার ডিভাইসেই নিরাপদে সংরক্ষিত আছে।',
              })
            }
          >
            <Ionicons name="shield-checkmark-outline" size={19} color={Colors.primaryGreenDark} />
          </PressableScale>
          <PressableScale
            scaleTo={0.9}
            style={styles.iconCircle}
            onPress={() => router.push('/(tabs)/reports')}
          >
            <Ionicons name="person-circle-outline" size={24} color={Colors.primaryBlueDark} />
          </PressableScale>
        </View>
      </FadeInSection>

      {/* Balance Hero */}
      <FadeInSection delay={60} style={styles.heroWrap}>
        <View style={styles.heroCard}>
          <View pointerEvents="none" style={styles.heroSheenA} />
          <View pointerEvents="none" style={styles.heroSheenB} />
          <Text style={styles.heroLabel}>
            {netBalance >= 0 ? 'নিট পাওনা' : 'নিট দেনা'}
          </Text>
          <AnimatedNumber
            value={Math.abs(netBalance)}
            format={formatTaka}
            style={styles.heroAmount}
            numberOfLines={1}
            adjustsFontSizeToFit
          />
          <View style={styles.heroSplit}>
            <View style={styles.heroStat}>
              <View style={[styles.heroDot, { backgroundColor: '#4ADE80' }]}>
                <Ionicons name="arrow-down" size={12} color="#052E16" />
              </View>
              <View style={styles.heroStatBody}>
                <Text style={styles.heroStatLabel}>মোট পাবেন</Text>
                <AnimatedNumber
                  value={summary.totalReceivable}
                  format={formatTaka}
                  style={styles.heroStatValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                />
              </View>
            </View>
            <View style={styles.heroDivider} />
            <View style={styles.heroStat}>
              <View style={[styles.heroDot, { backgroundColor: '#FCA5A5' }]}>
                <Ionicons name="arrow-up" size={12} color="#450A0A" />
              </View>
              <View style={styles.heroStatBody}>
                <Text style={styles.heroStatLabel}>মোট দিবেন</Text>
                <AnimatedNumber
                  value={summary.totalPayable}
                  format={formatTaka}
                  style={styles.heroStatValue}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                />
              </View>
            </View>
          </View>
        </View>
      </FadeInSection>

      {/* Search & Sync Status */}
      <FadeInSection delay={120} style={styles.searchSyncWrap}>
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

        <PressableScale scaleTo={0.98} style={styles.syncStatusPill} onPress={handleSyncPress}>
          {isSyncingContacts ? (
            <ActivityIndicator size="small" color={Colors.primaryGreen} />
          ) : (
            <Ionicons
              name={settings.autoContactSync ? 'checkmark-circle' : 'sync-outline'}
              size={16}
              color={Colors.primaryGreen}
            />
          )}
          <Text style={styles.syncStatusText} numberOfLines={1}>
            {settings.autoContactSync ? 'অটো কন্টাক্ট সিঙ্ক সচল' : 'কন্টাক্ট সিঙ্ক করুন'} (
            {toBanglaDigits(summary.totalContacts)}টি নম্বর)
          </Text>
          <Text style={styles.syncTapHint}>রিফ্রেশ</Text>
        </PressableScale>
      </FadeInSection>

      {/* Filter Tabs */}
      <SegmentedTabs
        options={FILTER_OPTIONS}
        value={activeTab}
        onChange={setActiveTab}
        activeColor={Colors.primaryBlue}
        inactiveColor={Colors.textMuted}
        style={styles.filterTabs}
      />

      {/* Contact List */}
      <Animated.FlatList
        data={filteredContacts}
        keyExtractor={(item) => item.id}
        renderItem={renderContactCard}
        itemLayoutAnimation={LinearTransition.duration(220)}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={
          <RefreshControl
            refreshing={isLoading}
            onRefresh={refreshLedger}
            colors={[Colors.primaryGreen]}
          />
        }
        ListEmptyComponent={
          <FadeInSection style={styles.emptyBox}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="people-outline" size={34} color={Colors.primaryBlue} />
            </View>
            <Text style={styles.emptyTitle}>কোনো কাস্টমার পাওয়া যায়নি</Text>
            <Text style={styles.emptySubtitle}>
              নিচের "নতুন কাস্টমার" বাটনে চাপ দিয়ে অথবা ফোনের কন্টাক্ট সিঙ্ক করে হিসাব শুরু করুন।
            </Text>
          </FadeInSection>
        }
      />

      {/* Floating Add Customer Button */}
      <Animated.View entering={ZoomIn.delay(250).springify().damping(14)} style={styles.fabWrap}>
        <PressableScale
          scaleTo={0.93}
          hapticKind="medium"
          style={styles.fab}
          onPress={() => setAddModalVisible(true)}
        >
          <Ionicons name="person-add" size={18} color={Colors.white} />
          <Text style={styles.fabText}>নতুন কাস্টমার</Text>
        </PressableScale>
      </Animated.View>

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
  headerLeft: {
    flex: 1,
    marginRight: 12,
  },
  headerGreeting: {
    fontSize: 12.5,
    color: Colors.textMuted,
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 1,
    letterSpacing: -0.2,
  },
  heroWrap: {
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  heroCard: {
    backgroundColor: '#0F3D2E',
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    shadowColor: '#0F3D2E',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 6,
  },
  heroSheenA: {
    position: 'absolute',
    top: -60,
    right: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: 'rgba(74, 222, 128, 0.16)',
  },
  heroSheenB: {
    position: 'absolute',
    bottom: -70,
    left: -30,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
  },
  heroLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: 'rgba(255,255,255,0.72)',
    letterSpacing: 0.3,
  },
  heroAmount: {
    fontSize: 32,
    fontWeight: '800',
    color: Colors.white,
    marginTop: 2,
    letterSpacing: -0.5,
  },
  heroSplit: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  heroStat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroStatBody: {
    flex: 1,
  },
  heroDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginHorizontal: 10,
  },
  heroStatLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
  },
  heroStatValue: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.white,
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
  filterTabs: {
    marginHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    marginBottom: 8,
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
    flexDirection: 'row',
    gap: 5,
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
  emptyIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: Colors.primaryBlueLight,
    alignItems: 'center',
    justifyContent: 'center',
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
  fabWrap: {
    position: 'absolute',
    right: 16,
    bottom: 16,
  },
  fab: {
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
