import { Platform } from 'react-native';
import Purchases, { LOG_LEVEL, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import RevenueCatUI, { PAYWALL_RESULT } from 'react-native-purchases-ui';

import { CHIP_PACKS, OFFERING_ID, PASS_ENTITLEMENT, PASS_IDS, PASS_OFFERING_ID } from './config';

const IOS_KEY = process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '';
let configured = false;

export function initPurchases(): boolean {
  if (configured) return true;
  if (Platform.OS !== 'ios' || !IOS_KEY) return false;
  Purchases.setLogLevel(__DEV__ ? LOG_LEVEL.DEBUG : LOG_LEVEL.WARN);
  Purchases.configure({ apiKey: IOS_KEY });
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

/** True when the Pass entitlement is active (or a Pass product is owned, if the entitlement is not mapped yet). */
export function passActive(info: CustomerInfo): boolean {
  if (info.entitlements.active[PASS_ENTITLEMENT]) return true;
  if (info.activeSubscriptions.some((id) => PASS_IDS.includes(id))) return true;
  return info.nonSubscriptionTransactions.some((tx) => tx.productIdentifier === 'twist21_pass_lifetime');
}

export async function checkPass(): Promise<boolean> {
  if (!configured) return false;
  return passActive(await Purchases.getCustomerInfo());
}

export function onPassChange(fn: (on: boolean) => void): () => void {
  if (!configured) return () => {};
  const l = (info: CustomerInfo) => fn(passActive(info));
  Purchases.addCustomerInfoUpdateListener(l);
  return () => { Purchases.removeCustomerInfoUpdateListener(l); };
}

export type PassOffer = { id: string; price: string; intro: string; pkg: PurchasesPackage };

/** The Pass plans the App Store currently offers, keyed by product id. */
export async function loadPassOffers(): Promise<Record<string, PassOffer>> {
  if (!configured) return {};
  const offerings = await Purchases.getOfferings();
  const o = offerings.all[PASS_OFFERING_ID] ?? offerings.current;
  const out: Record<string, PassOffer> = {};
  for (const p of o?.availablePackages ?? []) {
    const id = p.product.identifier;
    if (!PASS_IDS.includes(id)) continue;
    const intro = p.product.introPrice && p.product.introPrice.price === 0
      ? `${p.product.introPrice.periodNumberOfUnits}-${p.product.introPrice.periodUnit.toLowerCase()} free trial` : '';
    out[id] = { id, price: p.product.priceString, intro, pkg: p };
  }
  return out;
}

/** Buys one Pass plan. Returns true when the Pass is active afterwards; false when the user cancelled. */
export async function buyPass(offer: PassOffer): Promise<boolean> {
  try {
    const { customerInfo } = await Purchases.purchasePackage(offer.pkg);
    return passActive(customerInfo);
  } catch (e: any) {
    if (e && e.userCancelled) return false;
    throw e;
  }
}

/** Restores purchases; returns whether the Pass is active afterwards. */
export async function restore(): Promise<boolean> {
  if (!configured) return false;
  return passActive(await Purchases.restorePurchases());
}
