const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'] as const;

const BANGLA_MONTHS_SHORT = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
] as const;

/**
 * Convert ASCII digits (0-9) in a string or number to Bangla numerals (০-৯).
 */
export function toBanglaDigits(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => BANGLA_DIGITS[Number(digit)]);
}

/**
 * Format a numeric amount using South Asian comma grouping (e.g., 1,25,400)
 * and convert to Bangla numerals with optional Taka symbol.
 */
export function formatTaka(
  amount: number,
  options: { withSymbol?: boolean; useBanglaDigits?: boolean; absolute?: boolean } = {}
): string {
  const { withSymbol = true, useBanglaDigits = true, absolute = true } = options;
  const numericValue = absolute ? Math.abs(amount) : amount;
  const rounded = Math.round(numericValue * 100) / 100;

  const [integerPart, decimalPart] = rounded.toString().split('.');
  const formattedInt = formatIndianGrouping(integerPart);
  const combined = decimalPart ? `${formattedInt}.${decimalPart}` : formattedInt;
  const localized = useBanglaDigits ? toBanglaDigits(combined) : combined;

  if (!withSymbol) return localized;
  return `৳${localized}`;
}

function formatIndianGrouping(intStr: string): string {
  const isNeg = intStr.startsWith('-');
  const digits = isNeg ? intStr.slice(1) : intStr;
  if (digits.length <= 3) return intStr;

  const lastThree = digits.slice(-3);
  const rest = digits.slice(0, -3);
  const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${isNeg ? '-' : ''}${groupedRest},${lastThree}`;
}

/**
 * Format an ISO date string (YYYY-MM-DD or full ISO) to Bangla date: e.g. "১৭ ডিসে, ২০২৬".
 */
export function formatBanglaDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return toBanglaDigits(isoDate);
  }
  const day = toBanglaDigits(String(parsed.getDate()).padStart(2, '0'));
  const month = BANGLA_MONTHS_SHORT[parsed.getMonth()];
  const year = toBanglaDigits(parsed.getFullYear());
  return `${day} ${month}, ${year}`;
}

/**
 * Normalize phone numbers so contacts from device and manual entry match cleanly.
 * Strips spaces, dashes, parentheses, and leading +88 / 88 country prefix for BD numbers.
 */
export function normalizePhoneNumber(phone: string): string {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+880')) return `0${cleaned.slice(4)}`;
  if (cleaned.startsWith('880') && cleaned.length >= 13) return `0${cleaned.slice(3)}`;
  return cleaned;
}

/**
 * Format a BD phone number cleanly for display (e.g., 01712-345678).
 */
export function formatPhoneDisplay(phone: string): string {
  const normalized = normalizePhoneNumber(phone);
  if (/^01\d{9}$/.test(normalized)) {
    return `${normalized.slice(0, 5)}-${normalized.slice(5)}`;
  }
  return phone.trim();
}

/**
 * Get initials from a contact or user name.
 */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'হ';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}
