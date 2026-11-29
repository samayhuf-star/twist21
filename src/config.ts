export const PRIVACY_URL = 'https://samayhuf-star.github.io/app-legal/twist21/privacy/';
export const TERMS_URL = 'https://samayhuf-star.github.io/app-legal/twist21/terms/';
export const SUPPORT_URL = 'https://samayhuf-star.github.io/app-legal/twist21/support/';

// Consumable chip packs. Product ids match App Store Connect and RevenueCat.
export const CHIP_PACKS: Record<string, number> = {
  twist21_chips_12k: 12000,
  twist21_chips_50k: 50000,
  twist21_chips_100k: 100000,
  twist21_chips_250k: 250000,
  twist21_chips_600k: 600000,
};

export const OFFERING_ID = 'chips';

// Twist 21 Pass: standard plans. Weekly / monthly / yearly are auto-renewing with a 7-day free trial,
// lifetime is a one-time non-consumable. All four unlock the RevenueCat entitlement PASS_ENTITLEMENT.
export const PASS_ENTITLEMENT = 'pass';
export const PASS_OFFERING_ID = 'default';
export type PassPlan = { id: string; label: string; period: string; fallbackPrice: string; trial: boolean; tag?: string };
export const PASS_PLANS: PassPlan[] = [
  { id: 'twist21_pass_weekly', label: 'Weekly', period: 'week', fallbackPrice: '$2.99', trial: true },
  { id: 'twist21_pass_monthly', label: 'Monthly', period: 'month', fallbackPrice: '$5.99', trial: true },
  { id: 'twist21_pass_yearly', label: 'Yearly', period: 'year', fallbackPrice: '$29.99', trial: true, tag: 'Best value' },
  { id: 'twist21_pass_lifetime', label: 'Lifetime', period: 'one-time', fallbackPrice: '$39.99', trial: false },
];
export const PASS_IDS = PASS_PLANS.map((p) => p.id);
