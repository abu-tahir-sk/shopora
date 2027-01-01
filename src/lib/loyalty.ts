import { Prisma, type LoyaltyTransactionType } from "@prisma/client";
import { db } from "@/lib/db";

/** 1 reward point is worth ₹1 at checkout. */
export const POINT_VALUE_INR = 1;

export type LoyaltySettingsData = {
  isActive: boolean;
  earnPercent: number;
  minRedeemPoints: number;
  maxRedeemPercent: number;
  referralEnabled: boolean;
  referrerReward: number;
  refereeReward: number;
  referralMinOrder: number;
};

export const DEFAULT_LOYALTY_SETTINGS: LoyaltySettingsData = {
  isActive: true,
  earnPercent: 2,
  minRedeemPoints: 100,
  maxRedeemPercent: 20,
  referralEnabled: true,
  referrerReward: 200,
  refereeReward: 100,
  referralMinOrder: 999,
};

type DbClient = Prisma.TransactionClient | typeof db;

export async function getLoyaltySettings(client: DbClient = db): Promise<LoyaltySettingsData> {
  try {
    const row = await client.loyaltySetting.findUnique({ where: { id: "default" } });
    if (!row) return DEFAULT_LOYALTY_SETTINGS;
    return {
      isActive: row.isActive,
      earnPercent: row.earnPercent,
      minRedeemPoints: row.minRedeemPoints,
      maxRedeemPercent: row.maxRedeemPercent,
      referralEnabled: row.referralEnabled,
      referrerReward: row.referrerReward,
      refereeReward: row.refereeReward,
      referralMinOrder: row.referralMinOrder,
    };
  } catch (error) {
    console.warn("Could not load loyalty settings:", error);
    return DEFAULT_LOYALTY_SETTINGS;
  }
}

/** Maximum points that can be applied against a given payable amount. */
export function getMaxRedeemablePoints(
  balance: number,
  payableBeforePoints: number,
  settings: LoyaltySettingsData
): number {
  if (!settings.isActive || balance <= 0 || payableBeforePoints <= 0) return 0;
  const percentCap = Math.floor((payableBeforePoints * settings.maxRedeemPercent) / 100);
  return Math.max(0, Math.min(balance, percentCap, Math.floor(payableBeforePoints)));
}

/** Points earned once an order is delivered. */
export function calculateEarnedPoints(
  orderTotal: number,
  settings: LoyaltySettingsData
): number {
  if (!settings.isActive || orderTotal <= 0) return 0;
  return Math.max(0, Math.floor((orderTotal * settings.earnPercent) / 100));
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomReferralCode(length = 6) {
  let result = "";
  for (let i = 0; i < length; i += 1) {
    result += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return result;
}

export function normalizeReferralCode(value: string | null | undefined) {
  return (value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 24);
}

/** Generates and stores a unique referral code for a user if they don't have one. */
export async function ensureUserReferralCode(userId: string): Promise<string | null> {
  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { referralCode: true },
    });
    if (!user) return null;
    if (user.referralCode) return user.referralCode;

    for (let attempt = 0; attempt < 6; attempt += 1) {
      const code = `SHOP${randomReferralCode()}`;
      try {
        const updated = await db.user.update({
          where: { id: userId },
          data: { referralCode: code },
          select: { referralCode: true },
        });
        return updated.referralCode;
      } catch (error: any) {
        if (error?.code === "P2002") continue;
        throw error;
      }
    }
    return null;
  } catch (error) {
    console.error("ensureUserReferralCode error:", error);
    return null;
  }
}

/**
 * Credits/debits points and writes a ledger entry atomically.
 * Throws INSUFFICIENT_POINTS if a debit would make the balance negative.
 */
export async function applyPoints(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    type: LoyaltyTransactionType;
    points: number;
    description: string;
    orderId?: string | null;
    referralId?: string | null;
  }
) {
  if (!Number.isFinite(input.points) || input.points === 0) {
    throw new Error("INVALID_POINTS");
  }

  const user = await tx.user.findUnique({
    where: { id: input.userId },
    select: { loyaltyPoints: true },
  });

  if (!user) {
    throw new Error("USER_NOT_FOUND");
  }

  if (input.points < 0 && user.loyaltyPoints + input.points < 0) {
    throw new Error("INSUFFICIENT_POINTS");
  }

  const updated = await tx.user.update({
    where: { id: input.userId },
    data: { loyaltyPoints: { increment: input.points } },
    select: { loyaltyPoints: true },
  });

  const transaction = await tx.loyaltyTransaction.create({
    data: {
      userId: input.userId,
      type: input.type,
      points: input.points,
      balanceAfter: updated.loyaltyPoints,
      description: input.description,
      orderId: input.orderId || null,
      referralId: input.referralId || null,
    },
  });

  return { transaction, balance: updated.loyaltyPoints };
}

/** Deducts points when an order is placed. */
export async function reservePointsForOrder(
  tx: Prisma.TransactionClient,
  input: { userId: string; points: number; orderId: string; orderNumber: string }
) {
  return applyPoints(tx, {
    userId: input.userId,
    type: "REDEEMED",
    points: -Math.abs(input.points),
    description: `Redeemed ${Math.abs(input.points)} reward points on order #${input.orderNumber}`,
    orderId: input.orderId,
  });
}

/**
 * Refunds redeemed points and reverses earned points when an order is cancelled
 * or a return is approved. Safe to call multiple times for the same order.
 */
export async function reverseOrderRewards(
  tx: Prisma.TransactionClient,
  order: {
    id: string;
    userId: string;
    orderNumber: string;
    pointsRedeemed: number;
    pointsEarned: number;
  },
  reason: string
) {
  if (order.pointsRedeemed > 0) {
    const existingRefund = await tx.loyaltyTransaction.findFirst({
      where: { orderId: order.id, type: "REFUNDED" },
      select: { id: true },
    });

    if (!existingRefund) {
      await applyPoints(tx, {
        userId: order.userId,
        type: "REFUNDED",
        points: order.pointsRedeemed,
        description: `Reward points returned for order #${order.orderNumber} (${reason})`,
        orderId: order.id,
      });
    }
  }

  if (order.pointsEarned > 0) {
    const existingReversal = await tx.loyaltyTransaction.findFirst({
      where: { orderId: order.id, type: "REVERSED" },
      select: { id: true },
    });

    if (!existingReversal) {
      const user = await tx.user.findUnique({
        where: { id: order.userId },
        select: { loyaltyPoints: true },
      });
      const balance = user?.loyaltyPoints ?? 0;
      const reversible = Math.min(balance, order.pointsEarned);

      if (reversible > 0) {
        await applyPoints(tx, {
          userId: order.userId,
          type: "REVERSED",
          points: -reversible,
          description: `Reward points reversed for order #${order.orderNumber} (${reason})`,
          orderId: order.id,
        });
      } else {
        await tx.loyaltyTransaction.create({
          data: {
            userId: order.userId,
            type: "REVERSED",
            points: 0,
            balanceAfter: balance,
            description: `Reward points reversed for order #${order.orderNumber} (${reason})`,
            orderId: order.id,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: { pointsEarned: 0 },
      });
    }
  }
}

export type ReferralRewardInfo = {
  referralId: string;
  referrerId: string;
  refereeId: string;
  referrerReward: number;
  refereeReward: number;
};

/**
 * Awards loyalty points when an order reaches DELIVERED and completes any
 * pending referral for the buyer's first qualifying delivered order.
 */
export async function awardOrderRewardsForDelivery(
  tx: Prisma.TransactionClient,
  orderId: string
): Promise<{
  userId: string;
  orderNumber: string;
  pointsEarned: number;
  referralRewarded: ReferralRewardInfo | null;
}> {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      userId: true,
      orderNumber: true,
      total: true,
      orderStatus: true,
      pointsEarned: true,
    },
  });

  if (!order || order.orderStatus !== "DELIVERED") {
    return { userId: "", orderNumber: "", pointsEarned: 0, referralRewarded: null };
  }

  const settings = await getLoyaltySettings(tx);
  let pointsEarned = 0;

  if (order.pointsEarned <= 0 && settings.isActive) {
    const earned = calculateEarnedPoints(order.total, settings);
    if (earned > 0) {
      await applyPoints(tx, {
        userId: order.userId,
        type: "EARNED",
        points: earned,
        description: `Reward points earned from order #${order.orderNumber}`,
        orderId: order.id,
      });
      await tx.order.update({
        where: { id: order.id },
        data: { pointsEarned: earned },
      });
      pointsEarned = earned;
    }
  }

  let referralRewarded: ReferralRewardInfo | null = null;

  if (settings.referralEnabled) {
    const referral = await tx.referral.findUnique({
      where: { refereeId: order.userId },
    });

    if (
      referral &&
      referral.status === "PENDING" &&
      !referral.qualifyingOrderId &&
      order.total >= settings.referralMinOrder
    ) {
      const deliveredCount = await tx.order.count({
        where: { userId: order.userId, orderStatus: "DELIVERED" },
      });

      if (deliveredCount === 1) {
        const referrerReward = Math.max(0, Math.round(settings.referrerReward));
        const refereeReward = Math.max(0, Math.round(settings.refereeReward));

        await tx.referral.update({
          where: { id: referral.id },
          data: {
            status: "REWARDED",
            referrerReward,
            refereeReward,
            qualifyingOrderId: order.id,
            completedAt: new Date(),
          },
        });

        if (referrerReward > 0) {
          await applyPoints(tx, {
            userId: referral.referrerId,
            type: "REFERRAL_BONUS",
            points: referrerReward,
            description: `Referral bonus — your friend completed their first order`,
            referralId: referral.id,
          });
        }

        if (refereeReward > 0) {
          await applyPoints(tx, {
            userId: referral.refereeId,
            type: "REFERRAL_BONUS",
            points: refereeReward,
            description: `Welcome referral bonus — first order delivered`,
            referralId: referral.id,
          });
        }

        referralRewarded = {
          referralId: referral.id,
          referrerId: referral.referrerId,
          refereeId: referral.refereeId,
          referrerReward,
          refereeReward,
        };
      }
    }
  }

  return {
    userId: order.userId,
    orderNumber: order.orderNumber,
    pointsEarned,
    referralRewarded,
  };
}

/**
 * Links a new (or orderless) user to the owner of a referral code.
 * Rewards are granted later when the referee's first qualifying order is delivered.
 */
export async function linkReferralForNewUser(input: {
  refereeId: string;
  referralCode: string;
}): Promise<{ success: boolean; error?: string }> {
  const code = normalizeReferralCode(input.referralCode);
  if (!code) {
    return { success: false, error: "Please enter a valid referral code." };
  }

  const settings = await getLoyaltySettings();
  if (!settings.isActive || !settings.referralEnabled) {
    return { success: false, error: "The referral program is currently unavailable." };
  }

  const referrer = await db.user.findUnique({
    where: { referralCode: code },
    select: { id: true },
  });

  if (!referrer) {
    return { success: false, error: "This referral code is invalid." };
  }

  if (referrer.id === input.refereeId) {
    return { success: false, error: "You cannot use your own referral code." };
  }

  const existing = await db.referral.findUnique({
    where: { refereeId: input.refereeId },
    select: { id: true },
  });

  if (existing) {
    return { success: false, error: "A referral code has already been applied to this account." };
  }

  try {
    await db.referral.create({
      data: {
        referrerId: referrer.id,
        refereeId: input.refereeId,
        code,
      },
    });
    return { success: true };
  } catch (error: any) {
    if (error?.code === "P2002") {
      return { success: false, error: "A referral code has already been applied to this account." };
    }
    console.error("linkReferralForNewUser error:", error);
    return { success: false, error: "Could not apply the referral code. Please try again." };
  }
}
