declare const process: {
  env: {
    EXPO_PUBLIC_SUPABASE_URL?: string;
    EXPO_PUBLIC_SUPABASE_ANON_KEY?: string;
    EXPO_PUBLIC_EMAILJS_SERVICE_ID?: string;
    EXPO_PUBLIC_EMAILJS_TEMPLATE_ID?: string;
    EXPO_PUBLIC_EMAILJS_PUBLIC_KEY?: string;
    EXPO_PUBLIC_OTP_API_URL?: string;
    [key: string]: string | undefined;
  };
};
