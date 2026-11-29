// Player profile from first-launch onboarding. Stored on device only; read by the table (greeting, pace,
// dealer chat, haptics) and the onboarding flow. Separate key from the game save so chips are never touched.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';

export type Experience = 'new' | 'casual' | 'shark';
export type Pace = 'relaxed' | 'normal' | 'fast';
export type Profile = {
  done: boolean; name: string; adult: boolean; experience: Experience; pace: Pace; boot: number;
  talk: boolean; haptics: boolean; reminders: boolean;
};

const KEY = 'twist21.profile.v1';
export const PACE_FACTOR: Record<Pace, number> = { relaxed: 1.5, normal: 1, fast: 0.5 };
export const DEFAULT_PROFILE: Profile = {
  done: false, name: '', adult: false, experience: 'casual', pace: 'normal', boot: 100, talk: true, haptics: true, reminders: false,
};

let current: Profile = { ...DEFAULT_PROFILE };
const listeners = new Set<() => void>();

export function getProfile(): Profile { return current; }
export function subscribeProfile(fn: () => void): () => void { listeners.add(fn); return () => { listeners.delete(fn); }; }

export async function loadProfile(): Promise<Profile> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) current = { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch { /* keep defaults */ }
  return current;
}

export async function saveProfile(p: Profile): Promise<void> {
  current = { ...p, name: p.name.trim().slice(0, 20) };
  listeners.forEach((fn) => fn());
  try { await AsyncStorage.setItem(KEY, JSON.stringify(current)); } catch { /* storage unavailable */ }
}

/** "Samay" when a name was given, otherwise the fallback. */
export function displayName(fallback = 'player'): string { return current.name || fallback; }

export function tap(kind: 'light' | 'heavy' | 'win' = 'light'): void {
  if (!current.haptics) return;
  try {
    if (kind === 'win') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    else Haptics.impactAsync(kind === 'heavy' ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  } catch { /* haptics unavailable */ }
}
