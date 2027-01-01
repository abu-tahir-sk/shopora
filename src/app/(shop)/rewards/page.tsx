import { Metadata } from "next";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  ensureUserReferralCode,
  getLoyaltySettings,
  POINT_VALUE_INR,
} from "@/lib/loyalty";
import { RewardsClient } from "./rewards-client";

export const metadata: Metadata = {
  title: "Rewards & Referrals | Shopora",
  description:
    "Earn and redeem Shopora reward points, refer friends, and track your loyalty history.",
};

export default async function RewardsPage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/rewards");
  }

  const settings = await getLoyaltySettings();
  const referralCode = await ensureUserReferralCode(session.user.id);

  const [
    user,
    transactions,
    referralsMade,
    referralReceived,
    orderCount,
    earnedAgg,
    redeemedAgg,
  ] = await Promise.all([
    db.user.findUnique({
      where: { id: session.user.id },
      select: {
        name: true,
        email: true,
        loyaltyPoints: true,
      },
    }),
    db.loyaltyTransaction.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: {
        id: true,
        type: true,
        points: true,
        balanceAfter: true,
        description: true,
        createdAt: true,
      },
    }),
    db.referral.findMany({
      where: { referrerId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 30,
      include: {
        referee: {
          select: { name: true, createdAt: true },
        },
      },
    }),
    db.referral.findUnique({
      where: { refereeId: session.user.id },
      include: {
        referrer: { select: { name: true } },
      },
    }),
    db.order.count({ where: { userId: session.user.id } }),
    db.loyaltyTransaction.aggregate({
      where: { userId: session.user.id, points: { gt: 0 } },
      _sum: { points: true },
    }),
    db.loyaltyTransaction.aggregate({
      where: { userId: session.user.id, points: { lt: 0 } },
      _sum: { points: true },
    }),
  ]);

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="bg-background min-h-[85vh] py-10 md:py-16 text-foreground">
      <div className="container mx-auto px-4 md:px-8 max-w-6xl">
        <RewardsClient
          user={{
            name: user.name,
            email: user.email,
            loyaltyPoints: user.loyaltyPoints,
          }}
          settings={{
            isActive: settings.isActive,
            earnPercent: settings.earnPercent,
            minRedeemPoints: settings.minRedeemPoints,
            maxRedeemPercent: settings.maxRedeemPercent,
            referralEnabled: settings.referralEnabled,
            referrerReward: settings.referrerReward,
            refereeReward: settings.refereeReward,
            referralMinOrder: settings.referralMinOrder,
            pointValue: POINT_VALUE_INR,
          }}
          referralCode={referralCode || ""}
          transactions={transactions.map((tx) => ({
            id: tx.id,
            type: tx.type,
            points: tx.points,
            balanceAfter: tx.balanceAfter,
            description: tx.description,
            date: format(new Date(tx.createdAt), "dd MMM yyyy, hh:mm a"),
          }))}
          referralsMade={referralsMade.map((ref) => ({
            id: ref.id,
            refereeName: ref.referee.name || "Shopora Member",
            status: ref.status,
            referrerReward: ref.referrerReward,
            refereeReward: ref.refereeReward,
            date: format(new Date(ref.createdAt), "dd MMM yyyy"),
            completedAt: ref.completedAt
              ? format(new Date(ref.completedAt), "dd MMM yyyy")
              : null,
          }))}
          referralReceived={
            referralReceived
              ? {
                  referrerName: referralReceived.referrer.name || "Shopora Member",
                  status: referralReceived.status,
                  refereeReward: referralReceived.refereeReward,
                  date: format(new Date(referralReceived.createdAt), "dd MMM yyyy"),
                  completedAt: referralReceived.completedAt
                    ? format(new Date(referralReceived.completedAt), "dd MMM yyyy")
                    : null,
                }
              : null
          }
          canApplyReferral={!referralReceived && orderCount === 0}
          stats={{
            lifetimeEarned: earnedAgg._sum.points || 0,
            lifetimeRedeemed: Math.abs(redeemedAgg._sum.points || 0),
            referralCount: referralsMade.filter((r) => r.status === "REWARDED").length,
            pendingReferralCount: referralsMade.filter((r) => r.status === "PENDING").length,
          }}
        />
      </div>
    </div>
  );
}
