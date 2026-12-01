# App Review notes — Twist 21 v1.1.0 (DRAFT, not submitted)

Twist 21 is a solo card game (com.samay.twist21). No account or login. Nothing is locked behind sign-in.

Concept: get close to a target (usually 21) without going over, against two on-device opponents, Ava and Rex. First to 5 points wins the match. On your turn you may play one action card, then Hit or Stand.

Chips and tables: chips are virtual game currency with no cash value. They cannot be withdrawn, sold, transferred or exchanged for money, goods or prizes. The user starts with 10,000 free chips and a daily bonus. Menu > Table lets the user pick a boot of 100, 1,000, 10,000 or 100,000 chips; each player puts the boot in and the match winner takes the pot. Free practice (no boot) is always available. All gameplay and action cards are free. This is why the age rating is 17+ (simulated gambling).

In-app purchases, all through Apple In-App Purchase via RevenueCat:

1) Twist 21 Pro, entitlement `pro`. Weekly `twist21_pro_weekly` US $2.99/week, Monthly `twist21_pro_monthly` US $5.99/month, and Yearly `twist21_pro_yearly` US $29.99/year. Each subscription includes a 7-day free trial, then renews automatically until cancelled. Lifetime `twist21_pro_lifetime` is US $39.99 once, with no trial and no renewal. Pro unlocks every table look and includes the odds meter. The card game itself, including every action card and unlimited matches, stays free.

2) Five consumable chip packs (twist21_chips_12k, _50k, _100k, _250k, _600k). Chip packs do not renew and are not restored.

How to test: 1) Open the app and finish the intro (Skip intro, then Continue). The Twist 21 Pro paywall appears before the table. It lists all four plans, a close button, Restore Purchases, Terms of Use and Privacy Policy, and the 7-day trial plus auto-renewal text for the selected subscription. Lifetime says it is a one-time purchase. 2) Close the paywall to play free. Menu (top right) > Twist 21 Pro opens the paywall again. 3) Buy a plan with a Sandbox Apple ID, or tap Restore Purchases. 4) Menu > Table to choose a boot. Tap the chip balance (top left) to open the chip shop, then See chip packs. No external payment links. Push notifications are not requested in this build until a OneSignal app id is set.

Built with native React Native screens (no web view, no remote content); the whole game is in the binary.

External services: Apple StoreKit and RevenueCat (purchase handling). OneSignal is included for optional push and does not start, and does not ask for permission, until an app id is configured. The game itself plays offline. Support: samayhuf@gmail.com (Samay Vashsht).
