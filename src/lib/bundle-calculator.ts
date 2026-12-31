export type BundleConfig = {
  id: string;
  name: string;
  discountPercent: number;
  minItems: number;
  productIds: string[];
};

export type BundleOfferSettings = {
  autoFallbackEnabled: boolean;
  fallbackDiscountPercent: number;
  fallbackMinItems: number;
};

export type BundleDiscountLine = {
  id: string;
  label: string;
  discountPercent: number;
  discountAmount: number;
  eligibleCount: number;
  minItems: number;
};

export type BundlePricing = {
  discountAmount: number;
  appliedBundle: BundleDiscountLine | null;
};

type BundleCartItem = {
  productId: string;
  price: number;
  quantity: number;
};

function roundRupees(value: number) {
  return Math.round(value);
}

/**
 * Calculates the single best room-bundle discount for a cart.
 *
 * Priority:
 * 1. Curated, admin-configured room bundles (best saving among eligible bundles).
 * 2. Automatic "3+ pieces" room offer when enabled in admin settings.
 *
 * Bundle discounts never stack with each other; the best one wins.
 */
export function calculateBundleDiscount(
  items: BundleCartItem[],
  bundles: BundleConfig[],
  settings: BundleOfferSettings
): BundlePricing {
  const validItems = items.filter((item) => item.quantity > 0);
  if (validItems.length === 0) {
    return { discountAmount: 0, appliedBundle: null };
  }

  let best: BundleDiscountLine | null = null;

  // 1. Curated bundles
  for (const bundle of bundles) {
    const productSet = new Set(bundle.productIds);
    const matchingItems = validItems.filter((item) => productSet.has(item.productId));
    const distinctProducts = new Set(matchingItems.map((item) => item.productId)).size;

    if (distinctProducts < Math.max(bundle.minItems, 1)) continue;

    const eligibleSubtotal = matchingItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const discountAmount = roundRupees(
      (eligibleSubtotal * bundle.discountPercent) / 100
    );

    if (discountAmount <= 0) continue;

    if (!best || discountAmount > best.discountAmount) {
      best = {
        id: bundle.id,
        label: bundle.name,
        discountPercent: bundle.discountPercent,
        discountAmount,
        eligibleCount: distinctProducts,
        minItems: bundle.minItems,
      };
    }
  }

  // 2. Automatic room offer
  if (settings.autoFallbackEnabled && settings.fallbackDiscountPercent > 0) {
    const distinctProducts = new Set(validItems.map((item) => item.productId)).size;
    if (distinctProducts >= Math.max(settings.fallbackMinItems, 1)) {
      const subtotal = validItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
      );
      const discountAmount = roundRupees(
        (subtotal * settings.fallbackDiscountPercent) / 100
      );

      if (discountAmount > 0 && (!best || discountAmount > best.discountAmount)) {
        best = {
          id: "auto-room-offer",
          label: `Room Bundle Offer (${settings.fallbackMinItems}+ pieces)`,
          discountPercent: settings.fallbackDiscountPercent,
          discountAmount,
          eligibleCount: distinctProducts,
          minItems: settings.fallbackMinItems,
        };
      }
    }
  }

  return {
    discountAmount: best?.discountAmount || 0,
    appliedBundle: best,
  };
}
