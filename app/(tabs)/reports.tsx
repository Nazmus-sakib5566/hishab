import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInSection, haptic, PressableScale } from '@/components/motion';
import { DonutChart } from '@/components/DonutChart';
import { ThemedModal } from '@/components/ThemedModal';
import { Colors, Radius } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { useLedger } from '@/context/LedgerContext';
import {
  exportKhataPdf,
  exportLocalBackupFile,
  importLocalBackupFile,
} from '@/services/exportService';
import { toBanglaDigits } from '@/utils/formatters';

export default function ReportsScreen() {
  const { user, settings, updateSettings, logout } = useAuth();
  const { summary, isSyncingContacts, syncContactsNow, refreshLedger } = useLedger();

  const [busyAction, setBusyAction] = useState<'pdf' | 'export' | 'import' | null>(null);
  const [backupModalVisible, setBackupModalVisible] = useState(false);
  const [logoutModalVisible, setLogoutModalVisible] = useState(false);
  const [noticeModal, setNoticeModal] = useState<{ title: string; message: string } | null>(null);

  const handleToggleAutoSync = async (value: boolean) => {
    await updateSettings({ autoContactSync: value });
    if (value) {
      const res = await syncContactsNow();
      setNoticeModal({ title: 'অটো ফোন নম্বর সিঙ্ক', message: res.message });
    }
  };

  const handleSyncNow = async () => {
    const res = await syncContactsNow();
    setNoticeModal({ title: 'কন্টাক্ট সিঙ্ক', message: res.message });
  };

  const handleDownloadPdf = async () => {
    if (!user) return;
    setBusyAction('pdf');
    try {
      await exportKhataPdf({
        userId: user.id,
        businessName: user.businessName,
        ownerName: user.name,
      });
    } catch (err) {
      setNoticeModal({
        title: 'পিডিএফ ত্রুটি',
        message: err instanceof Error ? err.message : 'পিডিএফ তৈরি করা যায়নি।',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportBackup = async () => {
    if (!user) return;
    setBackupModalVisible(false);
    setBusyAction('export');
    try {
      await exportLocalBackupFile(user.id);
      setNoticeModal({ title: 'ব্যাকআপ সফল', message: 'হিসাবখাতা ডাটা ব্যাকআপ তৈরি হয়েছে।' });
    } catch (err) {
      setNoticeModal({
        title: 'ব্যাকআপ ত্রুটি',
        message: err instanceof Error ? err.message : 'ব্যাকআপ তৈরি করা যায়নি।',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleImportBackup = async () => {
    if (!user) return;
    setBackupModalVisible(false);
    setBusyAction('import');
    try {
      const result = await importLocalBackupFile(user.id);
      if (result) {
        await refreshLedger();
        setNoticeModal({
          title: 'রিস্টোর সম্পন্ন',
          message: `${toBanglaDigits(result.importedContacts)}টি কন্টাক্ট ও ${toBanglaDigits(result.importedTransactions)}টি লেনদেন রিস্টোর হয়েছে।`,
        });
      }
    } catch (err) {
      setNoticeModal({
        title: 'রিস্টোর ব্যর্থ',
        message: err instanceof Error ? err.message : 'ফাইল পড়া যায়নি।',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>রিপোর্ট ও সেটিংস</Text>
        <Text style={styles.headerSub}>
          {user?.name} • {user?.email}
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Auto Phone Sync Card */}
        <FadeInSection delay={40} style={styles.card}>
          <View style={styles.syncRow}>
            <View style={styles.syncIcon}>
              <Ionicons name="checkmark-circle" size={24} color={Colors.primaryGreen} />
            </View>
            <View style={styles.syncTextWrap}>
              <Text style={styles.syncTitle}>অটো ফোন নম্বর সিঙ্ক</Text>
              <Text style={styles.syncStatus}>
                Status: {settings.autoContactSync ? 'সচল / Active' : 'বন্ধ / Inactive'}
              </Text>
              <Text style={styles.syncDesc}>
                ফোনের সব নম্বর স্বয়ংক্রিয়ভাবে যুক্ত হয়েছে
              </Text>
            </View>
            <Switch
              value={settings.autoContactSync}
              onValueChange={handleToggleAutoSync}
              trackColor={{ false: Colors.borderStrong, true: Colors.primaryGreen }}
              thumbColor={Colors.white}
            />
          </View>

          <PressableScale
            style={styles.syncNowBtn}
            onPress={handleSyncNow}
            disabled={isSyncingContacts}
          >
            {isSyncingContacts ? (
              <ActivityIndicator size="small" color={Colors.primaryGreenDark} />
            ) : (
              <>
                <Ionicons name="sync" size={16} color={Colors.primaryGreenDark} />
                <Text style={styles.syncNowText}>এখনই কন্টাক্ট সিঙ্ক করুন</Text>
              </>
            )}
          </PressableScale>
        </FadeInSection>

        {/* Analytics Card */}
        <FadeInSection delay={100} style={styles.card}>
          <Text style={styles.sectionTitle}>Analytics</Text>
          <DonutChart
            receivable={summary.totalReceivable}
            payable={summary.totalPayable}
          />
        </FadeInSection>

        {/* 3 Stats Cards */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>মোট কন্টাক্ট</Text>
            <Text style={[styles.statNumber, { color: Colors.primaryBlueDark }]}>
              {toBanglaDigits(summary.totalContacts)}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>বকেয়া কন্টাক্ট</Text>
            <Text style={[styles.statNumber, { color: Colors.primaryRed }]}>
              {toBanglaDigits(summary.dueContactsCount)}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>পরিশোধিত</Text>
            <Text style={[styles.statNumber, { color: Colors.primaryGreen }]}>
              {toBanglaDigits(summary.settledContactsCount)}
            </Text>
          </View>
        </View>

        {/* Features List */}
        <FadeInSection delay={160} style={styles.card}>
          <Text style={styles.sectionTitle}>Features</Text>

          <View style={styles.featureRow}>
            <View style={styles.featureLeft}>
              <Ionicons name="chatbox-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.featureText}>অটো এসএমএস রিমাইন্ডার</Text>
            </View>
            <Switch
              value={settings.autoSmsReminder}
              onValueChange={(value) => updateSettings({ autoSmsReminder: value })}
              trackColor={{ false: Colors.borderStrong, true: Colors.primaryGreen }}
              thumbColor={Colors.white}
            />
          </View>

          <View style={styles.divider} />

          <PressableScale
            style={styles.featureRow}
            onPress={handleDownloadPdf}
            disabled={busyAction !== null}
          >
            <View style={styles.featureLeft}>
              <Ionicons name="download-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.featureText}>খাতার পিডিএফ ডাউনলোড</Text>
            </View>
            {busyAction === 'pdf' ? (
              <ActivityIndicator size="small" color={Colors.primaryBlue} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={Colors.textLight} />
            )}
          </PressableScale>

          <View style={styles.divider} />

          <PressableScale
            style={styles.featureRow}
            onPress={() => setBackupModalVisible(true)}
            disabled={busyAction !== null}
          >
            <View style={styles.featureLeft}>
              <Ionicons name="cloud-upload-outline" size={20} color={Colors.textSecondary} />
              <Text style={styles.featureText}>ডাটা ব্যাকআপ</Text>
            </View>
            {busyAction === 'export' || busyAction === 'import' ? (
              <ActivityIndicator size="small" color={Colors.primaryBlue} />
            ) : (
              <Ionicons name="chevron-forward" size={18} color={Colors.textLight} />
            )}
          </PressableScale>
        </FadeInSection>

        {/* Account Logout */}
        <PressableScale
          style={({ pressed }) => [styles.logoutBtn, pressed && { opacity: 0.85 }]}
          onPress={() => setLogoutModalVisible(true)}
        >
          <Ionicons name="log-out-outline" size={18} color={Colors.primaryRedDark} />
          <Text style={styles.logoutText}>অ্যাকাউন্ট থেকে লগআউট</Text>
        </PressableScale>
      </ScrollView>

      {/* Backup Action Modal */}
      <ThemedModal
        visible={backupModalVisible}
        title="ডাটা ব্যাকআপ ও রিস্টোর"
        message="সব তথ্য আপনার ডিভাইসে অফলাইন ফাইল হিসেবে সংরক্ষণ বা রিস্টোর করুন।"
        icon="cloud-upload-outline"
        iconColor={Colors.primaryBlue}
        onClose={() => setBackupModalVisible(false)}
        actions={[
          {
            label: 'ব্যাকআপ সংরক্ষণ (Export JSON)',
            variant: 'primary',
            onPress: handleExportBackup,
          },
          {
            label: 'ব্যাকআপ রিস্টোর (Import JSON)',
            variant: 'default',
            onPress: handleImportBackup,
          },
          {
            label: 'বাতিল',
            variant: 'cancel',
            onPress: () => setBackupModalVisible(false),
          },
        ]}
      />

      {/* Logout Confirm Modal */}
      <ThemedModal
        visible={logoutModalVisible}
        title="লগআউট করবেন?"
        message="আপনার সব হিসাব ও কন্টাক্ট তথ্য ফোনেই সুরক্ষিত থাকবে। পরে ইমেইল ও পাসওয়ার্ড দিয়ে অফলাইনে আবার লগইন করতে পারবেন।"
        icon="log-out-outline"
        iconColor={Colors.primaryRed}
        onClose={() => setLogoutModalVisible(false)}
        actions={[
          {
            label: 'হ্যাঁ, লগআউট করুন',
            variant: 'danger',
            onPress: () => {
              setLogoutModalVisible(false);
              logout();
            },
          },
          {
            label: 'থাক',
            variant: 'cancel',
            onPress: () => setLogoutModalVisible(false),
          },
        ]}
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
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  headerSub: {
    fontSize: 12,
    color: Colors.textMuted,
    marginTop: 2,
  },
  scrollContent: {
    padding: 16,
    paddingTop: 4,
    gap: 12,
    paddingBottom: 32,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  syncRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  syncIcon: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: Colors.primaryGreenSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  syncTextWrap: {
    flex: 1,
  },
  syncTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  syncStatus: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryGreenDark,
    marginTop: 2,
  },
  syncDesc: {
    fontSize: 11.5,
    color: Colors.textMuted,
    marginTop: 1,
  },
  syncNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    paddingVertical: 9,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryGreenSoft,
    borderWidth: 1,
    borderColor: Colors.primaryGreenLight,
  },
  syncNowText: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.primaryGreenDark,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: Colors.textPrimary,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.textMuted,
  },
  statNumber: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 4,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  featureLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  featureText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primaryRedLight,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    marginTop: 4,
  },
  logoutText: {
    fontSize: 14.5,
    fontWeight: '800',
    color: Colors.primaryRedDark,
  },
});
