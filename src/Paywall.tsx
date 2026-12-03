// Full-screen Twist 21 Pro paywall. Weekly, monthly and yearly, with a close path that leaves the free game.
// Lifetime is offered only to members who already pay, from the Menu.
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { planDetail, type PlanId, PRIVACY_URL, PRO_PLANS, purchaseCta, purchaseDisclosure, TERMS_URL } from './config';

const FIRST_PLANS = PRO_PLANS.filter((p) => p.id !== 'lifetime');
import { buyPro, loadProPlans, restore, type LivePlan } from './purchases';

const C = {
  ink: '#0b1a14', gold: '#e8c46a', gold2: '#b8893a', paper: '#f6f0e2', muted: '#9fc3b0', mint: '#4fe0a0',
};
const DISPLAY = Platform.select({ ios: 'Georgia', default: 'serif' });

const PERKS = [
  'Every felt, card back, and dealer',
  'Odds meter on your turn, included',
  'No ads',
];

export default function Paywall({ onClose }: { onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [plans, setPlans] = useState<LivePlan[]>(() => FIRST_PLANS.map((p) => ({ ...p, live: false })));
  const [sel, setSel] = useState<PlanId>('yearly');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    loadProPlans().then((list) => { if (alive) setPlans(list.filter((p) => p.id !== 'lifetime')); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const plan = plans.find((p) => p.id === sel) ?? plans.find((p) => p.id === 'yearly') ?? plans[0];

  const onBuy = async () => {
    if (!plan || busy) return;
    setBusy(true);
    const result = await buyPro(plan);
    setBusy(false);
    if (result === 'ok') onClose();
    else if (result === 'unavailable') Alert.alert('App Store unavailable', 'Twist 21 Pro could not be loaded from the App Store. You can keep playing and try again later.');
    else if (result === 'error') Alert.alert('Purchase not completed', 'Nothing was charged. Please try again.');
  };

  const onRestore = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const ok = await restore();
      if (ok) {
        Alert.alert('Restore complete', 'Twist 21 Pro is restored on this Apple ID.');
        onClose();
      } else {
        Alert.alert('Nothing to restore', 'No active Twist 21 Pro purchase was found for this Apple ID.');
      }
    } catch (err) {
      Alert.alert('Restore failed', err instanceof Error ? err.message : 'Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 10 }]} accessibilityViewIsModal>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12} style={styles.close}>
          <Text style={styles.closeText}>✕</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.scroll} bounces={false}>
        <Text style={styles.eyebrow}>Optional</Text>
        <Text accessibilityRole="header" style={styles.title}>Twist 21 Pro</Text>
        <Text style={styles.sub}>The card game stays free. Pro adds every table look and the odds meter.</Text>
        {PERKS.map((perk) => (
          <View key={perk} style={styles.perk}>
            <View style={styles.tick}><Text style={styles.tickText}>✓</Text></View>
            <Text style={styles.perkText}>{perk}</Text>
          </View>
        ))}
        <View style={styles.plans}>
          {plans.map((p) => {
            const on = p.id === (plan?.id ?? sel);
            return (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={`${p.title}. ${planDetail(p)}`}
                onPress={() => setSel(p.id)}
                style={[styles.plan, on && styles.planOn]}
              >
                <View style={[styles.radio, on && styles.radioOn]}>{on ? <View style={styles.radioDot} /> : null}</View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.planTitle}>{p.title}</Text>
                  <Text style={styles.planDetail}>{planDetail(p)}</Text>
                </View>
                <View style={styles.planPrice}>
                  {p.note ? <Text style={styles.note}>{p.note}</Text> : null}
                  <Text style={styles.price}>{p.price}{p.per ? <Text style={styles.per}> {p.per}</Text> : null}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      {plan ? (
        <View style={styles.footer}>
          <Pressable accessibilityRole="button" accessibilityLabel={purchaseCta(plan)} disabled={busy} onPress={onBuy} style={[styles.cta, busy && { opacity: 0.7 }]}>
            {busy ? <ActivityIndicator color="#2b1d00" /> : <Text style={styles.ctaText}>{purchaseCta(plan)}</Text>}
          </Pressable>
          <Text style={styles.fine}>{purchaseDisclosure(plan, plan.live)}</Text>
          <View style={styles.links}>
            <Pressable accessibilityRole="button" onPress={onRestore} hitSlop={8} style={styles.linkHit}>
              <Text style={styles.link}>Restore Purchases</Text>
            </Pressable>
            <Text style={styles.dot}>·</Text>
            <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(TERMS_URL)}>Terms of Use</Text>
            <Text style={styles.dot}>·</Text>
            <Text accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(PRIVACY_URL)}>Privacy Policy</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: C.ink, zIndex: 2 },
  top: { alignItems: 'flex-end', paddingHorizontal: 12 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)' },
  closeText: { color: C.paper, fontSize: 18, fontWeight: '800' },
  scroll: { paddingHorizontal: 22, paddingBottom: 12 },
  eyebrow: { color: C.gold, fontWeight: '800', fontSize: 11, letterSpacing: 1.5, textTransform: 'uppercase' },
  title: { color: C.paper, fontFamily: DISPLAY, fontWeight: '900', fontSize: 32, marginTop: 4 },
  sub: { color: C.muted, fontSize: 15, lineHeight: 21, marginTop: 6, marginBottom: 12 },
  perk: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 8 },
  tick: { width: 20, height: 20, borderRadius: 10, backgroundColor: C.mint, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  tickText: { color: '#05271a', fontWeight: '900', fontSize: 12 },
  perkText: { color: C.paper, fontSize: 15, flex: 1 },
  plans: { marginTop: 10, gap: 8 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 16, borderWidth: 2, borderColor: 'rgba(255,255,255,0.16)', backgroundColor: '#11352a', paddingVertical: 12, paddingHorizontal: 12, minHeight: 64 },
  planOn: { borderColor: C.gold },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.muted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: C.gold },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.gold },
  planTitle: { color: C.paper, fontWeight: '800', fontSize: 16 },
  planDetail: { color: C.muted, fontSize: 12, marginTop: 2 },
  planPrice: { alignItems: 'flex-end', maxWidth: 120 },
  note: { color: '#2b1d00', backgroundColor: C.gold, fontSize: 10, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden', marginBottom: 4 },
  price: { color: C.paper, fontWeight: '800', fontSize: 15 },
  per: { color: C.muted, fontWeight: '600', fontSize: 12 },
  footer: { paddingHorizontal: 22, gap: 8 },
  cta: { backgroundColor: C.gold, borderRadius: 14, minHeight: 52, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  ctaText: { color: '#2b1d00', fontFamily: DISPLAY, fontWeight: '900', fontSize: 18, textAlign: 'center' },
  fine: { color: C.muted, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  links: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' },
  linkHit: { minHeight: 44, justifyContent: 'center' },
  link: { color: C.gold, fontWeight: '700', fontSize: 13, paddingVertical: 10 },
  dot: { color: C.muted, marginHorizontal: 6 },
});
