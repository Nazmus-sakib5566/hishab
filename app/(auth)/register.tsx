import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FadeInSection, haptic, PressableScale } from '@/components/motion';
import { MintBackdrop } from '@/components/MintBackdrop';
import { Colors, Radius, webInputStyle } from '@/constants/theme';
import { useAuth } from '@/context/AuthContext';
import { findUserByEmail } from '@/db/authRepository';
import { sendEmailOtp, verifyEmailOtp } from '@/services/otpService';
import { toBanglaDigits } from '@/utils/formatters';

export default function RegisterScreen() {
  const router = useRouter();
  const { completeVerifiedRegistration } = useAuth();

  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | 'confirm' | null>(null);

  const [otpCode, setOtpCode] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState<string | null>(null);
  const [resendSeconds, setResendSeconds] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (errorMessage) haptic('error');
  }, [errorMessage]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const validateEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

  const handleSendOtp = async () => {
    setErrorMessage(null);

    if (!name.trim()) {
      setErrorMessage('অনুগ্রহ করে আপনার নাম লিখুন।');
      return;
    }
    if (!validateEmail(email)) {
      setErrorMessage('সঠিক ইমেইল ঠিকানা দিন।');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('পাসওয়ার্ড দুটি মিলছে না।');
      return;
    }

    setSubmitting(true);
    try {
      const existing = await findUserByEmail(email);
      if (existing && existing.isVerified) {
        setErrorMessage('এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা আছে। অনুগ্রহ করে লগইন করুন।');
        return;
      }

      const result = await sendEmailOtp(email, name);
      setDemoOtpHint(result.demoCode ?? null);
      setResendSeconds(60);
      setStep('otp');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'OTP পাঠানো যায়নি।');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyAndCreate = async () => {
    setErrorMessage(null);
    if (otpCode.trim().length !== 6) {
      setErrorMessage('৬ সংখ্যার OTP কোড লিখুন।');
      return;
    }

    setSubmitting(true);
    try {
      const verification = await verifyEmailOtp(email, otpCode);
      if (!verification.verified) {
        setErrorMessage(verification.message);
        return;
      }

      await completeVerifiedRegistration({
        name,
        email,
        password,
      });

      router.replace('/(tabs)');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'অ্যাকাউন্ট তৈরি করা যায়নি।');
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
            <FadeInSection delay={60} style={styles.card}>
              <View style={styles.cardHeader}>
                <PressableScale
                  style={styles.backButton}
                  onPress={() => {
                    if (step === 'otp') {
                      setStep('form');
                      setErrorMessage(null);
                    } else {
                      router.back();
                    }
                  }}
                >
                  <Ionicons name="arrow-back" size={18} color="#334155" />
                </PressableScale>
                <Text style={styles.cardTitle}>
                  {step === 'form' ? 'নতুন অ্যাকাউন্ট' : 'ইমেইল OTP যাচাই'}
                </Text>
              </View>

              {errorMessage && (
                <FadeInSection delay={0} style={styles.errorBox}>
                  <Ionicons name="alert-circle" size={17} color={Colors.primaryRed} />
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </FadeInSection>
              )}

              {step === 'form' ? (
                <>
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>নাম</Text>
                    <View style={[styles.inputRow, focusedField === 'name' && styles.inputRowFocused]}>
                      <Ionicons
                        name="person-outline"
                        size={18}
                        color={focusedField === 'name' ? '#16A34A' : Colors.textMuted}
                      />
                      <TextInput
                        style={[styles.input, webInputStyle]}
                        placeholder="সাকিব হাসান"
                        placeholderTextColor={Colors.textLight}
                        value={name}
                        onChangeText={setName}
                        onFocus={() => setFocusedField('name')}
                        onBlur={() => setFocusedField((prev) => (prev === 'name' ? null : prev))}
                      />
                    </View>
                  </View>

                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>ইমেইল</Text>
                    <View style={[styles.inputRow, focusedField === 'email' && styles.inputRowFocused]}>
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
                    <View style={[styles.inputRow, focusedField === 'password' && styles.inputRowFocused]}>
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

                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>পাসওয়ার্ড নিশ্চিত করুন</Text>
                    <View style={[styles.inputRow, focusedField === 'confirm' && styles.inputRowFocused]}>
                      <Ionicons
                        name="lock-closed-outline"
                        size={18}
                        color={focusedField === 'confirm' ? '#16A34A' : Colors.textMuted}
                      />
                      <TextInput
                        style={[styles.input, webInputStyle]}
                        placeholder="••••••••"
                        placeholderTextColor={Colors.textLight}
                        secureTextEntry={!showPassword}
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        onFocus={() => setFocusedField('confirm')}
                        onBlur={() => setFocusedField((prev) => (prev === 'confirm' ? null : prev))}
                        onSubmitEditing={handleSendOtp}
                        returnKeyType="done"
                      />
                    </View>
                  </View>

                  <PressableScale
                    style={[styles.primaryButton, submitting && styles.buttonDisabled]}
                    onPress={handleSendOtp}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <ActivityIndicator color={Colors.white} />
                    ) : (
                      <View style={styles.buttonInner}>
                        <View style={styles.buttonSideSpacer} />
                        <Text style={styles.primaryButtonText}>OTP পাঠান</Text>
                        <View style={styles.buttonArrowWrap}>
                          <Ionicons name="arrow-forward" size={18} color={Colors.white} />
                        </View>
                      </View>
                    )}
                  </PressableScale>
                </>
              ) : (
                <>
                  <Text style={styles.otpHeading}>৬ সংখ্যার OTP কোড দিন</Text>
                  <Text style={styles.otpSubtext}>
                    আমরা <Text style={styles.boldEmail}>{email.trim().toLowerCase()}</Text> ঠিকানায় একটি ভেরিফিকেশন কোড পাঠিয়েছি।
                  </Text>

                  {demoOtpHint && (
                    <View style={styles.demoBox}>
                      <View style={styles.demoTextWrap}>
                        <Text style={styles.demoTitle}>ডেমো/টেস্ট OTP মোড</Text>
                        <Text style={styles.demoBody}>
                          আপনার কোড: <Text style={styles.demoCode}>{demoOtpHint}</Text>
                        </Text>
                      </View>
                      <PressableScale
                        style={styles.fillDemoBtn}
                        onPress={() => setOtpCode(demoOtpHint)}
                      >
                        <Text style={styles.fillDemoBtnText}>কোড বসান</Text>
                      </PressableScale>
                    </View>
                  )}

                  <TextInput
                    style={styles.otpInput}
                    placeholder="• • • • • •"
                    placeholderTextColor={Colors.textLight}
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otpCode}
                    onChangeText={(text) => setOtpCode(text.replace(/\D/g, ''))}
                  />

                  <PressableScale
                    style={[styles.primaryButton, submitting && styles.buttonDisabled]}
                    onPress={handleVerifyAndCreate}
                    disabled={submitting}
                  >
                    {submitting ? (
                      <ActivityIndicator color={Colors.white} />
                    ) : (
                      <View style={styles.buttonInner}>
                        <View style={styles.buttonSideSpacer} />
                        <Text style={styles.primaryButtonText}>ভেরিফাই ও অ্যাকাউন্ট খুলুন</Text>
                        <View style={styles.buttonArrowWrap}>
                          <Ionicons name="arrow-forward" size={18} color={Colors.white} />
                        </View>
                      </View>
                    )}
                  </PressableScale>

                  <View style={styles.resendRow}>
                    {resendSeconds > 0 ? (
                      <Text style={styles.resendWaitText}>
                        পুনরায় কোড পাঠানো যাবে {toBanglaDigits(resendSeconds)} সেকেন্ড পর
                      </Text>
                    ) : (
                      <PressableScale onPress={handleSendOtp} disabled={submitting}>
                        <Text style={styles.resendLink}>আবার OTP পাঠান</Text>
                      </PressableScale>
                    )}
                  </View>
                </>
              )}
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
  card: {
    width: '100%',
    maxWidth: 420,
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
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 20,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: Radius.full,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: '#1E293B',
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
    marginBottom: 14,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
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
    marginTop: 8,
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
  otpHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
  otpSubtext: {
    fontSize: 13.5,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    marginBottom: 16,
    lineHeight: 20,
  },
  boldEmail: {
    fontWeight: '700',
    color: Colors.textPrimary,
  },
  demoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.primaryGreenSoft,
    borderWidth: 1,
    borderColor: Colors.primaryGreenLight,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 16,
  },
  demoTextWrap: {
    flex: 1,
  },
  demoTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: Colors.primaryGreenDark,
  },
  demoBody: {
    fontSize: 13,
    color: Colors.textPrimary,
    marginTop: 2,
  },
  demoCode: {
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 2,
  },
  fillDemoBtn: {
    backgroundColor: '#16A34A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: Radius.sm,
  },
  fillDemoBtnText: {
    color: Colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  otpInput: {
    backgroundColor: Colors.surfaceMuted,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    borderRadius: Radius.md,
    height: 54,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 10,
    textAlign: 'center',
    color: Colors.textPrimary,
    marginBottom: 16,
  },
  resendRow: {
    alignItems: 'center',
    marginTop: 16,
  },
  resendWaitText: {
    fontSize: 13,
    color: Colors.textMuted,
  },
  resendLink: {
    fontSize: 14,
    fontWeight: '700',
    color: '#16A34A',
  },
});
