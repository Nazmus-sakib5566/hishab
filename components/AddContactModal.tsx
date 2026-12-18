import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { haptic, modalCardEntering, PressableScale } from '@/components/motion';
import { Colors, Radius, webInputStyle } from '@/constants/theme';
import { useLedger } from '@/context/LedgerContext';
import type { ContactWithBalance } from '@/types/ledger';

interface AddContactModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated?: (contact: ContactWithBalance) => void;
}

export function AddContactModal({ visible, onClose, onCreated }: AddContactModalProps) {
  const { createManualContact } = useLedger();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setError(null);
    if (!name.trim()) {
      haptic('error');
      setError('কাস্টমারের নাম লিখুন।');
      return;
    }
    if (!phone.trim() || phone.replace(/\D/g, '').length < 6) {
      haptic('error');
      setError('সঠিক মোবাইল নম্বর লিখুন।');
      return;
    }

    setSaving(true);
    try {
      const contact = await createManualContact(name, phone);
      setName('');
      setPhone('');
      haptic('success');
      onClose();
      onCreated?.(contact);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'কন্টাক্ট সংরক্ষণ করা যায়নি।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Animated.View entering={modalCardEntering} style={styles.modalCard}>
          <View style={styles.header}>
            <Text style={styles.title}>নতুন কাস্টমার যোগ করুন</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={22} color={Colors.textMuted} />
            </Pressable>
          </View>

          {error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <Text style={styles.label}>নাম *</Text>
          <TextInput
            style={[styles.input, webInputStyle]}
            placeholder="যেমন: হাসান আলী"
            placeholderTextColor={Colors.textLight}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>মোবাইল নম্বর *</Text>
          <TextInput
            style={[styles.input, webInputStyle]}
            placeholder="যেমন: 01712345678"
            placeholderTextColor={Colors.textLight}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <View style={styles.actions}>
            <PressableScale style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>বাতিল</Text>
            </PressableScale>
            <PressableScale
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={Colors.white} size="small" />
              ) : (
                <Text style={styles.saveBtnText}>সংরক্ষণ করুন</Text>
              )}
            </PressableScale>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  errorBox: {
    backgroundColor: Colors.primaryRedLight,
    padding: 10,
    borderRadius: Radius.sm,
    marginBottom: 12,
  },
  errorText: {
    color: Colors.primaryRedDark,
    fontSize: 13,
    fontWeight: '600',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.textPrimary,
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceMuted,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 15,
    color: Colors.textPrimary,
    marginBottom: 14,
  },
  actions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    color: Colors.textSecondary,
    fontWeight: '700',
    fontSize: 14,
  },
  saveBtn: {
    flex: 1.4,
    height: 46,
    borderRadius: Radius.md,
    backgroundColor: Colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: {
    opacity: 0.7,
  },
  saveBtnText: {
    color: Colors.white,
    fontWeight: '700',
    fontSize: 14,
  },
});
