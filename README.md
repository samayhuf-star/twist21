# Twist 21

Blackjack with action cards. Expo app with native React Native screens: rules engine in `src/engine.ts`, table and dialogs in `src/Game.tsx`. `game/index.html` is only the browser preview. Everything is free to play. Optional consumable chip packs (`twist21_chips_*`) and optional Twist 21 Pro (weekly, monthly and yearly, each with a 7-day free trial, plus a lifetime purchase) are sold through RevenueCat. OneSignal push starts only when `EXPO_PUBLIC_ONESIGNAL_APP_ID` or `extra.oneSignalAppId` is a real app id. Checks: `npm test` (rules, save and shop) and `npm run typecheck`.
See `LAUNCH_GUIDE.md` for the build and store steps and `store/listing.md` for the listing copy.

```bash
npm install
npm start
```
