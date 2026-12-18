import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AddContactModal } from '@/components/AddContactModal';
import { FadeInSection, listItemEntering, PressableScale } from '@/components/motion';
import { ThemedModal } from '@/components/ThemedModal';
import { Colors, Radius, webInputStyle } from '@/constants/theme';
import { useLedger } from '@/context/LedgerContext';
import type { ContactWithBalance } from '@/types/ledger';
import { formatPhoneDisplay, formatTaka, getInitials, toBanglaDigits } from '@/utils/formatters';

export default function ContactsScreen() {
  const router = useRouter();
  const { contacts, isSyncingContacts, syncContactsNow } = useLedger();

  const [query, setQuery] = useState('');
  const [modalVisible, setModalVisible] = useState(false);
  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return contacts;
    return contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.normalizedPhone.includes(q)
    );
  }, [contacts, query]);

  const handleSync = async () => {
    try {
      const result = await syncContactsNow();
      setNoticeModal({ title: 'কন্টাক্ট সিঙ্ক', message: result.message });
    } catch (err) {
      setNoticeModal({
        title: 'ত্রুটি',
        message: err instanceof Error ? err.message : 'সিঙ্ক করা যায়নি।',
      });
    }
  };

  const renderContact = ({ item, index }: { item: ContactWithBalance; index: number }) => (
    <Animated.View entering={listItemEntering(index)}>
    <PressableScale
      scaleTo={0.98}
      style={styles.row}
      onPress={() => router.push(`/customer/${item.id}`)}
    >
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(item.name)}</Text>
      </View>
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={1}>
          {item.name}
        </Text>
        <Text style={styles.phone}>
          {formatPhoneDisplay(item.phone)} •{' '}
          {item.isSyncedFromDevice ? 'ফোনবুক' : 'ম্যানুয়াল'}
        </Text>
      </View>
      <View style={styles.rightCol}>
        <Text
          style={[
            styles.balance,
            item.balance > 0
              ? { color: Colors.primaryGreenDark }
              : item.balance < 0
                ? { color: Colors.primaryRedDark }
                : { color: Colors.textMuted },
          ]}
        >
          {item.balance > 0
            ? `পাবেন ${formatTaka(item.balance)}`
            : item.balance < 0
              ? `দিবেন ${formatTaka(item.balance)}`
              : '৳০'}
        </Text>
        <Ionicons name="chevron-forward" size={16} color={Colors.textLight} />
      </View>
    </PressableScale>
    </Animated.View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <FadeInSection style={styles.header}>
        <View>
          <Text style={styles.title}>কন্টাক্ট তালিকা</Text>
          <Text style={styles.subtitle}>
            মোট {toBanglaDigits(contacts.length)} জন কাস্টমার সংরক্ষিত
          </Text>
        </View>
        <PressableScale scaleTo={0.94} style={styles.addBtn} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={18} color={Colors.white} />
          <Text style={styles.addBtnText}>যোগ করুন</Text>
        </PressableScale>
      </FadeInSection>

      <FadeInSection delay={60} style={styles.syncCard}>
        <View style={styles.syncLeft}>
          <Ionicons name="phone-portrait-outline" size={22} color={Colors.primaryGreenDark} />
          <View style={styles.syncTextWrap}>
            <Text style={styles.syncTitle}>ফোনবুক অটো সিঙ্ক</Text>
            <Text style={styles.syncDesc}>ফোনের কন্টাক্ট নম্বরগুলো অফলাইনে যুক্ত করুন</Text>
          </View>
        </View>
        <PressableScale
          scaleTo={0.94}
          style={styles.syncBtn}
          onPress={handleSync}
          disabled={isSyncingContacts}
        >
          {isSyncingContacts ? (
            <ActivityIndicator size="small" color={Colors.white} />
          ) : (
            <Text style={styles.syncBtnText}>সিঙ্ক করুন</Text>
          )}
        </PressableScale>
      </FadeInSection>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          style={[styles.searchInput, webInputStyle]}
          placeholder="নাম বা মোবাইল নম্বর দিয়ে খুঁজুন..."
          placeholderTextColor={Colors.textLight}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <Animated.FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderContact}
        itemLayoutAnimation={LinearTransition.duration(220)}
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>কোনো কন্টাক্ট পাওয়া যায়নি</Text>
          </View>
        }
      />

      <AddContactModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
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
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  subtitle: {
    fontSize: 12.5,
    color: Colors.textMuted,
    marginTop: 2,
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: Radius.full,
  },
  addBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  syncCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primaryGreenSoft,
    borderWidth: 1,
    borderColor: Colors.primaryGreenLight,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: Radius.lg,
    gap: 10,
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  syncTextWrap: {
    flex: 1,
  },
  syncTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: Colors.primaryGreenDark,
  },
  syncDesc: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 1,
  },
  syncBtn: {
    backgroundColor: Colors.primaryGreen,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  syncBtnText: {
    color: Colors.white,
    fontSize: 12.5,
    fontWeight: '700',
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: Colors.textPrimary,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.full,
    backgroundColor: Colors.primaryBlueLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: Colors.primaryBlueDark,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  phone: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  rightCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  balance: {
    fontSize: 13,
    fontWeight: '800',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyText: {
    fontSize: 14,
    color: Colors.textMuted,
  },
});
