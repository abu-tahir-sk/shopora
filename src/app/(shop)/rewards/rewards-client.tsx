"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  Gift,
  Coins,
  Copy,
  Check,
  Share2,
  Users,
  Sparkles,
  Loader2,
  Clock,
  CheckCircle2,
  ArrowDownLeft,
  ArrowUpRight,
  History,
  UserPlus,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { applyReferralCodeAction } from "@/app/actions/loyalty";

interface RewardTransaction {
  id: string;
  type: string;
  points: number;
  balanceAfter: number;
  description: string;
  date: string;
}

interface ReferralItem {
  id: string;
  refereeName: string;
  status: string;
  referrerReward: number;
  refereeReward: number;
  date: string;
  completedAt: string | null;
}

interface RewardsClientProps {
  user: {
    name: string | null;
    email: string | null;
    loyaltyPoints: number;
  };
  settings: {
    isActive: boolean;
    earnPercent: number;
    minRedeemPoints: number;
    maxRedeemPercent: number;
    referralEnabled: boolean;
    referrerReward: number;
    refereeReward: number;
    referralMinOrder: number;
    pointValue: number;
  };
  referralCode: string;
  transactions: RewardTransaction[];
  referralsMade: ReferralItem[];
  referralReceived: {
    referrerName: string;
    status: string;
    refereeReward: number;
    date: string;
    completedAt: string | null;
  } | null;
  canApplyReferral: boolean;
  stats: {
    lifetimeEarned: number;
    lifetimeRedeemed: number;
    referralCount: number;
    pendingReferralCount: number;
  };
}

const TYPE_META: Record<
  string,
  { label: string; badge: string; icon: typeof Gift }
> = {
  EARNED: {
    label: "Order Reward",
    badge: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
    icon: Gift,
  },
  REDEEMED: {
    label: "Redeemed",
    badge: "bg-brand/10 text-brand border-brand/20",
    icon: ArrowUpRight,
  },
  REFUNDED: {
    label: "Points Refunded",
    badge: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border-sky-500/20",
    icon: ArrowDownLeft,
  },
  REVERSED: {
    label: "Points Reversed",
    badge: "bg-destructive/10 text-destructive border-destructive/20",
    icon: ArrowUpRight,
  },
  REFERRAL_BONUS: {
    label: "Referral Bonus",
    badge: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
    icon: Users,
  },
  ADMIN_ADJUSTMENT: {
    label: "Adjustment",
    badge: "bg-secondary text-foreground border-border",
    icon: Coins,
  },
};

export function RewardsClient({
  user,
  settings,
  referralCode,
  transactions,
  referralsMade,
  referralReceived,
  canApplyReferral,
  stats,
}: RewardsClientProps) {
  const router = useRouter();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [referralInput, setReferralInput] = useState("");
  const [isApplying, setIsApplying] = useState(false);

  const appOrigin = (process.env.NEXT_PUBLIC_APP_URL || "").replace(/\/$/, "");
  const referralLink = referralCode
    ? `${appOrigin}/register?ref=${referralCode}`
    : "";

  async function copyText(text: string, field: string, label: string) {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success(`${label} copied!`);
      setTimeout(() => {
        setCopiedField((current) => (current === field ? null : current));
      }, 2000);
    } catch {
      toast.error("Could not copy. Please copy manually.");
    }
  }

  const whatsappShareUrl = referralLink
    ? `https://wa.me/?text=${encodeURIComponent(
        `Hey! I shop with Shopora. Use my referral code ${referralCode} when you sign up and we both earn bonus reward points on your first order: ${referralLink}`
      )}`
    : "";

  async function handleApplyReferral(e: React.FormEvent) {
    e.preventDefault();
    if (!referralInput.trim()) {
      toast.error("Please enter a referral code.");
      return;
    }

    setIsApplying(true);
    try {
      const res = await applyReferralCodeAction(referralInput);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Referral code applied! Rewards unlock after your first delivered order.");
        setReferralInput("");
        router.refresh();
      }
    } catch {
      toast.error("Something went wrong. Please try again.");
    } finally {
      setIsApplying(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* Breadcrumb + heading */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <Link
            href="/profile"
            className="text-xs uppercase tracking-wider font-medium text-muted-foreground hover:text-foreground flex items-center mb-3 transition-colors"
          >
            <ChevronLeft className="h-4 w-4 mr-1" />
            Back to Profile
          </Link>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-brand/10 text-brand">
              <Gift className="h-5 w-5" />
            </div>
            <h1 className="text-2xl md:text-3xl font-light tracking-tight">
              Shopora Rewards
            </h1>
          </div>
          <p className="text-xs md:text-sm text-muted-foreground mt-2 max-w-2xl">
            Earn points on every delivered order, redeem them at checkout, and invite
            friends to earn bonus rewards together.
          </p>
        </div>
      </div>

      {/* Program inactive notice */}
      {!settings.isActive && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-700 dark:text-amber-400">
          Reward points are temporarily paused. Your existing balance of{" "}
          {user.loyaltyPoints.toLocaleString("en-IN")} points is safe and will be
          available once the program resumes.
        </div>
      )}

      {/* Hero stats */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-brand/10 via-card to-secondary/30 p-6 md:p-8 shadow-sm">
        <div className="absolute top-0 right-0 w-72 h-72 bg-brand/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
          <div className="md:col-span-2 space-y-2">
            <span className="text-[11px] uppercase tracking-widest font-semibold text-brand">
              Your Reward Balance
            </span>
            <div className="flex items-baseline gap-3">
              <span className="text-4xl md:text-5xl font-light tracking-tight">
                {user.loyaltyPoints.toLocaleString("en-IN")}
              </span>
              <span className="text-sm text-muted-foreground">points</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Worth{" "}
              <span className="font-semibold text-foreground">
                ₹
                {(user.loyaltyPoints * settings.pointValue).toLocaleString("en-IN")}
              </span>{" "}
              at checkout • 1 point = ₹{settings.pointValue}
            </p>
            {user.loyaltyPoints < settings.minRedeemPoints && settings.isActive && (
              <p className="text-[11px] text-muted-foreground">
                {settings.minRedeemPoints - user.loyaltyPoints} more points needed to
                unlock redemption (minimum {settings.minRedeemPoints} points).
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-2 gap-4 md:col-span-2">
            <div className="rounded-xl border border-border/70 bg-background/60 p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                <Sparkles className="h-3.5 w-3.5 text-brand" /> Lifetime Earned
              </div>
              <p className="text-xl font-semibold mt-1.5">
                {stats.lifetimeEarned.toLocaleString("en-IN")} pts
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/60 p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                <ArrowUpRight className="h-3.5 w-3.5 text-brand" /> Redeemed
              </div>
              <p className="text-xl font-semibold mt-1.5">
                {stats.lifetimeRedeemed.toLocaleString("en-IN")} pts
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/60 p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                <Users className="h-3.5 w-3.5 text-brand" /> Friends Referred
              </div>
              <p className="text-xl font-semibold mt-1.5">
                {stats.referralCount}
              </p>
            </div>
            <div className="rounded-xl border border-border/70 bg-background/60 p-4">
              <div className="flex items-center gap-2 text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                <Clock className="h-3.5 w-3.5 text-brand" /> Pending Rewards
              </div>
              <p className="text-xl font-semibold mt-1.5">
                {stats.pendingReferralCount}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* How it works */}
      {settings.isActive && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold mb-2">
              <Gift className="h-4 w-4 text-brand" /> Earn {settings.earnPercent}% Back
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Get {settings.earnPercent}% of your delivered order value back as reward
              points. Points are credited automatically once your order is marked
              delivered.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold mb-2">
              <Coins className="h-4 w-4 text-brand" /> Redeem at Checkout
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Use a minimum of {settings.minRedeemPoints} points (up to{" "}
              {settings.maxRedeemPercent}% of your order) to instantly reduce your
              payable amount. 1 point = ₹{settings.pointValue}.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-semibold mb-2">
              <Users className="h-4 w-4 text-brand" /> Refer &amp; Earn
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Invite friends: you earn{" "}
              <strong className="text-foreground">{settings.referrerReward} points</strong>{" "}
              and they get{" "}
              <strong className="text-foreground">{settings.refereeReward} points</strong>{" "}
              after their first delivered order of ₹
              {settings.referralMinOrder.toLocaleString("en-IN")}+.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Points history */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-light tracking-tight flex items-center gap-2">
                <History className="h-5 w-5 text-brand" /> Points Activity
              </h2>
              <p className="text-xs text-muted-foreground mt-1">
                Your latest reward earnings, redemptions, and bonuses.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            {transactions.length === 0 ? (
              <div className="p-10 text-center flex flex-col items-center">
                <Coins className="h-12 w-12 text-muted-foreground/30 mb-3" />
                <h3 className="text-base font-medium">No reward activity yet</h3>
                <p className="text-xs text-muted-foreground mt-1 mb-5 max-w-sm">
                  Place your first order to start earning reward points on every
                  delivery.
                </p>
                <Button asChild size="sm" className="rounded-full px-6 text-xs uppercase tracking-widest">
                  <Link href="/products">Start Shopping</Link>
                </Button>
              </div>
            ) : (
              <div className="divide-y divide-border/60">
                {transactions.map((tx) => {
                  const meta = TYPE_META[tx.type] || TYPE_META.ADMIN_ADJUSTMENT;
                  const Icon = meta.icon;
                  const positive = tx.points > 0;
                  return (
                    <div
                      key={tx.id}
                      className="flex items-start gap-3.5 px-5 py-4 hover:bg-secondary/30 transition-colors"
                    >
                      <div
                        className={cn(
                          "mt-0.5 h-9 w-9 rounded-lg border flex items-center justify-center shrink-0",
                          meta.badge
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{meta.label}</span>
                          <span
                            className={cn(
                              "px-2 py-0.5 rounded-full text-[9px] uppercase tracking-wider font-semibold border",
                              meta.badge
                            )}
                          >
                            {tx.type.replace(/_/g, " ")}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                          {tx.description}
                        </p>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {tx.date} • Balance after: {tx.balanceAfter.toLocaleString("en-IN")} pts
                        </p>
                      </div>
                      <div
                        className={cn(
                          "text-sm font-semibold shrink-0",
                          positive
                            ? "text-emerald-600 dark:text-emerald-400"
                            : tx.points < 0
                            ? "text-destructive"
                            : "text-muted-foreground"
                        )}
                      >
                        {positive ? "+" : ""}
                        {tx.points.toLocaleString("en-IN")} pts
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Referral program */}
        <div className="space-y-6">
          <div className="rounded-2xl border border-border bg-card p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                <UserPlus className="h-4.5 w-4.5 text-brand" /> Refer a Friend
              </h2>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                {settings.referralEnabled
                  ? `Share your code. You get ${settings.referrerReward} points and your friend gets ${settings.refereeReward} points after their first delivered order of ₹${settings.referralMinOrder.toLocaleString("en-IN")}+.`
                  : "The referral program is currently paused."}
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] uppercase tracking-wider font-medium text-muted-foreground">
                Your Referral Code
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-11 rounded-lg border border-dashed border-brand/40 bg-brand/5 flex items-center justify-center font-mono font-semibold text-base tracking-widest text-brand">
                  {referralCode || "—"}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={!referralCode}
                  onClick={() => copyText(referralCode, "code", "Referral code")}
                  className="h-11 w-11 shrink-0"
                  title="Copy referral code"
                >
                  {copiedField === "code" ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] uppercase tracking-wider font-medium text-muted-foreground">
                Your Referral Link
              </label>
              <div className="flex items-center gap-2">
                <div className="flex-1 h-10 rounded-lg border border-border bg-background px-3 flex items-center overflow-hidden">
                  <span className="text-[11px] text-muted-foreground truncate font-mono">
                    {referralLink || "Generating link..."}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={!referralLink}
                  onClick={() => copyText(referralLink, "link", "Referral link")}
                  className="h-10 w-10 shrink-0"
                  title="Copy referral link"
                >
                  {copiedField === "link" ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </Button>
              </div>
              <div className="flex gap-2 pt-1">
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="flex-1 rounded-full text-xs gap-1.5"
                >
                  <a
                    href={whatsappShareUrl || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!referralLink}
                  onClick={() => copyText(referralLink, "link", "Referral link")}
                  className="flex-1 rounded-full text-xs gap-1.5"
                >
                  <Share2 className="h-3.5 w-3.5" /> Copy Link
                </Button>
              </div>
            </div>

            {/* Referral status for the logged-in user */}
            {referralReceived && (
              <div className="rounded-xl border border-border/70 bg-secondary/30 p-4 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">Referred by {referralReceived.referrerName}</span>
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[9px] uppercase tracking-wider font-semibold border",
                      referralReceived.status === "REWARDED"
                        ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                        : referralReceived.status === "CANCELLED"
                        ? "bg-destructive/10 text-destructive border-destructive/20"
                        : "bg-amber-500/10 text-amber-600 border-amber-500/20"
                    )}
                  >
                    {referralReceived.status}
                  </span>
                </div>
                {referralReceived.status === "REWARDED" ? (
                  <p className="text-muted-foreground leading-relaxed">
                    You earned{" "}
                    <strong className="text-foreground">
                      {referralReceived.refereeReward} bonus points
                    </strong>{" "}
                    on {referralReceived.completedAt}.
                  </p>
                ) : referralReceived.status === "PENDING" ? (
                  <p className="text-muted-foreground leading-relaxed">
                    Complete your first delivered order of ₹
                    {settings.referralMinOrder.toLocaleString("en-IN")}+ to unlock{" "}
                    {settings.refereeReward} bonus points.
                  </p>
                ) : (
                  <p className="text-muted-foreground">This referral is no longer active.</p>
                )}
              </div>
            )}

            {/* Apply a referral code */}
            {canApplyReferral && settings.referralEnabled && settings.isActive && (
              <form
                onSubmit={handleApplyReferral}
                className="rounded-xl border border-border/70 bg-secondary/20 p-4 space-y-2.5"
              >
                <p className="text-xs font-semibold">Have a friend&apos;s referral code?</p>
                <div className="flex gap-2">
                  <Input
                    value={referralInput}
                    onChange={(e) =>
                      setReferralInput(
                        e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                      )
                    }
                    placeholder="Enter code"
                    className="h-9 text-xs uppercase tracking-wider font-mono"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isApplying || !referralInput.trim()}
                    className="h-9 text-xs rounded-lg shrink-0"
                  >
                    {isApplying ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      "Apply"
                    )}
                  </Button>
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Codes can only be applied before placing your first order.
                </p>
              </form>
            )}
          </div>

          {/* Referred friends list */}
          <div className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border/60 flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <Users className="h-4 w-4 text-brand" /> Friends You Referred
              </h3>
              <span className="text-[11px] text-muted-foreground">
                {referralsMade.length} total
              </span>
            </div>
            {referralsMade.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted-foreground">
                No referrals yet. Share your code to start earning bonus points!
              </div>
            ) : (
              <div className="divide-y divide-border/60 max-h-80 overflow-y-auto">
                {referralsMade.map((ref) => (
                  <div key={ref.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{ref.refereeName}</p>
                      <p className="text-[11px] text-muted-foreground">
                        Joined {ref.date}
                        {ref.completedAt ? ` • Rewarded ${ref.completedAt}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-full text-[9px] uppercase tracking-wider font-semibold border",
                          ref.status === "REWARDED"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20"
                            : ref.status === "CANCELLED"
                            ? "bg-destructive/10 text-destructive border-destructive/20"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20"
                        )}
                      >
                        {ref.status === "REWARDED" ? (
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-2.5 w-2.5" /> Rewarded
                          </span>
                        ) : (
                          ref.status
                        )}
                      </span>
                      {ref.status === "REWARDED" && (
                        <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                          +{ref.referrerReward} pts
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
