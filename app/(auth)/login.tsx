import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInSection, haptic, PressableScale } from '@/components/motion';
import { MintBackdrop } from '@/components/MintBackdrop';
import { Colors, webInputStyle } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';

export default function LoginScreen() {
  const router = useRouter();
  const { loginOffline } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (errorMessage) haptic('error');
  }, [errorMessage]);

  const handleLogin = async () => {
    setErrorMessage(null);
    if (!email.trim() || !password) {
      setErrorMessage('অনুগ্রহ করে ইমেইল ও পাসওয়ার্ড দিন।');
      return;
    }

    setSubmitting(true);
    try {
      await loginOffline(email, password);
      router.replace('/(tabs)');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'লগইন করা যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MintBackdrop>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <FadeInSection delay={0} style={styles.brandHeader}>
              <View style={styles.logoBadge}>
                <Ionicons name="book" size={28} color={Colors.white} />
              </View>
              <Text style={styles.appName}>হিসাবখাতা</Text>
            </FadeInSection>

            <FadeInSection delay={90} style={styles.card}>
              <Text style={styles.cardTitle}>লগইন</Text>

              {errorMessage && (
                <FadeInSection delay={0} style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={17} color={Colors.primaryRed} />
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </FadeInSection>
              )}

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>ইমেইল</Text>
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'email' && styles.inputRowFocused,
                  ]}
                >
                  <Ionicons
                    name="mail-outline"
                    size={18}
                    color={focusedField === 'email' ? '#16A34A' : Colors.textMuted}
                  />
                  <TextInput
                    style={[styles.input, webInputStyle]}
                    placeholder="example@email.com"
                    placeholderTextColor={Colors.textLight}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField((prev) => (prev === 'email' ? null : prev))}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>পাসওয়ার্ড</Text>
                <View
                  style={[
                    styles.inputRow,
                    focusedField === 'password' && styles.inputRowFocused,
                  ]}
                >
                  <Ionicons
                    name="lock-closed-outline"
                    size={18}
                    color={focusedField === 'password' ? '#16A34A' : Colors.textMuted}
                  />
                  <TextInput
                    style={[styles.input, webInputStyle]}
                    placeholder="••••••••"
                    placeholderTextColor={Colors.textLight}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField((prev) => (prev === 'password' ? null : prev))}
                    onSubmitEditing={handleLogin}
                    returnKeyType="done"
                  />
                  <PressableScale onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
                    <Ionicons
                      name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                      size={19}
                      color={Colors.textMuted}
                    />
                  </PressableScale>
                </View>
              </View>

              <PressableScale
                style={[styles.primaryButton, submitting && styles.buttonDisabled]}
                onPress={handleLogin}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  <View style={styles.buttonInner}>
                    <View style={styles.buttonSideSpacer} />
                    <Text style={styles.primaryButtonText}>লগইন করুন</Text>
                    <View style={styles.buttonArrowWrap}>
                      <Ionicons name="arrow-forward" size={18} color={Colors.white} />
                    </View>
                  </View>
                )}
              </PressableScale>

              <View style={styles.footerRow}>
                <Link href="/(auth)/register" asChild>
                  <Pressable hitSlop={6}>
                    <Text style={styles.footerLink}>নতুন অ্যাকাউন্ট খুলুন</Text>
                  </Pressable>
                </Link>
              </View>
            </FadeInSection>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </MintBackdrop>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  brandHeader: {
    alignItems: 'center',
    marginBottom: 22,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 16,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  appName: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1E293B',
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: Colors.surface,
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.primaryRedLight,
    padding: 11,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: Colors.primaryRedDark,
    fontWeight: '600',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 7,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 13,
    height: 46,
  },
  inputRowFocused: {
    borderColor: '#16A34A',
    borderWidth: 1.5,
  },
  input: {
    flex: 1,
    fontSize: 14.5,
    color: Colors.textPrimary,
  },
  primaryButton: {
    backgroundColor: '#16A34A',
    height: 48,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
    paddingHorizontal: 16,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonInner: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  buttonSideSpacer: {
    width: 20,
  },
  buttonArrowWrap: {
    width: 20,
    alignItems: 'flex-end',
  },
  primaryButtonText: {
    color: Colors.white,
    fontSize: 15.5,
    fontWeight: '700',
  },
  footerRow: {
    alignItems: 'center',
    marginTop: 18,
  },
  footerLink: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16A34A',
  },
});
