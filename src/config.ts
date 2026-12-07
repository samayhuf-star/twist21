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

// Twist 21 Pro. Entitlement id in RevenueCat is "premium". Package ids are RevenueCat's standard ones
// ($rc_annual is the yearly package). Product ids are the App Store / Play products to attach.
export const PRO_ENTITLEMENT = 'premium';
export const PRO_OFFERING_ID = 'pass';

export type PlanId = 'weekly' | 'monthly' | 'yearly' | 'lifetime';

export type ProPlan = {
  id: PlanId;
  product: string;
  pkg: string;
  title: string;
  price: string;
  per: string;
  trialDays: number;
  note?: string;
};

// Fallback display prices used until the store returns a localized priceString.
export const PRO_PLANS: ProPlan[] = [
  { id: 'weekly', product: 'twist21_pass_weekly', pkg: '$rc_weekly', title: 'Weekly', price: '$2.99', per: '/week', trialDays: 7 },
  { id: 'monthly', product: 'twist21_pass_monthly', pkg: '$rc_monthly', title: 'Monthly', price: '$5.99', per: '/month', trialDays: 7 },
  { id: 'yearly', product: 'twist21_pass_yearly', pkg: '$rc_annual', title: 'Yearly', price: '$29.99', per: '/year', trialDays: 7, note: 'Best value' },
  { id: 'lifetime', product: 'twist21_pass_lifetime', pkg: '$rc_lifetime', title: 'Lifetime', price: '$39.99', per: '', trialDays: 0, note: 'Pay once' },
];

export function planPriceLabel(plan: { price: string; per: string }): string {
  return plan.per ? `${plan.price}${plan.per}` : plan.price;
}

export function planDetail(plan: { price: string; per: string; trialDays: number }): string {
  const price = planPriceLabel(plan);
  return plan.trialDays > 0 ? `${plan.trialDays}-day free trial, then ${price}` : `One-time purchase of ${price}`;
}

export function purchaseCta(plan: { price: string; trialDays: number }): string {
  return plan.trialDays > 0 ? `Start ${plan.trialDays}-day free trial` : `Buy lifetime · ${plan.price}`;
}

/** Apple subscription disclosure for the selected plan. `live` means the price came from the store. */
export function purchaseDisclosure(plan: { title: string; price: string; per: string; trialDays: number }, live: boolean): string {
  const price = planPriceLabel(plan);
  const store = live
    ? ''
    : ' The amount shown is the standard US price until the App Store price loads. Apple shows the price in your currency before you confirm.';
  if (plan.trialDays > 0) {
    return `${plan.title} includes a ${plan.trialDays}-day free trial, then ${price}. After the trial, payment is charged to your Apple ID and the subscription renews automatically unless you cancel at least 24 hours before the end of the trial or the current period. Manage or cancel anytime in your Apple ID subscription settings.${store}`;
  }
  return `${plan.title} is a one-time purchase of ${price}. It does not renew and there is no free trial.${store}`;
}

/**
 * OneSignal app id from EXPO_PUBLIC_ONESIGNAL_APP_ID, then app config extra.
 * Empty or PENDING (any case) means push stays off.
 */
export function resolveOneSignalAppId(fromEnv?: string | null, fromExtra?: string | null): string {
  const env = (fromEnv ?? '').trim();
  const extra = (fromExtra ?? '').trim();
  const raw = env || extra;
  if (!raw || raw.toUpperCase() === 'PENDING') return '';
  return raw;
}
