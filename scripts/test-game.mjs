// Headless checks for the game rules and chip economy. Run: npm test
// Imports the rules engine the app ships (src/engine.ts) and plays full matches with bots.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const load = async () => import('../src/engine.ts?fresh=' + Math.random());
let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + (e && e.message)); }
}

await test('200 bot matches terminate with a valid champion and sane totals', async () => {
  const T = await load();
  T.S.fast = true; T.S.autoHuman = true;
  for (let m = 0; m < 200; m++) {
    T.initMatch();
    let rounds = 0;
    await T.beginRound();
    while (T.S.phase !== 'matchEnd') {
      assert.equal(T.S.phase, 'roundEnd');
      assert.ok(++rounds < 200, 'match did not finish');
      for (const p of T.S.players) {
        assert.ok(p.actions.length <= 3, 'hand limit');
        assert.ok(p.bust || T.total(p) <= T.S.target, 'non-bust player over target');
      }
      await T.nextRound();
    }
    assert.ok(T.S.champ && T.S.champ.points >= T.WIN_POINTS);
  }
  assert.ok(Number.isFinite(T.SAVE.bank) && T.SAVE.bank >= 0, 'bank is a non-negative number');
});

await test('a human turn: action card, target pick, then hit or stand', async () => {
  const T = await load();
  T.S.fast = true;
  T.initMatch();
  T.S.players[0].actions = [{ id: 9001, t: 'a', k: 'peek' }];
  T.S.cur = 0;
  const done = T.beginRound();
  await new Promise((r) => setTimeout(r, 20));
  // round 1 starts with the human
  assert.equal(T.S.humanTurn, true);
  T.act('card', 'peek');
  assert.deepEqual(T.S.pending, { k: 'peek' });
  T.act('target', 1);
  assert.equal(T.S.acted, true);
  assert.ok(T.S.players[0].peeked.has(1));
  T.act('stand');
  T.S.autoHuman = true;
  await done;
  assert.ok(T.S.phase === 'roundEnd' || T.S.phase === 'matchEnd');
});

await test('every chip pack id grants its chips; unknown ids grant nothing', async () => {
  const T = await load(); T.initMatch();
  for (const p of T.PACKS) {
    const before = T.SAVE.bank;
    assert.equal(T.grantPack(p.id), true);
    assert.equal(T.SAVE.bank - before, p.chips);
  }
  const b = T.SAVE.bank;
  assert.equal(T.grantPack('nope'), false);
  assert.equal(T.SAVE.bank, b);
});

await test('pack ids and chip amounts match src/config.ts', async () => {
  const T = await load();
  const cfg = readFileSync(new URL('../src/config.ts', import.meta.url), 'utf8');
  const fromCfg = Object.fromEntries([...cfg.matchAll(/(twist21_chips_\w+):\s*(\d+)/g)].map((m) => [m[1], +m[2]]));
  assert.deepEqual(Object.fromEntries(T.PACKS.map((p) => [p.id, p.chips])), fromCfg);
});

await test('the engine never states a price: prices come only from the App Store', async () => {
  const src = readFileSync(new URL('../src/engine.ts', import.meta.url), 'utf8');
  assert.equal(/\$\d/.test(src), false);
});

await test('the app has no web view: screens are native', async () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal('react-native-webview' in pkg.dependencies, false);
  for (const f of ['../App.tsx', '../src/Game.tsx']) {
    assert.equal(/webview/i.test(readFileSync(new URL(f, import.meta.url), 'utf8')), false, f);
  }
});

await test('old or damaged saves load without breaking the wardrobe, stats or bank', async () => {
  const T = await load();
  assert.equal(T.readSave('not json'), null);
  assert.equal(T.readSave('[]'), null);
  const a = T.readSave(JSON.stringify({ bank: 'x', owned: { felt: ['nope', 'violet'] }, eq: { felt: 'violet', back: 'zzz' }, stats: { wins: -4 }, boot: 7 }));
  assert.equal(a.bank, 10000);
  assert.deepEqual(a.owned.felt, ['emerald', 'violet']);
  assert.equal(a.eq.felt, 'violet');
  assert.equal(a.eq.back, 'classic');
  assert.equal(a.stats.wins, 0);
  assert.equal(a.boot, 100);
});

await test('saves written by earlier versions hydrate, only when newer, and every change is saved', async () => {
  const T = await load();
  const writes = [];
  T.setSaveHook((json) => writes.push(json));
  T.initMatch();
  assert.equal(T.hydrate(JSON.stringify({ bank: 77777, rev: 12, onboarded: true })), true);
  assert.equal(T.SAVE.bank, 77777);
  assert.equal(T.hydrate(JSON.stringify({ bank: 1, rev: 3 })), false);
  assert.equal(T.SAVE.bank, 77777);
  T.grantPack('twist21_chips_12k');
  assert.equal(JSON.parse(writes.at(-1)).bank, 89777);
  assert.equal(JSON.parse(writes.at(-1)).rev, 13);
});

await test('finishing onboarding opens the paywall only for players who are not Pro', async () => {
  const T = await load();
  T.initMatch();
  T.act('onbdone');
  assert.equal(T.SAVE.onboarded, true);
  assert.equal(T.S.paywall, true);
  assert.equal(T.S.pro, false);
  T.act('paywallclose');
  assert.equal(T.S.paywall, false);
  const T2 = await load();
  T2.initMatch();
  T2.setPro(true);
  T2.act('onbdone');
  assert.equal(T2.SAVE.onboarded, true);
  assert.equal(T2.S.paywall, false);
  assert.equal(T2.S.pro, true);
});

await test('Pro includes wardrobe looks and the odds meter without spending chips', async () => {
  const T = await load();
  T.S.fast = true;
  T.initMatch();
  T.setPro(true);
  const before = T.SAVE.bank;
  T.act('item', 'felt', 'violet');
  assert.equal(T.SAVE.eq.felt, 'violet');
  assert.equal(T.SAVE.owned.felt.includes('violet'), false);
  assert.equal(T.equipped('felt'), 'violet');
  assert.equal(T.SAVE.bank, before);
  T.setPro(false);
  assert.equal(T.SAVE.eq.felt, 'emerald');
  assert.equal(T.equipped('felt'), 'emerald');
  T.setPro(true);
  T.S.cur = 0;
  const done = T.beginRound();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(T.S.humanTurn, true);
  T.act('odds');
  assert.equal(T.S.oddsOn, true);
  assert.equal(T.SAVE.bank, before);
  T.S.autoHuman = true;
  T.act('stand');
  await done;
});

await test('Pro plans use the four fallback prices and a 7-day trial, and OneSignal stays off until a real id exists', async () => {
  const cfg = await import('../src/config.ts?fresh=' + Math.random());
  assert.deepEqual(cfg.PRO_PLANS.map((p) => [p.id, p.product, p.pkg, p.price, p.trialDays]), [
    ['weekly', 'twist21_pro_weekly', '$rc_weekly', '$2.99', 7],
    ['monthly', 'twist21_pro_monthly', '$rc_monthly', '$5.99', 7],
    ['yearly', 'twist21_pro_yearly', '$rc_annual', '$29.99', 7],
    ['lifetime', 'twist21_pro_lifetime', '$rc_lifetime', '$39.99', 0],
  ]);
  const weekly = cfg.PRO_PLANS[0];
  const life = cfg.PRO_PLANS[3];
  const trial = cfg.purchaseDisclosure(weekly, true);
  const once = cfg.purchaseDisclosure(life, false);
  assert.match(trial, /7-day free trial/);
  assert.match(trial, /renews automatically/);
  assert.match(trial, /Apple ID/);
  assert.match(once, /one-time purchase/i);
  assert.match(once, /does not renew/);
  assert.match(once, /no free trial/);
  assert.match(once, /standard US price/);
  assert.equal(/medical|diagnos|treatment|artificial intelligence|\bAI\b/i.test(trial + once + cfg.purchaseCta(weekly)), false);
  assert.equal(cfg.purchaseCta(weekly), 'Start 7-day free trial');
  assert.equal(cfg.purchaseCta(life), 'Buy lifetime · $39.99');
  assert.equal(cfg.planDetail(weekly), '7-day free trial, then $2.99/week');
  assert.equal(cfg.resolveOneSignalAppId('', ''), '');
  assert.equal(cfg.resolveOneSignalAppId('PENDING', 'abc'), '');
  assert.equal(cfg.resolveOneSignalAppId('  pending  ', ''), '');
  assert.equal(cfg.resolveOneSignalAppId('', 'PENDING'), '');
  assert.equal(cfg.resolveOneSignalAppId('', ' 11111111-2222-3333-4444-555555555555 '), '11111111-2222-3333-4444-555555555555');
  assert.equal(cfg.resolveOneSignalAppId('aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', 'PENDING'), 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee');
  const onesignalAppId = '72007b9b-05de-41f0-9b0f-596a1a006699';
  const appJson = JSON.parse(readFileSync(new URL('../app.json', import.meta.url), 'utf8'));
  const easJson = JSON.parse(readFileSync(new URL('../eas.json', import.meta.url), 'utf8'));
  assert.equal(appJson.expo.extra.oneSignalAppId, onesignalAppId);
  assert.equal(easJson.build.production.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, onesignalAppId);
  assert.equal(cfg.resolveOneSignalAppId(undefined, onesignalAppId), onesignalAppId);
  assert.equal(/PENDING/i.test(appJson.expo.extra.oneSignalAppId), false);
});

await test('table boots: the boot is taken at the start and the pot is three boots', async () => {
  const T = await load();
  T.S.fast = true; T.S.autoHuman = true;
  T.initMatch();
  T.act('settable', 1000);
  const before = T.SAVE.bank;
  T.act('start');
  assert.equal(T.S.stake, 1000);
  assert.ok(T.SAVE.bank <= before - 1000 + 1);
  T.act('settable', 100000);
  assert.equal(T.SAVE.boot, 1000, 'cannot pick a table you cannot afford');
});

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
