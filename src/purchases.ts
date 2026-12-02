import { Platform } from 'react-native';
import Purchases, {
  LOG_LEVEL,
  PACKAGE_TYPE,
  PRODUCT_CATEGORY,
  type CustomerInfo,
  type PurchasesOfferings,
  type PurchasesPackage,
  type PurchasesStoreProduct,
} from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';

import { CHIP_PACKS, OFFERING_ID, PRO_ENTITLEMENT, PRO_OFFERING_ID, PRO_PLANS, type PlanId, type ProPlan } from './config';

const IOS_KEY = process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '';
let configured = false;

const proListeners = new Set<(pro: boolean) => void>();

function emitPro(pro: boolean): void {
  proListeners.forEach((cb) => { try { cb(pro); } catch { /* a listener must not break purchases */ } });
}

export function subscribePro(cb: (pro: boolean) => void): () => void {
  proListeners.add(cb);
  return () => { proListeners.delete(cb); };
}

export function initPurchases(): boolean {
  if (configured) return true;
  if (Platform.OS !== 'ios' || !IOS_KEY) return false;
  Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN);
  Purchases.configure({ apiKey: IOS_KEY });
  Purchases.addCustomerInfoUpdateListener((info) => emitPro(customerIsPro(info)));
  configured = true;
  return true;
}

export type Offer = { id: string; price: string };

async function packages(): Promise<PurchasesPackage[]> {
  const offerings = await Purchases.getOfferings();
  const o = offerings.all[OFFERING_ID] ?? offerings.current;
  return o?.availablePackages ?? [];
}

/** The chip packs the App Store currently offers. The shop only opens the paywall once this is non-empty. */
export async function loadOffers(): Promise<Offer[]> {
  if (!configured) return [];
  const list = await packages();
  return list
    .filter((p) => CHIP_PACKS[p.product.identifier])
    .map((p) => ({ id: p.product.identifier, price: p.product.priceString }));
}

async function chipTransactionIds(): Promise<Map<string, string>> {
  const info = await Purchases.getCustomerInfo();
  const out = new Map<string, string>();
  for (const tx of info.nonSubscriptionTransactions) {
    if (CHIP_PACKS[tx.productIdentifier]) out.set(tx.transactionIdentifier, tx.productIdentifier);
  }
  return out;
}

/**
 * RevenueCat's own paywall for the chip offering. Chip packs are consumables, so each purchase is granted
 * once: every chip transaction that exists after the paywall closes and did not exist before it opened is
 * reported back by product id. Returns false when there was nothing to show.
 */
export async function showChipPaywall(onPurchased: (id: string) => void): Promise<boolean> {
  if (!configured) return false;
  const offerings = await Purchases.getOfferings();
  const offering = offerings.all[OFFERING_ID] ?? offerings.current;
  if (!offering || !offering.availablePackages.length) return false;
  const before = await chipTransactionIds();
  const result = await RevenueCatUI.presentPaywall({ offering });
  if (result === PAYWALL_RESULT.NOT_PRESENTED || result === PAYWALL_RESULT.ERROR) return false;
  // Compare on every close, not only on PURCHASED, so a pack that was paid for is never left ungranted.
  const after = await chipTransactionIds();
  after.forEach((productId, txId) => {
    if (!before.has(txId)) onPurchased(productId);
  });
  return true;
}

const PACKAGE_TYPE_FOR: Record<PlanId, PACKAGE_TYPE> = {
  weekly: PACKAGE_TYPE.WEEKLY,
  monthly: PACKAGE_TYPE.MONTHLY,
  yearly: PACKAGE_TYPE.ANNUAL,
  lifetime: PACKAGE_TYPE.LIFETIME,
};

const PRO_PRODUCTS = new Set(PRO_PLANS.map((p) => p.product));
const LIFETIME_PRODUCT = PRO_PLANS.find((p) => p.id === 'lifetime')?.product ?? '';

export function customerIsPro(info: CustomerInfo): boolean {
  if (info.entitlements.active[PRO_ENTITLEMENT]) return true;
  if (info.activeSubscriptions.some((id) => PRO_PRODUCTS.has(id))) return true;
  return info.nonSubscriptionTransactions.some((tx) => tx.productIdentifier === LIFETIME_PRODUCT);
}

/** True when this Apple ID already owns Lifetime, so there is nothing more to offer. */
export function customerHasLifetime(info: CustomerInfo): boolean {
  return info.nonSubscriptionTransactions.some((tx) => tx.productIdentifier === LIFETIME_PRODUCT);
}

/** For a member on a weekly, monthly or yearly plan: the Lifetime plan to offer, or null. */
export async function lifetimeUpgrade(): Promise<LivePlan | null> {
  if (!configured) return null;
  try {
    const info = await Purchases.getCustomerInfo();
    if (!customerIsPro(info) || customerHasLifetime(info)) return null;
  } catch {
    return null;
  }
  const plan = (await loadProPlans()).find((p) => p.id === 'lifetime');
  return plan && (plan.pkgRef || plan.productRef) ? plan : null;
}

/** Lifetime is bought outright; the Pro check alone can't tell it apart from an active plan. */
export async function buyLifetime(plan: LivePlan): Promise<BuyResult> {
  if (!configured || (!plan.pkgRef && !plan.productRef)) return 'unavailable';
  try {
    const result = plan.pkgRef
      ? await Purchases.purchasePackage(plan.pkgRef)
      : await Purchases.purchaseStoreProduct(plan.productRef!);
    emitPro(customerIsPro(result.customerInfo));
    return customerHasLifetime(result.customerInfo) ? 'ok' : 'error';
  } catch (e) {
    return cancelled(e) ? 'cancelled' : 'error';
  }
}

export async function refreshPro(): Promise<boolean> {
  if (!configured) return false;
  try {
    const pro = customerIsPro(await Purchases.getCustomerInfo());
    emitPro(pro);
    return pro;
  } catch {
    return false;
  }
}

export type LivePlan = ProPlan & { live: boolean; pkgRef?: PurchasesPackage; productRef?: PurchasesStoreProduct };

function offeringPackages(offerings: PurchasesOfferings): PurchasesPackage[] {
  const seen = new Set<PurchasesPackage>();
  const out: PurchasesPackage[] = [];
  const add = (list?: PurchasesPackage[]) => {
    for (const pkg of list ?? []) {
      if (seen.has(pkg)) continue;
      seen.add(pkg);
      out.push(pkg);
    }
  };
  add(offerings.all[PRO_OFFERING_ID]?.availablePackages);
  add(offerings.current?.availablePackages);
  for (const offering of Object.values(offerings.all)) add(offering?.availablePackages);
  return out;
}

function packageMatches(pkg: PurchasesPackage, plan: ProPlan): boolean {
  if (pkg.product.identifier === plan.product) return true;
  if (pkg.identifier === plan.pkg) return true;
  if (plan.id === 'yearly' && (pkg.identifier === '$rc_annual' || pkg.identifier === '$rc_yearly')) return true;
  return pkg.packageType === PACKAGE_TYPE_FOR[plan.id] && pkg.product.identifier === plan.product;
}

/** Free-trial length in days, when the store says the intro price is free. Otherwise leave the plan default. */
function freeTrialDays(product: PurchasesStoreProduct): number | null {
  const intro = product.introPrice;
  if (!intro || intro.price !== 0) return null;
  const units = intro.periodNumberOfUnits;
  const unit = String(intro.periodUnit).toUpperCase();
  if (!units || units <= 0) return null;
  if (unit === 'DAY') return units;
  if (unit === 'WEEK') return units * 7;
  return null;
}

function applyProduct(plan: LivePlan, product: PurchasesStoreProduct, pkg?: PurchasesPackage): void {
  if (pkg) plan.pkgRef = pkg;
  else plan.productRef = product;
  if (product.priceString) {
    plan.price = product.priceString;
    plan.live = true;
  }
  if (plan.id === 'lifetime') {
    plan.trialDays = 0;
    return;
  }
  const days = freeTrialDays(product);
  if (days != null) plan.trialDays = days;
}

/** All four Pro plans. Store prices replace the US fallbacks when RevenueCat returns them. */
export async function loadProPlans(): Promise<LivePlan[]> {
  const plans: LivePlan[] = PRO_PLANS.map((p) => ({ ...p, live: false }));
  if (!configured) return plans;
  try {
    const found = offeringPackages(await Purchases.getOfferings());
    for (const plan of plans) {
      const pkg = found.find((pkgItem) => packageMatches(pkgItem, plan));
      if (pkg) applyProduct(plan, pkg.product, pkg);
    }
  } catch { /* offline: keep the fallback prices */ }
  const missing = plans.filter((p) => !p.live);
  if (!missing.length) return plans;
  try {
    const subIds = missing.filter((p) => p.id !== 'lifetime').map((p) => p.product);
    const lifeIds = missing.filter((p) => p.id === 'lifetime').map((p) => p.product);
    const subs = subIds.length ? await Purchases.getProducts(subIds) : [];
    const life = lifeIds.length ? await Purchases.getProducts(lifeIds, PRODUCT_CATEGORY.NON_SUBSCRIPTION) : [];
    for (const product of [...subs, ...life]) {
      const plan = plans.find((p) => p.product === product.identifier);
      if (plan && !plan.live) applyProduct(plan, product);
    }
  } catch { /* store products unavailable */ }
  return plans;
}

export type BuyResult = 'ok' | 'cancelled' | 'unavailable' | 'error';

function cancelled(e: unknown): boolean {
  return typeof e === 'object' && e !== null && 'userCancelled' in e && Boolean((e as { userCancelled?: boolean }).userCancelled);
}

export async function buyPro(plan: LivePlan): Promise<BuyResult> {
  if (!configured || (!plan.pkgRef && !plan.productRef)) return 'unavailable';
  try {
    const result = plan.pkgRef
      ? await Purchases.purchasePackage(plan.pkgRef)
      : await Purchases.purchaseStoreProduct(plan.productRef!);
    const pro = customerIsPro(result.customerInfo);
    emitPro(pro);
    return pro ? 'ok' : 'error';
  } catch (e) {
    return cancelled(e) ? 'cancelled' : 'error';
  }
}

/** Restores non-consumables and subscriptions. Returns whether Twist 21 Pro is active. Chip packs are not restored. */
export async function restore(): Promise<boolean> {
  if (!configured) return false;
  const info = await Purchases.restorePurchases();
  const pro = customerIsPro(info);
  emitPro(pro);
  return pro;
}
