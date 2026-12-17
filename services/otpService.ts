import * as Network from 'expo-network';

export type OtpProviderMode = 'supabase' | 'emailjs' | 'custom_api' | 'demo';

export interface SendOtpResult {
  success: boolean;
  provider: OtpProviderMode;
  message: string;
  /** Only populated in 'demo' mode when no external email provider env vars are configured */
  demoCode?: string;
}

export interface VerifyOtpResult {
  verified: boolean;
  message: string;
}

interface PendingOtpRecord {
  code: string;
  expiresAt: number;
  attempts: number;
}

const pendingLocalOtps = new Map<string, PendingOtpRecord>();

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

export function getConfiguredOtpProvider(): OtpProviderMode {
  if (process.env.EXPO_PUBLIC_SUPABASE_URL && process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY) {
    return 'supabase';
  }
  if (
    process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID &&
    process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID &&
    process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY
  ) {
    return 'emailjs';
  }
  if (process.env.EXPO_PUBLIC_OTP_API_URL) {
    return 'custom_api';
  }
  return 'demo';
}

export async function ensureInternetConnection(): Promise<boolean> {
  try {
    const state = await Network.getNetworkStateAsync();
    return Boolean(state.isConnected && state.isInternetReachable !== false);
  } catch {
    return false;
  }
}

function generateSixDigitOtp(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return String(num);
}

/**
 * Send a 6-digit OTP to the user's email address.
 * Requires internet connectivity during account registration/verification.
 */
export async function sendEmailOtp(email: string, recipientName: string): Promise<SendOtpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const isOnline = await ensureInternetConnection();

  if (!isOnline) {
    throw new Error(
      'ইন্টারনেট সংযোগ নেই। অ্যাকাউন্ট খোলার সময় ইমেইল OTP ভেরিফিকেশনের জন্য ইন্টারনেট চালু করুন।'
    );
  }

  const provider = getConfiguredOtpProvider();

  if (provider === 'supabase') {
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;
    const response = await fetch(`${supabaseUrl}/auth/v1/otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({
        email: normalizedEmail,
        create_user: true,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`ইমেইল OTP পাঠানো যায়নি: ${errorBody || response.statusText}`);
    }

    return {
      success: true,
      provider,
      message: `${normalizedEmail} ঠিকানায় ৬ সংখ্যার OTP পাঠানো হয়েছে।`,
    };
  }

  if (provider === 'custom_api') {
    const baseUrl = process.env.EXPO_PUBLIC_OTP_API_URL!.replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/send-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalizedEmail,
        name: recipientName.trim(),
      }),
    });

    if (!response.ok) {
      throw new Error('ইমেইল OTP সার্ভারে সংযোগ করা যায়নি। পরে আবার চেষ্টা করুন।');
    }

    return {
      success: true,
      provider,
      message: `${normalizedEmail} ঠিকানায় OTP পাঠানো হয়েছে।`,
    };
  }

  const code = generateSixDigitOtp();
  pendingLocalOtps.set(normalizedEmail, {
    code,
    expiresAt: Date.now() + OTP_EXPIRY_MS,
    attempts: 0,
  });

  if (provider === 'emailjs') {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: process.env.EXPO_PUBLIC_EMAILJS_SERVICE_ID,
        template_id: process.env.EXPO_PUBLIC_EMAILJS_TEMPLATE_ID,
        user_id: process.env.EXPO_PUBLIC_EMAILJS_PUBLIC_KEY,
        template_params: {
          to_email: normalizedEmail,
          to_name: recipientName.trim() || 'ব্যবহারকারী',
          otp_code: code,
          app_name: 'হিসাবখাতা (HisabKhata)',
        },
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`EmailJS দিয়ে OTP পাঠানো যায়নি: ${errText}`);
    }

    return {
      success: true,
      provider,
      message: `${normalizedEmail} ইমেইলে ৬ সংখ্যার OTP পাঠানো হয়েছে।`,
    };
  }

  // Built-in Demo OTP mode when external keys are not configured yet
  return {
    success: true,
    provider: 'demo',
    demoCode: code,
    message: `ডেমো OTP মোড চালু আছে (.env তে ইমেইল সার্ভিস যোগ করলে আসল ইমেইল যাবে)। কোড: ${code}`,
  };
}

/**
 * Verify the 6-digit OTP entered by the user.
 */
export async function verifyEmailOtp(email: string, code: string): Promise<VerifyOtpResult> {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanCode = code.trim();

  if (!/^\d{6}$/.test(cleanCode)) {
    return {
      verified: false,
      message: 'অনুগ্রহ করে ৬ সংখ্যার সঠিক OTP কোড লিখুন।',
    };
  }

  const isOnline = await ensureInternetConnection();
  if (!isOnline) {
    return {
      verified: false,
      message: 'ইন্টারনেট সংযোগ নেই। OTP যাচাই করতে ইন্টারনেট চালু করুন।',
    };
  }

  const provider = getConfiguredOtpProvider();

  if (provider === 'supabase') {
    const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
    const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;
    const response = await fetch(`${supabaseUrl}/auth/v1/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
      },
      body: JSON.stringify({
        email: normalizedEmail,
        token: cleanCode,
        type: 'email',
      }),
    });

    if (!response.ok) {
      return {
        verified: false,
        message: 'OTP কোডটি সঠিক নয় অথবা মেয়াদ শেষ হয়েছে।',
      };
    }

    return {
      verified: true,
      message: 'ইমেইল সফলভাবে ভেরিফাই হয়েছে!',
    };
  }

  if (provider === 'custom_api') {
    const baseUrl = process.env.EXPO_PUBLIC_OTP_API_URL!.replace(/\/$/, '');
    const response = await fetch(`${baseUrl}/verify-otp`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: normalizedEmail,
        code: cleanCode,
      }),
    });

    if (!response.ok) {
      return {
        verified: false,
        message: 'OTP কোডটি সঠিক নয় অথবা মেয়াদ শেষ হয়েছে।',
      };
    }

    return {
      verified: true,
      message: 'ইমেইল সফলভাবে ভেরিফাই হয়েছে!',
    };
  }

  const record = pendingLocalOtps.get(normalizedEmail);
  if (!record) {
    return {
      verified: false,
      message: 'কোনো OTP পাওয়া যায়নি। অনুগ্রহ করে নতুন করে OTP পাঠান।',
    };
  }

  if (Date.now() > record.expiresAt) {
    pendingLocalOtps.delete(normalizedEmail);
    return {
      verified: false,
      message: 'OTP কোডের মেয়াদ শেষ হয়ে গেছে। আবার পাঠান।',
    };
  }

  record.attempts += 1;
  if (record.attempts > MAX_OTP_ATTEMPTS) {
    pendingLocalOtps.delete(normalizedEmail);
    return {
      verified: false,
      message: 'অনেকবার ভুল চেষ্টা হয়েছে। নতুন OTP পাঠান।',
    };
  }

  if (record.code !== cleanCode) {
    return {
      verified: false,
      message: 'OTP কোডটি মিলছে না। আবার পরীক্ষা করুন।',
    };
  }

  pendingLocalOtps.delete(normalizedEmail);
  return {
    verified: true,
    message: 'ইমেইল সফলভাবে ভেরিফাই হয়েছে!',
  };
}
