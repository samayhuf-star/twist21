// OneSignal push for the optional daily chip bonus reminder. Consent is required before OneSignal sends or
// collects anything: the player opts in on the onboarding "Daily bonus reminders" screen and the choice is
// stored locally (default off). With no app id configured (empty or PENDING) push is skipped entirely.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OneSignal } from 'react-native-onesignal';

const CONSENT_KEY = 'twist21.push.consent.v1';
let started = false;

function appId(): string {
  const id = (process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID ?? '').trim();
  return id && id.toUpperCase() !== 'PENDING' ? id : '';
}

export async function initPush(): Promise<void> {
  if (started || !appId()) return;
  try {
    OneSignal.setConsentRequired(true);
    OneSignal.initialize(appId());
    started = true;
    if ((await AsyncStorage.getItem(CONSENT_KEY)) === '1') OneSignal.setConsentGiven(true);
  } catch { /* push is optional: never block the game */ }
}

/** Records the player's answer. Only a yes releases the SDK and asks iOS for permission. */
export async function setPushConsent(given: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(CONSENT_KEY, given ? '1' : '0');
    if (!started) await initPush();
    if (!started) return;
    OneSignal.setConsentGiven(given);
    if (given) await OneSignal.Notifications.requestPermission(true);
  } catch { /* ignore */ }
}
