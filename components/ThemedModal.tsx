import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { modalCardEntering, PressableScale } from '@/components/motion';
import { Colors, Radius } from '@/constants/theme';

export interface ModalAction {
  label: string;
  variant?: 'default' | 'primary' | 'danger' | 'cancel';
  onPress: () => void;
}

interface ThemedModalProps {
  visible: boolean;
  title: string;
  message?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  iconColor?: string;
  onClose: () => void;
  actions: ModalAction[];
  children?: React.ReactNode;
}

/**
 * Cross-platform modal dialog (works reliably on Android, iOS, and Web unlike multi-button Alert.alert).
 */
export function ThemedModal({
  visible,
  title,
  message,
  icon,
  iconColor = Colors.primaryGreen,
  onClose,
  actions,
  children,
}: ThemedModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Animated.View entering={modalCardEntering} style={styles.cardWrap}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <View style={styles.headerRow}>
            {icon && (
              <View style={[styles.iconCircle, { backgroundColor: `${iconColor}18` }]}>
                <Ionicons name={icon} size={22} color={iconColor} />
              </View>
            )}
            <Text style={styles.title}>{title}</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Ionicons name="close" size={20} color={Colors.textMuted} />
            </Pressable>
          </View>

          {message ? <Text style={styles.message}>{message}</Text> : null}
          {children}

          <View style={styles.actionsCol}>
            {actions.map((action, idx) => {
              const isPrimary = action.variant === 'primary';
              const isDanger = action.variant === 'danger';
              const isCancel = action.variant === 'cancel';
              return (
                <PressableScale
                  scaleTo={0.97}
                  hapticKind={isDanger ? 'warning' : 'light'}
                  key={idx}
                  style={[
                    styles.actionBtn,
                    isPrimary && styles.btnPrimary,
                    isDanger && styles.btnDanger,
                    isCancel && styles.btnCancel,
                  ]}
                  onPress={action.onPress}
                >
                  <Text
                    style={[
                      styles.actionText,
                      (isPrimary || isDanger) && styles.actionTextLight,
                      isCancel && styles.actionTextCancel,
                    ]}
                  >
                    {action.label}
                  </Text>
                </PressableScale>
              );
            })}
          </View>
        </Pressable>
        </Animated.View>
      </Pressable>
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
  cardWrap: {
    width: '100%',
    maxWidth: 380,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 24,
    elevation: 8,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    flex: 1,
    fontSize: 17.5,
    fontWeight: '800',
    color: Colors.textPrimary,
  },
  message: {
    fontSize: 13.5,
    color: Colors.textSecondary,
    lineHeight: 20,
    marginBottom: 16,
  },
  actionsCol: {
    gap: 8,
    marginTop: 4,
  },
  actionBtn: {
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  btnPrimary: {
    backgroundColor: Colors.primaryGreen,
    borderColor: Colors.primaryGreen,
  },
  btnDanger: {
    backgroundColor: Colors.primaryRed,
    borderColor: Colors.primaryRed,
  },
  btnCancel: {
    backgroundColor: Colors.surface,
    borderColor: Colors.border,
  },
  btnPressed: {
    opacity: 0.86,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  actionTextLight: {
    color: Colors.white,
  },
  actionTextCancel: {
    color: Colors.textSecondary,
  },
});
