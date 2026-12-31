"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";

export type StockAlertInput = {
  productId: string;
  type: "BACK_IN_STOCK" | "PRICE_DROP";
  channel: "EMAIL" | "WHATSAPP";
  email?: string;
  phone?: string;
};

function normalizeEmail(value?: string) {
  return (value || "").trim().toLowerCase();
}

function normalizePhone(value?: string) {
  let digits = (value || "").replace(/\D/g, "");
  if (digits.length === 10) digits = `91${digits}`;
  else if (digits.length === 11 && digits.startsWith("0")) digits = `91${digits.slice(1)}`;
  else if (digits.length === 12 && digits.startsWith("0")) digits = digits.slice(1);
  return digits;
}

export async function createStockAlert(input: StockAlertInput) {
  try {
    const session = await auth();
    const type = input.type === "PRICE_DROP" ? "PRICE_DROP" : "BACK_IN_STOCK";
    const channel = input.channel === "WHATSAPP" ? "WHATSAPP" : "EMAIL";

    let email: string | null = null;
    let phone: string | null = null;

    if (channel === "EMAIL") {
      email = normalizeEmail(input.email);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        return { error: "Please enter a valid email address." };
      }
    } else {
      phone = normalizePhone(input.phone);
      if (phone.length < 10 || phone.length > 15) {
        return {
          error: "Please enter a valid WhatsApp number with country code.",
        };
      }
    }

    const product = await db.product.findUnique({
      where: { id: input.productId },
      select: { id: true, name: true, slug: true, price: true, stock: true, isActive: true },
    });

    if (!product || !product.isActive) {
      return { error: "This product is no longer available." };
    }

    if (type === "BACK_IN_STOCK" && product.stock > 0) {
      return {
        error:
          "Great news — this piece is back in stock. You can add it to your cart now.",
      };
    }

    const duplicate = await db.stockAlert.findFirst({
      where: {
        productId: product.id,
        type,
        channel,
        status: "ACTIVE",
        ...(channel === "EMAIL" ? { email } : { phone }),
      },
      select: { id: true },
    });

    if (duplicate) {
      return {
        success: true,
        alreadyRegistered: true,
        message:
          channel === "EMAIL"
            ? "You're already on the list. We'll email you as soon as there's news."
            : "You're already on the list. We'll message you on WhatsApp as soon as there's news.",
      };
    }

    await db.stockAlert.create({
      data: {
        productId: product.id,
        userId: session?.user?.id || null,
        type,
        channel,
        email,
        phone,
        priceAtRequest: product.price,
        status: "ACTIVE",
      },
    });

    revalidatePath("/admin/stock-alerts");

    return {
      success: true,
      message:
        type === "BACK_IN_STOCK"
          ? channel === "EMAIL"
            ? "You're on the list! We'll email you when this piece is back in stock."
            : "You're on the list! We'll message you on WhatsApp when this piece is back in stock."
          : channel === "EMAIL"
          ? "Price-drop alert set! We'll email you if the price goes down."
          : "Price-drop alert set! We'll message you on WhatsApp if the price goes down.",
    };
  } catch (error) {
    console.error("Create stock alert error:", error);
    return { error: "Could not save your alert right now. Please try again." };
  }
}
