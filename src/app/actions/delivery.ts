"use server";

import { db } from "@/lib/db";
import {
  checkDeliveryServiceability,
  normalizePincode,
  type DeliveryCheckResult,
} from "@/lib/delivery";

export async function checkDeliveryAction(
  rawPincode: string,
  productId?: string
): Promise<DeliveryCheckResult> {
  const pincode = normalizePincode(rawPincode);

  let productName: string | null = null;
  let categorySlug: string | null = null;

  if (productId) {
    try {
      const product = await db.product.findUnique({
        where: { id: productId },
        select: { name: true, category: { select: { slug: true } } },
      });
      productName = product?.name || null;
      categorySlug = product?.category?.slug || null;
    } catch (error) {
      console.error("Pincode lookup product error:", error);
    }
  }

  return checkDeliveryServiceability(pincode, { productName, categorySlug });
}
