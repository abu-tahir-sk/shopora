"use client";

import { useEffect, useState } from "react";
import {
  MapPin,
  Truck,
  Banknote,
  Wrench,
  CheckCircle2,
  XCircle,
  Loader2,
  ShieldCheck,
  CalendarDays,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { checkDeliveryAction } from "@/app/actions/delivery";
import { normalizePincode, type DeliveryCheckResult } from "@/lib/delivery";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { toast } from "sonner";

const PINCODE_STORAGE_KEY = "shopora-delivery-pincode";

interface PincodeCheckerProps {
  productId: string;
  className?: string;
}

export function PincodeChecker({ productId, className }: PincodeCheckerProps) {
  const [pincode, setPincode] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<DeliveryCheckResult | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(PINCODE_STORAGE_KEY);
      if (saved) setPincode(normalizePincode(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleCheck = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = normalizePincode(pincode);
    if (clean.length !== 6) {
      toast.error("Please enter a valid 6-digit pincode.");
      return;
    }

    setLoading(true);
    try {
      const res = await checkDeliveryAction(clean, productId);
      setResult(res);
      try {
        window.localStorage.setItem(PINCODE_STORAGE_KEY, clean);
      } catch {
        // ignore
      }
    } catch (error) {
      console.error("Pincode check failed:", error);
      toast.error("Could not check delivery right now. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const locationLabel = result
    ? [result.city, result.state].filter(Boolean).join(", ")
    : "";

  return (
    <div
      className={cn(
        "rounded-xl border border-border bg-secondary/20 p-4 space-y-3",
        className
      )}
    >
      <div className="flex items-center gap-2">
        <div className="h-8 w-8 rounded-lg bg-brand/10 text-brand flex items-center justify-center shrink-0">
          <MapPin className="h-4 w-4" />
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-foreground">
            Delivery &amp; Assembly Check
          </p>
          <p className="text-[11px] text-muted-foreground">
            Enter your pincode to check delivery date, COD &amp; free installation.
          </p>
        </div>
      </div>

      <form onSubmit={handleCheck} className="flex items-center gap-2">
        <div className="relative flex-1">
          <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            inputMode="numeric"
            autoComplete="postal-code"
            pattern="[0-9]*"
            maxLength={6}
            value={pincode}
            onChange={(e) => {
              setPincode(normalizePincode(e.target.value));
              if (result) setResult(null);
            }}
            placeholder="Enter 6-digit pincode"
            aria-label="Delivery pincode"
            className="w-full h-11 rounded-lg border border-input bg-background pl-9 pr-3 text-sm tracking-[0.18em] font-medium placeholder:tracking-normal placeholder:font-normal placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:border-brand/60"
          />
        </div>
        <Button
          type="submit"
          disabled={loading || pincode.length !== 6}
          className="h-11 px-5 rounded-lg bg-foreground text-background hover:bg-foreground/90 text-xs uppercase tracking-widest font-semibold shrink-0"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Check"}
        </Button>
      </form>

      {result && (
        <div
          className={cn(
            "rounded-xl border p-4 space-y-3 animate-in fade-in slide-in-from-top-1 duration-200",
            result.serviceable
              ? "bg-emerald-500/[0.06] border-emerald-500/25"
              : "bg-destructive/[0.05] border-destructive/25"
          )}
        >
          <div className="flex items-start gap-3">
            {result.serviceable ? (
              <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm font-semibold",
                  result.serviceable
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-destructive"
                )}
              >
                {result.serviceable
                  ? "Delivery is available at your pincode"
                  : result.validFormat
                  ? "Delivery is not available at this pincode"
                  : "Invalid pincode"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                {result.serviceable && locationLabel
                  ? `Delivering to ${locationLabel} (${result.pincode}) · ${result.zone}`
                  : result.message}
              </p>
            </div>
          </div>

          {result.serviceable && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="flex items-start gap-2.5 rounded-lg bg-background/80 border border-border/70 p-3">
                <CalendarDays className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                    Estimated Delivery
                  </p>
                  <p className="text-sm font-semibold text-foreground">
                    {result.deliveryEstimate}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Expected {result.estimatedFromLabel}
                    {result.estimatedToLabel !== result.estimatedFromLabel
                      ? ` – ${result.estimatedToLabel}`
                      : ""}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg bg-background/80 border border-border/70 p-3">
                <Banknote className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                    Cash on Delivery
                  </p>
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      result.codAvailable
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-amber-700 dark:text-amber-400"
                    )}
                  >
                    {result.codAvailable ? "Available" : "Prepaid only"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {result.codAvailable
                      ? "Pay in cash when it arrives"
                      : "Online payment required for this area"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg bg-background/80 border border-border/70 p-3 sm:col-span-2">
                <Wrench className="h-4 w-4 text-brand shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium">
                    Installation &amp; Assembly
                  </p>
                  <p
                    className={cn(
                      "text-sm font-semibold",
                      result.assemblyStatus === "FREE"
                        ? "text-emerald-700 dark:text-emerald-400"
                        : result.assemblyStatus === "NOT_REQUIRED"
                        ? "text-foreground"
                        : "text-amber-700 dark:text-amber-400"
                    )}
                  >
                    {result.assemblyLabel}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {result.assemblyStatus === "FREE"
                      ? "Our team will unpack, assemble and place it in your room of choice."
                      : result.assemblyStatus === "UNAVAILABLE"
                      ? "Our concierge team will guide you on installation options."
                      : "This piece is ready to use straight out of the box."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {result.serviceable && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" />
              <span>7-day easy returns · Transit insured · White-glove delivery</span>
            </div>
          )}

          {!result.serviceable && (
            <a
              href={getWhatsAppUrl(
                `Hi Shopora! I'd like to check delivery availability for pincode ${result.pincode}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              <Truck className="h-3.5 w-3.5" />
              Ask us on WhatsApp about this pincode
            </a>
          )}
        </div>
      )}
    </div>
  );
}
