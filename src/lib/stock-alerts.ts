import { db } from "@/lib/db";
import { sendEmail } from "@/lib/resend";
import { sendWhatsAppMessage } from "@/lib/whatsapp-server";
import { BackInStockEmail } from "@/emails/back-in-stock";
import { PriceDropEmail } from "@/emails/price-drop";
import { formatPrice } from "@/lib/utils";
import type { Product, ProductImage, StockAlert } from "@prisma/client";

type ProductForAlert = Product & { images: ProductImage[] };

function getAppUrl() {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000";
  return raw.replace(/\/+$/, "");
}

function getProductUrl(product: Pick<Product, "slug">) {
  return `${getAppUrl()}/product/${product.slug}`;
}

export function buildStockAlertMessage(
  type: "BACK_IN_STOCK" | "PRICE_DROP",
  product: Pick<Product, "name" | "slug" | "price">,
  oldPrice?: number | null
) {
  const url = getProductUrl(product);
  if (type === "PRICE_DROP" && oldPrice && oldPrice > product.price) {
    return `Hi! Price drop alert from Shopora — ${product.name} is now ${formatPrice(
      product.price
    )} (was ${formatPrice(oldPrice)}). Shop now: ${url}`;
  }
  return `Hi! Good news from Shopora — ${product.name} is back in stock (${formatPrice(
    product.price
  )}). Shop now: ${url}`;
}

async function deliverAlert(
  alert: StockAlert,
  product: ProductForAlert
): Promise<{ success: boolean; error?: string }> {
  let result: { success: boolean; error?: string };

  if (alert.channel === "EMAIL") {
    if (!alert.email) {
      result = { success: false, error: "No email address on this alert." };
    } else {
      const productUrl = getProductUrl(product);
      const imageUrl = product.images?.[0]?.url || null;
      const subject =
        alert.type === "BACK_IN_STOCK"
          ? `Back in Stock: ${product.name} | Shopora`
          : `Price Drop: ${product.name} is now ${formatPrice(product.price)} | Shopora`;
      const html =
        alert.type === "BACK_IN_STOCK"
          ? BackInStockEmail({
              productName: product.name,
              productUrl,
              price: product.price,
              imageUrl,
            })
          : PriceDropEmail({
              productName: product.name,
              productUrl,
              oldPrice: Math.max(alert.priceAtRequest, product.price),
              newPrice: product.price,
              imageUrl,
            });

      try {
        const emailResult = await sendEmail({
          to: alert.email,
          subject,
          html,
        });
        result = emailResult.success
          ? { success: true }
          : { success: false, error: "Email provider rejected the message." };
      } catch (error) {
        result = {
          success: false,
          error:
            error instanceof Error ? error.message : "Failed to send email.",
        };
      }
    }
  } else {
    if (!alert.phone) {
      result = { success: false, error: "No WhatsApp number on this alert." };
    } else {
      const message = buildStockAlertMessage(
        alert.type,
        product,
        alert.priceAtRequest
      );
      result = await sendWhatsAppMessage(alert.phone, message);
    }
  }

  if (result.success) {
    await db.stockAlert.update({
      where: { id: alert.id },
      data: {
        status: "NOTIFIED",
        notifiedAt: new Date(),
        lastError: null,
      },
    });
  } else {
    await db.stockAlert.update({
      where: { id: alert.id },
      data: {
        status: "FAILED",
        lastError: (result.error || "Delivery failed").slice(0, 500),
      },
    });
  }

  return result;
}

export async function notifyBackInStock(
  productId: string,
  previousStock: number,
  newStock: number
) {
  if (previousStock > 0 || newStock <= 0) {
    return { total: 0, notified: 0 };
  }

  try {
    const product = await db.product.findUnique({
      where: { id: productId },
      include: { images: { orderBy: { position: "asc" }, take: 1 } },
    });

    if (!product || !product.isActive) return { total: 0, notified: 0 };

    const alerts = await db.stockAlert.findMany({
      where: {
        productId,
        type: "BACK_IN_STOCK",
        status: "ACTIVE",
      },
    });

    if (alerts.length === 0) return { total: 0, notified: 0 };

    const results = await Promise.allSettled(
      alerts.map((alert) => deliverAlert(alert, product))
    );

    const notified = results.filter(
      (entry) => entry.status === "fulfilled" && entry.value.success
    ).length;

    return { total: alerts.length, notified };
  } catch (error) {
    console.error("Back-in-stock notification error:", error);
    return { total: 0, notified: 0 };
  }
}

export async function notifyPriceDrop(
  productId: string,
  previousPrice: number,
  newPrice: number
) {
  if (!(newPrice < previousPrice)) {
    return { total: 0, notified: 0 };
  }

  try {
    const product = await db.product.findUnique({
      where: { id: productId },
      include: { images: { orderBy: { position: "asc" }, take: 1 } },
    });

    if (!product || !product.isActive) return { total: 0, notified: 0 };

    const alerts = await db.stockAlert.findMany({
      where: {
        productId,
        type: "PRICE_DROP",
        status: "ACTIVE",
        priceAtRequest: { gt: newPrice },
      },
    });

    if (alerts.length === 0) return { total: 0, notified: 0 };

    const results = await Promise.allSettled(
      alerts.map((alert) => deliverAlert(alert, product))
    );

    const notified = results.filter(
      (entry) => entry.status === "fulfilled" && entry.value.success
    ).length;

    return { total: alerts.length, notified };
  } catch (error) {
    console.error("Price-drop notification error:", error);
    return { total: 0, notified: 0 };
  }
}

export async function retryStockAlert(alertId: string) {
  try {
    const alert = await db.stockAlert.findUnique({
      where: { id: alertId },
      include: {
        product: {
          include: { images: { orderBy: { position: "asc" }, take: 1 } },
        },
      },
    });

    if (!alert) return { success: false, error: "Alert not found." };
    if (alert.status === "CANCELLED") {
      return { success: false, error: "Cancelled alerts cannot be sent." };
    }

    const result = await deliverAlert(alert, alert.product);
    if (!result.success) {
      return { success: false, error: result.error || "Failed to send alert." };
    }
    return { success: true };
  } catch (error) {
    console.error("Retry stock alert error:", error);
    return { success: false, error: "Failed to send alert." };
  }
}
