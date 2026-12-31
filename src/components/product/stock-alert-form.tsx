"use client";

import { useState } from "react";
import {
  BellRing,
  Bell,
  Mail,
  MessageCircle,
  CheckCircle2,
  Loader2,
  XCircle,
  BadgePercent,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { createStockAlert } from "@/app/actions/stock-alerts";
import { toast } from "sonner";

interface AlertFormProps {
  productId: string;
  type: "BACK_IN_STOCK" | "PRICE_DROP";
  defaultEmail?: string;
  defaultPhone?: string;
  onSuccess?: () => void;
}

function AlertForm({
  productId,
  type,
  defaultEmail = "",
  defaultPhone = "",
  onSuccess,
}: AlertFormProps) {
  const [channel, setChannel] = useState<"EMAIL" | "WHATSAPP">("EMAIL");
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState(defaultPhone);
  const [loading, setLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage(null);

    try {
      const res = await createStockAlert({
        productId,
        type,
        channel,
        email,
        phone,
      });

      if (res.error) {
        setErrorMessage(res.error);
        toast.error(res.error);
        return;
      }

      setSuccessMessage(res.message || "You're on the list!");
      toast.success(res.message || "Alert saved");
      onSuccess?.();
    } catch (error) {
      console.error("Stock alert submit error:", error);
      setErrorMessage("Something went wrong. Please try again.");
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (successMessage) {
    return (
      <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
        <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-emerald-700 dark:text-emerald-400">
            Alert confirmed
          </p>
          <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
            {successMessage}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-background/80 border border-border p-1">
        <button
          type="button"
          onClick={() => {
            setChannel("EMAIL");
            setErrorMessage(null);
          }}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors",
            channel === "EMAIL"
              ? "bg-foreground text-background shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Mail className="h-3.5 w-3.5" />
          Email
        </button>
        <button
          type="button"
          onClick={() => {
            setChannel("WHATSAPP");
            setErrorMessage(null);
          }}
          className={cn(
            "flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium transition-colors",
            channel === "WHATSAPP"
              ? "bg-foreground text-background shadow-sm"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <MessageCircle className="h-3.5 w-3.5" />
          WhatsApp
        </button>
      </div>

      {channel === "EMAIL" ? (
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            aria-label="Email address for alert"
            className="h-11 rounded-lg bg-background"
          />
          <Button
            type="submit"
            disabled={loading || !email.trim()}
            className="h-11 px-5 rounded-lg bg-foreground text-background hover:bg-foreground/90 text-xs uppercase tracking-widest font-semibold shrink-0"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Bell className="h-3.5 w-3.5" />
                Notify Me
              </>
            )}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            type="tel"
            required
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder="+91 98765 43210"
            aria-label="WhatsApp number for alert"
            className="h-11 rounded-lg bg-background"
          />
          <Button
            type="submit"
            disabled={loading || !phone.trim()}
            className="h-11 px-5 rounded-lg bg-foreground text-background hover:bg-foreground/90 text-xs uppercase tracking-widest font-semibold shrink-0"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Bell className="h-3.5 w-3.5" />
                Notify Me
              </>
            )}
          </Button>
        </div>
      )}

      {errorMessage && (
        <p className="flex items-start gap-1.5 text-xs text-destructive">
          <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          {errorMessage}
        </p>
      )}

      <p className="text-[11px] text-muted-foreground">
        {type === "BACK_IN_STOCK"
          ? "We'll contact you once when this piece returns. No spam, ever."
          : "We'll only contact you if the price drops below today's price."}
      </p>
    </form>
  );
}

interface BackInStockNotifyProps {
  productId: string;
  defaultEmail?: string;
  defaultPhone?: string;
}

export function BackInStockNotify({
  productId,
  defaultEmail,
  defaultPhone,
}: BackInStockNotifyProps) {
  return (
    <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.05] p-4 space-y-3">
      <div className="flex items-start gap-3">
        <div className="h-9 w-9 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
          <BellRing className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
            Notify Me When Back in Stock
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">
            This piece is currently sold out. Leave your email or WhatsApp number
            and we&apos;ll reach out the moment it returns.
          </p>
        </div>
      </div>
      <AlertForm
        productId={productId}
        type="BACK_IN_STOCK"
        defaultEmail={defaultEmail}
        defaultPhone={defaultPhone}
      />
    </div>
  );
}

interface PriceDropAlertButtonProps {
  productId: string;
  currentPrice: number;
  defaultEmail?: string;
  defaultPhone?: string;
}

export function PriceDropAlertButton({
  productId,
  currentPrice,
  defaultEmail,
  defaultPhone,
}: PriceDropAlertButtonProps) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-xl border border-border bg-secondary/20 overflow-hidden">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-between gap-3 p-3.5 text-left hover:bg-secondary/40 transition-colors"
        >
          <span className="flex items-center gap-2.5">
            <BadgePercent className="h-4 w-4 text-brand shrink-0" />
            <span>
              <span className="block text-xs font-semibold text-foreground">
                Notify me if the price drops
              </span>
              <span className="block text-[11px] text-muted-foreground">
                Watching today&apos;s price of ₹{currentPrice.toLocaleString("en-IN")}
              </span>
            </span>
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-widest text-brand shrink-0">
            Set Alert
          </span>
        </button>
      ) : (
        <div className="p-4 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <BellRing className="h-4 w-4 text-brand shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
                  Price Drop Alert
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Get notified when this piece becomes more affordable.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close price drop alert form"
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <AlertForm
            productId={productId}
            type="PRICE_DROP"
            defaultEmail={defaultEmail}
            defaultPhone={defaultPhone}
          />
        </div>
      )}
    </div>
  );
}
