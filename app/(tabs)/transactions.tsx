import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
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
import { Colors, Radius, webInputStyle } from '@/constants/theme';
import { useLedger } from '@/context/LedgerContext';
import type { TransactionWithContact } from '@/types/ledger';
import { formatBanglaDate, formatTaka } from '@/utils/formatters';

type TxFilter = 'ALL' | 'RECEIVED' | 'GAVE';

export default function TransactionsScreen() {
  const router = useRouter();
  const { recentTransactions, isLoading, refreshLedger } = useLedger();

  const [filter, setFilter] = useState<TxFilter>('ALL');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recentTransactions.filter((tx) => {
      if (filter !== 'ALL' && tx.type !== filter) return false;
      if (!q) return true;
      return (
        tx.contactName.toLowerCase().includes(q) ||
        tx.note.toLowerCase().includes(q) ||
        tx.contactPhone.toLowerCase().includes(q)
      );
    });
  }, [recentTransactions, filter, query]);

  const renderItem = ({ item }: { item: TransactionWithContact }) => {
    const isReceived = item.type === 'RECEIVED';
    return (
      <Pressable
        style={styles.txCard}
        onPress={() => router.push(`/customer/${item.contactId}`)}
      >
        <View
          style={[
            styles.dot,
            { backgroundColor: isReceived ? Colors.primaryGreen : Colors.primaryRed },
          ]}
        />
        <View style={styles.txBody}>
          <Text style={styles.txName} numberOfLines={1}>
            {item.contactName}
          </Text>
          <Text style={styles.txNote} numberOfLines={1}>
            {item.note || (isReceived ? 'টাকা জমা দিল (দিবে)' : 'মালামাল/টাকা নিল (পাবে)')}
          </Text>
          <Text style={styles.txDate}>{formatBanglaDate(item.transactionDate)}</Text>
        </View>
        <View style={styles.txRight}>
          <View
            style={[
              styles.amountPill,
              isReceived ? styles.pillGreen : styles.pillRed,
            ]}
          >
            <Text
              style={[
                styles.amountText,
                isReceived ? styles.textGreen : styles.textRed,
              ]}
            >
              {isReceived ? '+' : '-'}
              {formatTaka(item.amount)}
            </Text>
          </View>
          <Text style={styles.txTypeHint}>{isReceived ? 'পেলাম' : 'দিলাম'}</Text>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>সকল লেনদেন</Text>
        <Text style={styles.subtitle}>সাম্প্রতিক জমা ও খরচের হিসাব</Text>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={Colors.textMuted} />
        <TextInput
          style={[styles.searchInput, webInputStyle]}
          placeholder="কাস্টমার বা বিবরণ খুঁজুন..."
          placeholderTextColor={Colors.textLight}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <View style={styles.filterRow}>
        {(
          [
            { key: 'ALL', label: 'সব লেনদেন' },
            { key: 'RECEIVED', label: 'দিবে / পেলাম (+)' },
            { key: 'GAVE', label: 'পাবে / দিলাম (-)' },
          ] as const
        ).map((tab) => {
          const active = filter === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.chip, active && styles.chipActive]}
              onPress={() => setFilter(tab.key)}
            >
              <Text style={[styles.chipText, active && styles.chipTextActive]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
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
            <Ionicons name="receipt-outline" size={44} color={Colors.textLight} />
            <Text style={styles.emptyTitle}>এখনো কোনো লেনদেন নেই</Text>
            <Text style={styles.emptySub}>
              হোম স্ক্রিন থেকে যেকোনো কাস্টমারের "৳ দিবে" বা "৳ পাবে" বাটনে চাপ দিয়ে লেনদেন যোগ করুন।
            </Text>
          </View>
        }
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
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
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
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.surface,
    marginHorizontal: 16,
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
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginVertical: 12,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: Radius.full,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: {
    backgroundColor: Colors.primaryBlue,
    borderColor: Colors.primaryBlue,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  chipTextActive: {
    color: Colors.white,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.full,
  },
  txBody: {
    flex: 1,
  },
  txName: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  txNote: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  txDate: {
    fontSize: 11.5,
    color: Colors.textMuted,
    marginTop: 3,
  },
  txRight: {
    alignItems: 'flex-end',
  },
  amountPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: Radius.sm,
  },
  pillGreen: {
    backgroundColor: Colors.primaryGreenLight,
  },
  pillRed: {
    backgroundColor: Colors.primaryRedLight,
  },
  amountText: {
    fontSize: 14,
    fontWeight: '800',
  },
  textGreen: {
    color: Colors.primaryGreenDark,
  },
  textRed: {
    color: Colors.primaryRedDark,
  },
  txTypeHint: {
    fontSize: 11,
    color: Colors.textMuted,
    marginTop: 4,
    fontWeight: '600',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 56,
    paddingHorizontal: 28,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginTop: 12,
  },
  emptySub: {
    fontSize: 13,
    color: Colors.textMuted,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
});
