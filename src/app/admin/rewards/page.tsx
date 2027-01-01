import { db } from "@/lib/db";
import { format } from "date-fns";
import { getLoyaltySettings } from "@/lib/loyalty";
import { RewardsManager } from "./rewards-manager";

export const metadata = {
  title: "Rewards & Referrals | Admin",
};

export default async function AdminRewardsPage() {
  const [
    settings,
    transactions,
    referrals,
    topCustomers,
    totalOutstandingAgg,
    totalEarnedAgg,
    totalRedeemedAgg,
    pendingReferralCount,
    rewardedReferralCount,
  ] = await Promise.all([
    getLoyaltySettings(),
    db.loyaltyTransaction.findMany({
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        user: { select: { name: true, email: true } },
        order: { select: { orderNumber: true } },
      },
    }),
    db.referral.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
      include: {
        referrer: { select: { name: true, email: true } },
        referee: { select: { name: true, email: true } },
      },
    }),
    db.user.findMany({
      where: { loyaltyPoints: { gt: 0 } },
      orderBy: { loyaltyPoints: "desc" },
      take: 15,
      select: {
        id: true,
        name: true,
        email: true,
        loyaltyPoints: true,
        referralCode: true,
      },
    }),
    db.user.aggregate({ _sum: { loyaltyPoints: true } }),
    db.loyaltyTransaction.aggregate({
      where: { points: { gt: 0 } },
      _sum: { points: true },
    }),
    db.loyaltyTransaction.aggregate({
      where: { points: { lt: 0 } },
      _sum: { points: true },
    }),
    db.referral.count({ where: { status: "PENDING" } }),
    db.referral.count({ where: { status: "REWARDED" } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Rewards &amp; Referrals</h1>
        <p className="text-muted-foreground mt-1">
          Configure loyalty points earnings and redemption rules, manage referral
          bonuses, and monitor customer reward activity.
        </p>
      </div>

      <RewardsManager
        settings={settings}
        stats={{
          totalOutstanding: totalOutstandingAgg._sum.loyaltyPoints || 0,
          totalEarned: totalEarnedAgg._sum.points || 0,
          totalRedeemed: Math.abs(totalRedeemedAgg._sum.points || 0),
          pendingReferralCount,
          rewardedReferralCount,
        }}
        transactions={transactions.map((tx) => ({
          id: tx.id,
          customerName: tx.user.name || "Customer",
          customerEmail: tx.user.email || "",
          type: tx.type,
          points: tx.points,
          balanceAfter: tx.balanceAfter,
          description: tx.description,
          orderNumber: tx.order?.orderNumber || null,
          date: format(new Date(tx.createdAt), "dd MMM yyyy, hh:mm a"),
        }))}
        referrals={referrals.map((ref) => ({
          id: ref.id,
          referrerName: ref.referrer.name || "Customer",
          referrerEmail: ref.referrer.email || "",
          refereeName: ref.referee.name || "Customer",
          refereeEmail: ref.referee.email || "",
          code: ref.code,
          status: ref.status,
          referrerReward: ref.referrerReward,
          refereeReward: ref.refereeReward,
          date: format(new Date(ref.createdAt), "dd MMM yyyy"),
        }))}
        topCustomers={topCustomers.map((c) => ({
          id: c.id,
          name: c.name || "Customer",
          email: c.email || "",
          loyaltyPoints: c.loyaltyPoints,
          referralCode: c.referralCode || "",
        }))}
      />
    </div>
  );
}
