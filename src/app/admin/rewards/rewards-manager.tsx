"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Gift,
  Coins,
  Users,
  Settings,
  Loader2,
  Save,
  PlusCircle,
  CheckCircle2,
  Clock,
  XCircle,
  History,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  adjustUserPoints,
  cancelReferral,
  saveLoyaltySettings,
} from "./actions";

type SettingsData = {
  isActive: boolean;
  earnPercent: number;
  minRedeemPoints: number;
  maxRedeemPercent: number;
  referralEnabled: boolean;
  referrerReward: number;
  refereeReward: number;
  referralMinOrder: number;
};

type TxItem = {
  id: string;
  customerName: string;
  customerEmail: string;
  type: string;
  points: number;
  balanceAfter: number;
  description: string;
  orderNumber: string | null;
  date: string;
};

type ReferralItem = {
  id: string;
  referrerName: string;
  referrerEmail: string;
  refereeName: string;
  refereeEmail: string;
  code: string;
  status: string;
  referrerReward: number;
  refereeReward: number;
  date: string;
};

type CustomerItem = {
  id: string;
  name: string;
  email: string;
  loyaltyPoints: number;
  referralCode: string;
};

const TYPE_LABELS: Record<string, string> = {
  EARNED: "Order Reward",
  REDEEMED: "Redeemed",
  REFUNDED: "Refunded",
  REVERSED: "Reversed",
  REFERRAL_BONUS: "Referral Bonus",
  ADMIN_ADJUSTMENT: "Admin Adjustment",
};

export function RewardsManager({
  settings: initialSettings,
  stats,
  transactions,
  referrals,
  topCustomers,
}: {
  settings: SettingsData;
  stats: {
    totalOutstanding: number;
    totalEarned: number;
    totalRedeemed: number;
    pendingReferralCount: number;
    rewardedReferralCount: number;
  };
  transactions: TxItem[];
  referrals: ReferralItem[];
  topCustomers: CustomerItem[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [form, setForm] = useState({
    isActive: initialSettings.isActive,
    earnPercent: String(initialSettings.earnPercent),
    minRedeemPoints: String(initialSettings.minRedeemPoints),
    maxRedeemPercent: String(initialSettings.maxRedeemPercent),
    referralEnabled: initialSettings.referralEnabled,
    referrerReward: String(initialSettings.referrerReward),
    refereeReward: String(initialSettings.refereeReward),
    referralMinOrder: String(initialSettings.referralMinOrder),
  });
  const [adjustEmail, setAdjustEmail] = useState("");
  const [adjustPoints, setAdjustPoints] = useState("");
  const [adjustReason, setAdjustReason] = useState("");
  const [isAdjusting, setIsAdjusting] = useState(false);
  const [activeReferralId, setActiveReferralId] = useState<string | null>(null);
  const [txFilter, setTxFilter] = useState<string>("ALL");

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await saveLoyaltySettings({
        isActive: form.isActive,
        earnPercent: Number(form.earnPercent),
        minRedeemPoints: Number(form.minRedeemPoints),
        maxRedeemPercent: Number(form.maxRedeemPercent),
        referralEnabled: form.referralEnabled,
        referrerReward: Number(form.referrerReward),
        refereeReward: Number(form.refereeReward),
        referralMinOrder: Number(form.referralMinOrder),
      });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Reward settings saved.");
        router.refresh();
      }
    });
  }

  async function handleAdjustPoints(e: React.FormEvent) {
    e.preventDefault();
    setIsAdjusting(true);
    try {
      const result = await adjustUserPoints({
        email: adjustEmail,
        points: Number(adjustPoints),
        reason: adjustReason,
      });
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success(result.message || "Points adjusted.");
        setAdjustEmail("");
        setAdjustPoints("");
        setAdjustReason("");
        router.refresh();
      }
    } catch {
      toast.error("Could not adjust points right now.");
    } finally {
      setIsAdjusting(false);
    }
  }

  async function handleCancelReferral(id: string) {
    setActiveReferralId(id);
    try {
      const result = await cancelReferral(id);
      if (result.error) {
        toast.error(result.error);
      } else {
        toast.success("Referral cancelled.");
        router.refresh();
      }
    } catch {
      toast.error("Could not cancel referral.");
    } finally {
      setActiveReferralId(null);
    }
  }

  const filteredTransactions =
    txFilter === "ALL"
      ? transactions
      : transactions.filter((tx) => tx.type === txFilter);

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-medium text-muted-foreground">
            <Gift className="h-3.5 w-3.5 text-brand" /> Outstanding Points
          </div>
          <p className="text-2xl font-semibold mt-2">
            {stats.totalOutstanding.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Worth ₹{stats.totalOutstanding.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-medium text-muted-foreground">
            <Coins className="h-3.5 w-3.5 text-brand" /> Lifetime Issued
          </div>
          <p className="text-2xl font-semibold mt-2">
            {stats.totalEarned.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">All credits</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-medium text-muted-foreground">
            <Coins className="h-3.5 w-3.5 text-brand" /> Lifetime Redeemed
          </div>
          <p className="text-2xl font-semibold mt-2">
            {stats.totalRedeemed.toLocaleString("en-IN")}
          </p>
          <p className="text-[11px] text-muted-foreground mt-1">Used at checkout</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-medium text-muted-foreground">
            <Users className="h-3.5 w-3.5 text-brand" /> Rewarded Referrals
          </div>
          <p className="text-2xl font-semibold mt-2">{stats.rewardedReferralCount}</p>
          <p className="text-[11px] text-muted-foreground mt-1">Completed signups</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wider font-medium text-muted-foreground">
            <Clock className="h-3.5 w-3.5 text-brand" /> Pending Referrals
          </div>
          <p className="text-2xl font-semibold mt-2">{stats.pendingReferralCount}</p>
          <p className="text-[11px] text-muted-foreground mt-1">Awaiting first order</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Program settings */}
        <div className="lg:col-span-2 rounded-2xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-1">
            <Settings className="h-4.5 w-4.5 text-brand" /> Program Settings
          </h2>
          <p className="text-xs text-muted-foreground mb-5">
            Changes apply to new redemptions and orders delivered from now on.
            1 point = ₹1.
          </p>

          <form onSubmit={handleSaveSettings} className="space-y-5">
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="h-4 w-4 rounded border-input accent-brand"
                />
                Loyalty program active
              </label>
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={form.referralEnabled}
                  onChange={(e) =>
                    setForm({ ...form, referralEnabled: e.target.checked })
                  }
                  className="h-4 w-4 rounded border-input accent-brand"
                />
                Referral program active
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="earnPercent">Earn Rate (% of order)</Label>
                <Input
                  id="earnPercent"
                  type="number"
                  step="0.1"
                  min="0"
                  max="50"
                  value={form.earnPercent}
                  onChange={(e) => setForm({ ...form, earnPercent: e.target.value })}
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  e.g. 2 → ₹2,000 order earns 40 pts
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="minRedeemPoints">Minimum Redeem Points</Label>
                <Input
                  id="minRedeemPoints"
                  type="number"
                  min="1"
                  max="100000"
                  value={form.minRedeemPoints}
                  onChange={(e) =>
                    setForm({ ...form, minRedeemPoints: e.target.value })
                  }
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Smallest redemption allowed
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="maxRedeemPercent">Max Redeem (% of order)</Label>
                <Input
                  id="maxRedeemPercent"
                  type="number"
                  step="0.5"
                  min="1"
                  max="100"
                  value={form.maxRedeemPercent}
                  onChange={(e) =>
                    setForm({ ...form, maxRedeemPercent: e.target.value })
                  }
                  required
                />
                <p className="text-[11px] text-muted-foreground">
                  Cap points discount per order
                </p>
              </div>
            </div>

            <div className="pt-4 border-t border-border/60">
              <h3 className="text-sm font-semibold flex items-center gap-2 mb-4">
                <Users className="h-4 w-4 text-brand" /> Referral Rewards
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="referrerReward">Referrer Bonus (pts)</Label>
                  <Input
                    id="referrerReward"
                    type="number"
                    min="0"
                    max="100000"
                    value={form.referrerReward}
                    onChange={(e) =>
                      setForm({ ...form, referrerReward: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="refereeReward">New Customer Bonus (pts)</Label>
                  <Input
                    id="refereeReward"
                    type="number"
                    min="0"
                    max="100000"
                    value={form.refereeReward}
                    onChange={(e) =>
                      setForm({ ...form, refereeReward: e.target.value })
                    }
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="referralMinOrder">Min Qualifying Order (₹)</Label>
                  <Input
                    id="referralMinOrder"
                    type="number"
                    min="0"
                    max="10000000"
                    value={form.referralMinOrder}
                    onChange={(e) =>
                      setForm({ ...form, referralMinOrder: e.target.value })
                    }
                    required
                  />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground mt-3">
                Referral bonuses unlock automatically when the referred friend&apos;s
                first order of at least the qualifying amount is marked delivered.
              </p>
            </div>

            <Button type="submit" disabled={isPending} className="gap-2">
              {isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Settings
            </Button>
          </form>
        </div>

        {/* Manual adjustment + Top customers */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-lg font-semibold flex items-center gap-2 mb-1">
              <PlusCircle className="h-4.5 w-4.5 text-brand" /> Adjust Customer Points
            </h2>
            <p className="text-xs text-muted-foreground mb-4">
              Credit a goodwill bonus or deduct points manually. Use a negative
              number to deduct.
            </p>
            <form onSubmit={handleAdjustPoints} className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="adjustEmail">Customer Email</Label>
                <Input
                  id="adjustEmail"
                  type="email"
                  placeholder="customer@example.com"
                  value={adjustEmail}
                  onChange={(e) => setAdjustEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adjustPoints">Points (+/−)</Label>
                <Input
                  id="adjustPoints"
                  type="number"
                  placeholder="e.g. 50 or -25"
                  value={adjustPoints}
                  onChange={(e) => setAdjustPoints(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="adjustReason">Reason</Label>
                <Input
                  id="adjustReason"
                  type="text"
                  placeholder="e.g. Goodwill for delayed delivery"
                  maxLength={180}
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  required
                />
              </div>
              <Button
                type="submit"
                variant="outline"
                disabled={isAdjusting}
                className="w-full gap-2"
              >
                {isAdjusting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Coins className="h-4 w-4" />
                )}
                Apply Adjustment
              </Button>
            </form>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Gift className="h-4 w-4 text-brand" /> Top Reward Balances
              </h3>
              <span className="text-[11px] text-muted-foreground">
                Top {topCustomers.length}
              </span>
            </div>
            {topCustomers.length === 0 ? (
              <p className="p-5 text-xs text-muted-foreground text-center">
                No customers have reward points yet.
              </p>
            ) : (
              <div className="divide-y divide-border/60 max-h-80 overflow-y-auto">
                {topCustomers.map((customer) => (
                  <div
                    key={customer.id}
                    className="flex items-center justify-between gap-3 px-5 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{customer.name}</p>
                      <p className="text-[11px] text-muted-foreground truncate">
                        {customer.email}
                        {customer.referralCode ? ` • ${customer.referralCode}` : ""}
                      </p>
                    </div>
                    <span className="text-sm font-semibold text-brand shrink-0">
                      {customer.loyaltyPoints.toLocaleString("en-IN")} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Transactions */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <History className="h-4 w-4 text-brand" /> Recent Points Activity
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {["ALL", "EARNED", "REDEEMED", "REFERRAL_BONUS", "ADMIN_ADJUSTMENT", "REFUNDED", "REVERSED"].map(
              (type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setTxFilter(type)}
                  className={cn(
                    "px-2.5 py-1 rounded-full text-[10px] uppercase tracking-wider font-semibold border transition-colors",
                    txFilter === type
                      ? "bg-brand/10 text-brand border-brand/30"
                      : "text-muted-foreground border-border hover:bg-secondary/60"
                  )}
                >
                  {type === "ALL" ? "All" : TYPE_LABELS[type] || type}
                </button>
              )
            )}
          </div>
        </div>

        {filteredTransactions.length === 0 ? (
          <p className="p-8 text-xs text-muted-foreground text-center">
            No loyalty transactions found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/60 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Description</th>
                  <th className="px-4 py-3 font-semibold text-right">Points</th>
                  <th className="px-4 py-3 font-semibold text-right">Balance</th>
                  <th className="px-5 py-3 font-semibold text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-secondary/30">
                    <td className="px-5 py-3">
                      <p className="font-medium">{tx.customerName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {tx.customerEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-[9px] uppercase tracking-wider font-semibold border bg-secondary/60 border-border">
                        {TYPE_LABELS[tx.type] || tx.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="text-muted-foreground leading-relaxed">
                        {tx.description}
                      </p>
                    </td>
                    <td
                      className={cn(
                        "px-4 py-3 text-right font-semibold whitespace-nowrap",
                        tx.points > 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : tx.points < 0
                          ? "text-destructive"
                          : "text-muted-foreground"
                      )}
                    >
                      {tx.points > 0 ? "+" : ""}
                      {tx.points.toLocaleString("en-IN")}
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground whitespace-nowrap">
                      {tx.balanceAfter.toLocaleString("en-IN")}
                    </td>
                    <td className="px-5 py-3 text-right text-muted-foreground whitespace-nowrap">
                      {tx.date}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Referrals */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden">
        <div className="px-5 py-4 border-b border-border/60">
          <h3 className="text-sm font-semibold flex items-center gap-2">
            <Users className="h-4 w-4 text-brand" /> Referral Activity
          </h3>
        </div>
        {referrals.length === 0 ? (
          <p className="p-8 text-xs text-muted-foreground text-center">
            No referrals yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/60 text-left text-[10px] uppercase tracking-wider text-muted-foreground">
                  <th className="px-5 py-3 font-semibold">Referrer</th>
                  <th className="px-4 py-3 font-semibold">Referred Friend</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Rewards</th>
                  <th className="px-5 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {referrals.map((ref) => (
                  <tr key={ref.id} className="hover:bg-secondary/30">
                    <td className="px-5 py-3">
                      <p className="font-medium">{ref.referrerName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {ref.referrerEmail}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{ref.refereeName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {ref.refereeEmail} • Joined {ref.date}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold tracking-wider text-brand">
                      {ref.code}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] uppercase tracking-wider font-semibold border",
                          ref.status === "REWARDED"
                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                            : ref.status === "CANCELLED"
                            ? "bg-destructive/10 text-destructive border-destructive/20"
                            : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                        )}
                      >
                        {ref.status === "REWARDED" ? (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        ) : ref.status === "CANCELLED" ? (
                          <XCircle className="h-2.5 w-2.5" />
                        ) : (
                          <Clock className="h-2.5 w-2.5" />
                        )}
                        {ref.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {ref.status === "REWARDED" ? (
                        <>
                          <p className="font-semibold text-emerald-600 dark:text-emerald-400">
                            +{ref.referrerReward} / +{ref.refereeReward} pts
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            referrer / friend
                          </p>
                        </>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {ref.status === "PENDING" ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={activeReferralId === ref.id}
                          onClick={() => handleCancelReferral(ref.id)}
                          className="h-7 text-[11px] gap-1.5"
                        >
                          {activeReferralId === ref.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <X className="h-3 w-3" />
                          )}
                          Cancel
                        </Button>
                      ) : (
                        <span className="text-[11px] text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
