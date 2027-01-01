"use server";

import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { applyPoints } from "@/lib/loyalty";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

function revalidateRewardPaths() {
  revalidatePath("/admin/rewards");
  revalidatePath("/rewards");
  revalidatePath("/checkout");
  revalidatePath("/profile");
  revalidatePath("/admin/customers");
}

export async function saveLoyaltySettings(input: {
  isActive: boolean;
  earnPercent: number;
  minRedeemPoints: number;
  maxRedeemPercent: number;
  referralEnabled: boolean;
  referrerReward: number;
  refereeReward: number;
  referralMinOrder: number;
}) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  const earnPercent = Number(input.earnPercent);
  const minRedeemPoints = Number(input.minRedeemPoints);
  const maxRedeemPercent = Number(input.maxRedeemPercent);
  const referrerReward = Number(input.referrerReward);
  const refereeReward = Number(input.refereeReward);
  const referralMinOrder = Number(input.referralMinOrder);

  if (!Number.isFinite(earnPercent) || earnPercent < 0 || earnPercent > 50) {
    return { error: "Earn percentage must be between 0% and 50%." };
  }
  if (
    !Number.isFinite(minRedeemPoints) ||
    minRedeemPoints < 1 ||
    minRedeemPoints > 100000
  ) {
    return { error: "Minimum redeem points must be between 1 and 100000." };
  }
  if (!Number.isFinite(maxRedeemPercent) || maxRedeemPercent < 1 || maxRedeemPercent > 100) {
    return { error: "Max redeem percentage must be between 1% and 100%." };
  }
  if (!Number.isFinite(referrerReward) || referrerReward < 0 || referrerReward > 100000) {
    return { error: "Referrer reward must be between 0 and 100000 points." };
  }
  if (!Number.isFinite(refereeReward) || refereeReward < 0 || refereeReward > 100000) {
    return { error: "Referee reward must be between 0 and 100000 points." };
  }
  if (!Number.isFinite(referralMinOrder) || referralMinOrder < 0 || referralMinOrder > 10000000) {
    return { error: "Referral minimum order value must be between 0 and 10000000." };
  }

  try {
    const data = {
      isActive: Boolean(input.isActive),
      earnPercent: Math.round(earnPercent * 100) / 100,
      minRedeemPoints: Math.round(minRedeemPoints),
      maxRedeemPercent: Math.round(maxRedeemPercent * 100) / 100,
      referralEnabled: Boolean(input.referralEnabled),
      referrerReward: Math.round(referrerReward),
      refereeReward: Math.round(refereeReward),
      referralMinOrder: Math.round(referralMinOrder),
    };

    await db.loyaltySetting.upsert({
      where: { id: "default" },
      update: data,
      create: { id: "default", ...data },
    });

    revalidateRewardPaths();
    return { success: true };
  } catch (error) {
    console.error("Save loyalty settings error:", error);
    return { error: "Could not save reward settings." };
  }
}

export async function adjustUserPoints(input: {
  email: string;
  points: number;
  reason: string;
}) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  const email = (input.email || "").trim().toLowerCase();
  const points = Math.round(Number(input.points));
  const reason = (input.reason || "").trim().slice(0, 180);

  if (!email) return { error: "Enter the customer's email address." };
  if (!Number.isFinite(points) || points === 0) {
    return { error: "Points adjustment cannot be zero." };
  }
  if (Math.abs(points) > 100000) {
    return { error: "Adjustment must be between -100000 and 100000 points." };
  }
  if (reason.length < 3) {
    return { error: "Please add a short reason for this adjustment." };
  }

  try {
    const user = await db.user.findUnique({
      where: { email },
      select: { id: true, name: true, loyaltyPoints: true },
    });

    if (!user) {
      return { error: "No customer found with that email." };
    }

    if (points < 0 && user.loyaltyPoints + points < 0) {
      return {
        error: `Customer only has ${user.loyaltyPoints} points. Cannot deduct ${Math.abs(points)}.`,
      };
    }

    await db.$transaction(async (tx) => {
      await applyPoints(tx, {
        userId: user.id,
        type: "ADMIN_ADJUSTMENT",
        points,
        description: `${points > 0 ? "Credited" : "Deducted"} by admin — ${reason}`,
      });
    });

    revalidateRewardPaths();
    return {
      success: true,
      message: `${points > 0 ? "Added" : "Deducted"} ${Math.abs(points)} points ${points > 0 ? "to" : "from"} ${user.name || email}.`,
    };
  } catch (error: any) {
    console.error("Adjust points error:", error);
    if (error?.message === "INSUFFICIENT_POINTS") {
      return { error: "Customer does not have enough points for this deduction." };
    }
    return { error: "Could not adjust points right now." };
  }
}

export async function cancelReferral(referralId: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    const referral = await db.referral.findUnique({
      where: { id: referralId },
      select: { status: true },
    });
    if (!referral) return { error: "Referral not found." };
    if (referral.status !== "PENDING") {
      return { error: "Only pending referrals can be cancelled." };
    }

    await db.referral.update({
      where: { id: referralId },
      data: { status: "CANCELLED" },
    });

    revalidateRewardPaths();
    return { success: true };
  } catch (error) {
    console.error("Cancel referral error:", error);
    return { error: "Could not cancel the referral." };
  }
}
