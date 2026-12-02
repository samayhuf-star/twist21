// OneSignal push. Starts only when a real app id is configured.
// EXPO_PUBLIC_ONESIGNAL_APP_ID wins; otherwise app.json extra.oneSignalAppId.
// Missing or PENDING: do nothing, and never ask for notification permission.
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { OneSignal } from 'react-native-onesignal';

import { resolveOneSignalAppId } from './config';

let started = false;

function appId(): string {
  const extra = Constants.expoConfig?.extra?.oneSignalAppId;
  return resolveOneSignalAppId(
    process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID,
    typeof extra === 'string' ? extra : undefined,
  );
}

/** Call once at startup. Safe to call again. Never throws. */
export function initPush(): void {
  if (started || Platform.OS === 'web') return;
  const id = appId();
  if (!id) return;
  try {
    OneSignal.initialize(id);
    started = true;
  } catch {
    started = false;
  }
}
