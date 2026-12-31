import { db } from "@/lib/db";
import type { BundleConfig, BundleOfferSettings } from "@/lib/bundle-calculator";

export const DEFAULT_BUNDLE_SETTINGS: BundleOfferSettings = {
  autoFallbackEnabled: true,
  fallbackDiscountPercent: 10,
  fallbackMinItems: 3,
};

export async function getBundleSettings(): Promise<BundleOfferSettings> {
  try {
    const row = await db.bundleSetting.findUnique({
      where: { id: "default" },
    });
    if (!row) return DEFAULT_BUNDLE_SETTINGS;
    return {
      autoFallbackEnabled: row.autoFallbackEnabled,
      fallbackDiscountPercent: row.fallbackDiscountPercent,
      fallbackMinItems: row.fallbackMinItems,
    };
  } catch (error) {
    console.warn("Could not load bundle settings:", error);
    return DEFAULT_BUNDLE_SETTINGS;
  }
}

export async function getActiveBundleOffers(): Promise<{
  bundles: BundleConfig[];
  settings: BundleOfferSettings;
}> {
  try {
    const [rows, settings] = await Promise.all([
      db.roomBundle.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          name: true,
          discountPercent: true,
          minItems: true,
          items: { select: { productId: true } },
        },
      }),
      getBundleSettings(),
    ]);

    return {
      bundles: rows.map((row) => ({
        id: row.id,
        name: row.name,
        discountPercent: row.discountPercent,
        minItems: row.minItems,
        productIds: row.items.map((item) => item.productId),
      })),
      settings,
    };
  } catch (error) {
    console.warn("Could not load room bundles:", error);
    return { bundles: [], settings: DEFAULT_BUNDLE_SETTINGS };
  }
}
