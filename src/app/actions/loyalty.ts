"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import {
  getLoyaltySettings,
  linkReferralForNewUser,
  normalizeReferralCode,
} from "@/lib/loyalty";

export async function applyReferralCodeAction(code: string) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { error: "Please sign in to apply a referral code." };
    }

    const normalized = normalizeReferralCode(code);
    if (!normalized) {
      return { error: "Please enter a valid referral code." };
    }

    const settings = await getLoyaltySettings();
    if (!settings.isActive || !settings.referralEnabled) {
      return { error: "The referral program is currently unavailable." };
    }

    const existingReferral = await db.referral.findUnique({
      where: { refereeId: session.user.id },
      select: { id: true },
    });

    if (existingReferral) {
      return { error: "A referral code has already been applied to your account." };
    }

    const orderCount = await db.order.count({
      where: { userId: session.user.id },
    });

    if (orderCount > 0) {
      return { error: "Referral codes can only be applied before placing your first order." };
    }

    const result = await linkReferralForNewUser({
      refereeId: session.user.id,
      referralCode: normalized,
    });

    if (!result.success) {
      return { error: result.error || "Could not apply the referral code." };
    }

    revalidatePath("/rewards");
    revalidatePath("/profile");
    return { success: true };
  } catch (error) {
    console.error("applyReferralCodeAction error:", error);
    return { error: "Could not apply the referral code right now. Please try again." };
  }
}
