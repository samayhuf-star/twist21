import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import Game from './src/Game';
import { hydrate, initMatch, setSaveHook, S } from './src/engineTypes';
import { loadProfile, PACE_FACTOR } from './src/profile';
import { initPush } from './src/push';

const BG = '#0b1a14';
// The game save (chips, unlocks, stats). Same key and JSON as earlier versions, so an update keeps every chip.
const SAVE_KEY = 'twist21.save';

export default function App() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([AsyncStorage.getItem(SAVE_KEY).catch(() => null), loadProfile()])
      .then(([raw, profile]) => {
        if (!alive) return;
        S.pace = PACE_FACTOR[profile.pace] ?? 1;
        // Push starts only after onboarding, where the reminders question is the consent screen.
        if (profile.done) initPush().catch(() => {});
        if (raw) hydrate(raw);
        // Only start writing after the stored save has been read, so a fresh default never overwrites it.
        setSaveHook((json) => { AsyncStorage.setItem(SAVE_KEY, json).catch(() => {}); });
        initMatch();
        setReady(true);
      });
    return () => { alive = false; };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {ready ? <Game /> : <View style={styles.center}><ActivityIndicator color="#e8c46a" /></View>}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, backgroundColor: BG, alignItems: 'center', justifyContent: 'center' },
});
