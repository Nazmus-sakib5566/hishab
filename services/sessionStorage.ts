import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const ACTIVE_USER_KEY = 'hisabkhata_active_user_id';

/**
 * Persist the active verified user ID locally on the phone so the app opens offline.
 */
export async function saveActiveUserId(userId: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.setItem(ACTIVE_USER_KEY, userId);
    } catch {
      // Ignore storage errors on restricted web contexts
    }
    return;
  }
  await SecureStore.setItemAsync(ACTIVE_USER_KEY, userId);
}

export async function getActiveUserId(): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return localStorage.getItem(ACTIVE_USER_KEY);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(ACTIVE_USER_KEY);
}

export async function clearActiveUserId(): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      localStorage.removeItem(ACTIVE_USER_KEY);
    } catch {
      // Ignore storage errors on restricted web contexts
    }
    return;
  }
  await SecureStore.deleteItemAsync(ACTIVE_USER_KEY);
}
