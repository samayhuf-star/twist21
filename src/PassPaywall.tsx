// Full-screen Twist 21 Pass paywall: all four standard plans (weekly, monthly, yearly with a 7-day free
// trial, plus lifetime). Shown right after onboarding (adults only) and from the chip shop. Closable.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PASS_PLANS, PRIVACY_URL, SUPPORT_URL, TERMS_URL } from './config';
import * as E from './engineTypes';
import { buyPass, loadPassOffers, restore, type PassOffer } from './purchases';

const C = { bg: '#0b2a20', card: '#11352a', gold: '#e8c46a', gold2: '#b8893a', paper: '#f6f0e2', ink: '#1a1510', muted: '#9fc3b0' };

type Props = { onClose: () => void; onChips?: () => void };

export default function PassPaywall({ onClose, onChips }: Props) {
  const insets = useSafeAreaInsets();
  const [offers, setOffers] = useState<Record<string, PassOffer>>({});
  const [loading, setLoading] = useState(true);
  const [sel, setSel] = useState('twist21_pass_yearly');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadPassOffers().then(setOffers).catch(() => setOffers({})).finally(() => setLoading(false));
  }, []);

  const plan = PASS_PLANS.find((p) => p.id === sel) ?? PASS_PLANS[0];
  const offer = offers[plan.id];
  const price = offer?.price ?? plan.fallbackPrice;
  const trialText = plan.trial ? (offer?.intro || '7-day free trial') : '';

  const buy = async () => {
    if (!offer) { Alert.alert('Twist 21 Pass', 'The App Store is not reachable right now. Please try again later.'); return; }
    setBusy(true);
    try {
      if (await buyPass(offer)) { E.setPass(true); onClose(); }
    } catch (err) {
      Alert.alert('Purchase failed', err instanceof Error ? err.message : 'Please try again.');
    } finally { setBusy(false); }
  };
  const doRestore = async () => {
    setBusy(true);
    try {
      const on = await restore();
      E.setPass(on);
      Alert.alert('Restore complete', on ? 'Your Twist 21 Pass is active.' : 'No active Pass was found for this Apple ID.');
      if (on) onClose();
    } catch (err) {
      Alert.alert('Restore failed', err instanceof Error ? err.message : 'Please try again.');
    } finally { setBusy(false); }
  };

  const cta = plan.trial ? `Start ${trialText}` : `Get Lifetime · ${price}`;
  const fine = plan.trial
    ? `${trialText}, then ${price} per ${plan.period}. Payment is charged to your Apple ID when the trial ends. The subscription renews automatically unless cancelled at least 24 hours before the end of the current period. Manage or cancel in Settings > Apple ID > Subscriptions.`
    : `One-time payment of ${price}. No subscription, no renewal.`;

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]} accessibilityViewIsModal>
      <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={14} style={styles.close} onPress={onClose}>
        <Text style={styles.closeText}>✕</Text>
      </Pressable>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.eyebrow}>Twist 21 Pass</Text>
        <Text accessibilityRole="header" style={styles.h1}>Play every table, every day</Text>
        <View style={styles.perks}>
          <Text style={styles.perk}>✓  +{E.fmt(E.PASS_DAILY)} bonus chips with every daily bonus</Text>
          <Text style={styles.perk}>✓  Every felt, card back and dealer unlocked</Text>
          <Text style={styles.perk}>✓  More chips for the 10,000 and 100,000 tables</Text>
        </View>
        {PASS_PLANS.map((p) => {
          const on = p.id === sel, o = offers[p.id];
          return (
            <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ selected: on }} style={[styles.plan, on && styles.planOn]} onPress={() => setSel(p.id)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.planName}>{p.label}{p.tag ? <Text style={styles.tag}>  {p.tag}</Text> : null}</Text>
                <Text style={styles.planSub}>{p.trial ? (o?.intro || '7-day free trial') : 'One-time purchase'}</Text>
              </View>
              <Text style={styles.planPrice}>{o?.price ?? p.fallbackPrice}{p.trial ? <Text style={styles.planSub}> /{p.period}</Text> : null}</Text>
            </Pressable>
          );
        })}
        {loading ? <ActivityIndicator color={C.gold} /> : null}
        <Pressable accessibilityRole="button" disabled={busy} style={[styles.cta, busy && { opacity: 0.6 }]} onPress={buy}>
          {busy ? <ActivityIndicator color={C.ink} /> : <Text style={styles.ctaText}>{cta}</Text>}
        </Pressable>
        <Text style={styles.fine}>{fine}</Text>
        <Text style={styles.fine}>Chips are virtual game currency with no cash value. They cannot be cashed out or exchanged for money or prizes.</Text>
        <View style={styles.row}>
          <Text accessibilityRole="button" style={styles.link} onPress={doRestore}>Restore purchases</Text>
          {onChips ? <Text accessibilityRole="button" style={styles.link} onPress={onChips}>Chip packs</Text> : null}
        </View>
        <View style={styles.row}>
          <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(TERMS_URL)}>Terms of Use</Text>
          <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(PRIVACY_URL)}>Privacy Policy</Text>
          <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(SUPPORT_URL)}>Support</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: C.bg, zIndex: 50 },
  close: { position: 'absolute', right: 16, top: 52, zIndex: 2, width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  closeText: { color: C.paper, fontSize: 18, fontWeight: '700' },
  scroll: { padding: 20, paddingTop: 56, gap: 12, maxWidth: 480, width: '100%', alignSelf: 'center' },
  eyebrow: { color: C.gold, fontWeight: '800', fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase' },
  h1: { color: C.paper, fontWeight: '900', fontSize: 30, lineHeight: 34 },
  perks: { gap: 6, marginBottom: 6 },
  perk: { color: C.paper, fontSize: 15, lineHeight: 21 },
  plan: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.12)', padding: 14, gap: 10 },
  planOn: { borderColor: C.gold },
  planName: { color: C.paper, fontWeight: '800', fontSize: 17 },
  tag: { color: C.gold, fontSize: 12, fontWeight: '800' },
  planSub: { color: C.muted, fontSize: 13 },
  planPrice: { color: C.paper, fontWeight: '900', fontSize: 18 },
  cta: { backgroundColor: C.gold, borderRadius: 16, minHeight: 54, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  ctaText: { color: C.ink, fontWeight: '900', fontSize: 17 },
  fine: { color: C.muted, fontSize: 12, lineHeight: 17 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 18, justifyContent: 'center', marginTop: 4 },
  link: { color: C.gold, fontWeight: '700', fontSize: 13 },
});
