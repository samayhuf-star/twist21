// First-launch onboarding: ten full-screen steps whose answers become the player profile (src/profile.ts).
// The answers set the table defaults (boot, pace, dealer chat, haptics) and the greeting, and the reminders
// step is the OneSignal consent screen. When the last step is done the Pass paywall opens (see Game.tsx).
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import * as E from './engineTypes';
import { DEFAULT_PROFILE, PACE_FACTOR, saveProfile, tap, type Experience, type Pace, type Profile } from './profile';
import { setPushConsent } from './push';

export const ONBOARDING_SCREENS = 10;

const C = { ink: '#0b1a14', felt: '#12583b', gold: '#e8c46a', gold2: '#b8893a', paper: '#f6f0e2', muted: '#9fc3b0', mint: '#4fe0a0' };
const DISPLAY = Platform.select({ ios: 'Georgia', default: 'serif' });
const STAKES = [0, 100, 1000, 10000];
const EXPERIENCE: { id: Experience; label: string; note: string }[] = [
  { id: 'new', label: 'New to blackjack', note: 'Slower deals and a free practice table to start.' },
  { id: 'casual', label: 'I know the basics', note: 'Normal pace at a small table.' },
  { id: 'shark', label: 'Card shark', note: 'Fast deals and a bigger boot.' },
];
const PACES: { id: Pace; label: string; note: string }[] = [
  { id: 'relaxed', label: 'Relaxed', note: 'Time to watch every card' },
  { id: 'normal', label: 'Normal', note: 'The classic table rhythm' },
  { id: 'fast', label: 'Fast', note: 'Ava and Rex play quickly' },
];

function stakeLabel(b: number) { return b === 0 ? 'Free practice' : `${E.fmt(b)} boot`; }

function Choice({ label, note, on, onPress }: { label: string; note?: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => [styles.choice, on && styles.choiceOn, pressed && { opacity: 0.8 }]}>
      <View style={[styles.radio, on && styles.radioOn]}>{on ? <Text style={styles.radioTick}>✓</Text> : null}</View>
      <View style={{ flex: 1 }}>
        <Text style={styles.choiceLabel}>{label}</Text>
        {note ? <Text style={styles.choiceNote}>{note}</Text> : null}
      </View>
    </Pressable>
  );
}

function YesNo({ value, onChange, yes = 'Yes', no = 'No' }: { value: boolean | null; onChange: (v: boolean) => void; yes?: string; no?: string }) {
  return (
    <View style={styles.yesNo}>
      {[true, false].map((v) => (
        <Pressable key={String(v)} accessibilityRole="button" accessibilityState={{ selected: value === v }} onPress={() => { tap(); onChange(v); }}
          style={({ pressed }) => [styles.yn, value === v && styles.choiceOn, pressed && { opacity: 0.8 }]}>
          <Text style={[styles.ynText, value === v && { color: C.gold }]}>{v ? yes : no}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function Onboarding({ onFinish }: { onFinish: (p: Profile) => void }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>({ ...DEFAULT_PROFILE });
  const [adult, setAdult] = useState<boolean | null>(null);
  const set = (patch: Partial<Profile>) => setP((o) => ({ ...o, ...patch }));

  const pickExperience = (x: Experience) => set({
    experience: x,
    pace: x === 'new' ? 'relaxed' : x === 'shark' ? 'fast' : 'normal',
    boot: x === 'new' ? 0 : x === 'shark' ? 1000 : 100,
  });
  const stakeIdx = Math.max(0, STAKES.indexOf(p.boot));
  const first = p.name.trim();

  const finish = async () => {
    const done: Profile = { ...p, adult: !!adult, boot: adult ? p.boot : 0, done: true };
    await saveProfile(done);
    E.S.pace = PACE_FACTOR[done.pace];
    E.act('settable', done.boot);
    E.act('onbdone');
    onFinish(done);
  };
  const next = () => {
    tap();
    if (step === 8) setPushConsent(p.reminders).catch(() => {});
    if (step < ONBOARDING_SCREENS - 1) setStep(step + 1); else finish();
  };
  const canNext = step === 2 ? adult !== null : true;

  let eyebrow = '', title = '', body: React.ReactNode = null, sub = '';
  switch (step) {
    case 0:
      eyebrow = 'Welcome to Twist 21'; title = 'Blackjack, but you can bend the rules';
      sub = 'Get closest to the target without going over, against Ava and Rex. Play action cards to skip, swap, peek, shield, or move the target to 18 or 24. First to 5 points wins. A few quick questions set up your table.';
      body = <View style={styles.bigCard}><View style={styles.bigCardBand} /><Text style={styles.bigCardText}>21</Text></View>;
      break;
    case 1:
      eyebrow = 'Your seat'; title = 'What should the dealer call you?'; sub = 'Used to greet you at the table. Stays on this phone.';
      body = (
        <TextInput value={p.name} onChangeText={(name) => set({ name })} placeholder="Your first name" placeholderTextColor="rgba(246,240,226,0.4)"
          style={styles.input} maxLength={20} autoCapitalize="words" autoCorrect={false} returnKeyType="next" onSubmitEditing={next} accessibilityLabel="Your first name" />
      );
      break;
    case 2:
      eyebrow = 'Age check'; title = 'Are you 18 or older?';
      sub = 'Twist 21 uses play chips with no cash value. If you are under 18, you play free practice tables and we will not show chip packs after setup.';
      body = <YesNo value={adult} onChange={setAdult} yes="Yes, I am 18+" no="No" />;
      break;
    case 3:
      eyebrow = 'Experience'; title = 'How well do you know blackjack?'; sub = 'This sets your starting pace and table. You can change both later.';
      body = <View style={styles.list}>{EXPERIENCE.map((x) => <Choice key={x.id} label={x.label} note={x.note} on={p.experience === x.id} onPress={() => pickExperience(x.id)} />)}</View>;
      break;
    case 4:
      eyebrow = 'Table speed'; title = 'How fast should Ava and Rex play?'; sub = 'Changes how long the dealer and the other players take on each move.';
      body = <View style={styles.list}>{PACES.map((x) => <Choice key={x.id} label={x.label} note={x.note} on={p.pace === x.id} onPress={() => set({ pace: x.id })} />)}</View>;
      break;
    case 5:
      eyebrow = 'Starting table'; title = 'Pick your first boot';
      sub = `Everyone puts the boot in, and the match winner takes the pot. You start with ${E.fmt(10000)} chips. Free practice costs nothing.`;
      body = (
        <View style={styles.stepper}>
          <Pressable accessibilityRole="button" accessibilityLabel="Lower boot" disabled={stakeIdx === 0}
            onPress={() => { tap(); set({ boot: STAKES[stakeIdx - 1] }); }} style={[styles.stepBtn, stakeIdx === 0 && { opacity: 0.3 }]}>
            <Text style={styles.stepBtnText}>−</Text>
          </Pressable>
          <View style={styles.stepValue} accessibilityLiveRegion="polite">
            <Text style={styles.stepValueText}>{stakeLabel(STAKES[stakeIdx])}</Text>
            <Text style={styles.choiceNote}>{STAKES[stakeIdx] ? `Pot ${E.fmt(STAKES[stakeIdx] * E.SEATS)}` : 'No chips at risk'}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Raise boot" disabled={stakeIdx === STAKES.length - 1 || adult === false}
            onPress={() => { tap(); set({ boot: STAKES[stakeIdx + 1] }); }} style={[styles.stepBtn, (stakeIdx === STAKES.length - 1 || adult === false) && { opacity: 0.3 }]}>
            <Text style={styles.stepBtnText}>+</Text>
          </Pressable>
        </View>
      );
      if (adult === false) sub = 'Under 18 you play free practice tables. No chips are at risk.';
      break;
    case 6:
      eyebrow = 'Table talk'; title = 'Let the dealer chat during play?'; sub = 'Dealer Dee comments on twists, busts and big wins in a speech bubble.';
      body = <YesNo value={p.talk} onChange={(talk) => set({ talk })} yes="Yes, chat away" no="Keep it quiet" />;
      break;
    case 7:
      eyebrow = 'Haptics'; title = 'Feel each card?'; sub = 'A light tap when you hit, stand or play a card, and a buzz when you win.';
      body = <YesNo value={p.haptics} onChange={(haptics) => { set({ haptics }); }} yes="Yes, vibrate" no="No vibration" />;
      break;
    case 8:
      eyebrow = 'Daily bonus'; title = 'Remind you when your daily chips are ready?';
      sub = 'One notification a day at most, when your daily chip bonus can be claimed. If you say yes, iOS will ask for permission. You can turn it off in Settings.';
      body = <YesNo value={p.reminders} onChange={(reminders) => set({ reminders })} yes="Yes, remind me" no="Not now" />;
      break;
    default:
      eyebrow = 'All set'; title = first ? `Your table is ready, ${first}` : 'Your table is ready';
      body = (
        <View style={styles.list}>
          {[
            ['Table', stakeLabel(adult ? p.boot : 0)],
            ['Speed', PACES.find((x) => x.id === p.pace)?.label ?? 'Normal'],
            ['Dealer chat', p.talk ? 'On' : 'Off'],
            ['Haptics', p.haptics ? 'On' : 'Off'],
            ['Daily reminders', p.reminders ? 'On' : 'Off'],
          ].map(([k, v]) => (
            <View key={k} style={styles.summaryRow}><Text style={styles.choiceNote}>{k}</Text><Text style={styles.choiceLabel}>{v}</Text></View>
          ))}
        </View>
      );
      sub = 'All 9 action cards, unlimited matches, 10,000 chips to start and a daily bonus. No ads. Chips have no cash value.';
  }

  const last = step === ONBOARDING_SCREENS - 1;
  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        {step > 0 ? (
          <Text accessibilityRole="button" style={styles.back} onPress={() => setStep(step - 1)}>‹ Back</Text>
        ) : <View style={{ width: 60 }} />}
        <Text style={styles.count}>{step + 1} / {ONBOARDING_SCREENS}</Text>
        <View style={{ width: 60 }} />
      </View>
      <View style={styles.bar}><View style={[styles.barFill, { width: `${((step + 1) / ONBOARDING_SCREENS) * 100}%` }]} /></View>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.eyebrow}>{eyebrow}</Text>
        <Text accessibilityRole="header" style={styles.h1}>{title}</Text>
        {sub ? <Text style={styles.sub}>{sub}</Text> : null}
        <View style={styles.body}>{body}</View>
      </ScrollView>
      <View style={[styles.footer, { paddingBottom: insets.bottom + 14 }]}>
        <View style={styles.dots}>{Array.from({ length: ONBOARDING_SCREENS }, (_, i) => <View key={i} style={[styles.dot, i === step && styles.dotOn]} />)}</View>
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !canNext }} disabled={!canNext} onPress={next}
          style={({ pressed }) => [styles.cta, !canNext && { opacity: 0.35 }, pressed && { opacity: 0.75 }]}>
          <Text style={styles.ctaText}>{last ? 'Deal me in' : step === 0 ? 'Set up my table' : 'Continue'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: C.ink },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 10 },
  back: { color: C.muted, fontSize: 16, width: 60, paddingVertical: 6 },
  count: { color: C.muted, fontSize: 13, fontWeight: '700' },
  bar: { height: 4, marginHorizontal: 18, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  barFill: { height: 4, backgroundColor: C.gold },
  scroll: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 28, gap: 12, maxWidth: 520, width: '100%', alignSelf: 'center' },
  eyebrow: { color: C.gold, fontWeight: '800', fontSize: 12, letterSpacing: 1.5, textTransform: 'uppercase' },
  h1: { color: C.paper, fontFamily: DISPLAY, fontWeight: '900', fontSize: 32, lineHeight: 36 },
  sub: { color: C.muted, fontSize: 15, lineHeight: 22 },
  body: { marginTop: 14, alignItems: 'stretch' },
  list: { gap: 10 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, padding: 14, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.04)' },
  choiceOn: { borderColor: C.gold, borderWidth: 2, backgroundColor: 'rgba(232,196,106,0.1)' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: C.gold, backgroundColor: C.gold },
  radioTick: { color: '#2b1d00', fontWeight: '900', fontSize: 13 },
  choiceLabel: { color: C.paper, fontWeight: '800', fontSize: 16 },
  choiceNote: { color: C.muted, fontSize: 13, marginTop: 2 },
  yesNo: { flexDirection: 'row', gap: 12 },
  yn: { flex: 1, minHeight: 88, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', backgroundColor: 'rgba(255,255,255,0.04)', alignItems: 'center', justifyContent: 'center', padding: 12 },
  ynText: { color: C.paper, fontFamily: DISPLAY, fontWeight: '900', fontSize: 17, textAlign: 'center' },
  input: { minHeight: 58, borderRadius: 16, borderWidth: 2, borderColor: C.gold2, paddingHorizontal: 16, color: C.paper, fontSize: 20, fontWeight: '700', backgroundColor: 'rgba(255,255,255,0.05)' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stepBtn: { width: 64, height: 64, borderRadius: 32, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  stepBtnText: { color: '#2b1d00', fontSize: 32, fontWeight: '900', lineHeight: 36 },
  stepValue: { flex: 1, alignItems: 'center', paddingVertical: 14, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)' },
  stepValueText: { color: C.gold, fontFamily: DISPLAY, fontWeight: '900', fontSize: 22 },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)' },
  bigCard: { alignSelf: 'center', width: 130, height: 182, borderRadius: 14, backgroundColor: C.paper, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', transform: [{ rotate: '-6deg' }] },
  bigCardBand: { position: 'absolute', top: 0, left: 0, right: 0, height: 26, backgroundColor: C.felt },
  bigCardText: { fontFamily: DISPLAY, fontWeight: '900', fontSize: 64, color: '#1a1510' },
  footer: { paddingHorizontal: 22, paddingTop: 10, gap: 14, maxWidth: 520, width: '100%', alignSelf: 'center' },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.25)' },
  dotOn: { backgroundColor: C.gold, width: 20 },
  cta: { minHeight: 56, borderRadius: 16, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  ctaText: { color: '#2b1d00', fontFamily: DISPLAY, fontWeight: '900', fontSize: 18 },
});
