"use client";

import { useMemo, useState } from "react";
import { CreditCard, Landmark, Sparkles, ShieldCheck, ChevronDown } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { WhatsAppIcon } from "@/components/whatsapp/whatsapp-widget";

export const EMI_TENURES = [3, 6, 9, 12] as const;

interface BankOffer {
  id: string;
  name: string;
  short: string;
  color: string;
  minAmount: number;
  tenures: readonly number[];
}

const BANKS: BankOffer[] = [
  {
    id: "hdfc",
    name: "HDFC Bank",
    short: "HDFC",
    color: "#004C8F",
    minAmount: 5000,
    tenures: [3, 6, 9, 12],
  },
  {
    id: "icici",
    name: "ICICI Bank",
    short: "ICICI",
    color: "#F58220",
    minAmount: 5000,
    tenures: [3, 6, 9, 12],
  },
  {
    id: "axis",
    name: "Axis Bank",
    short: "Axis",
    color: "#97144D",
    minAmount: 3000,
    tenures: [3, 6, 9, 12],
  },
  {
    id: "sbi",
    name: "State Bank of India",
    short: "SBI",
    color: "#22409A",
    minAmount: 5000,
    tenures: [3, 6, 9, 12],
  },
  {
    id: "kotak",
    name: "Kotak Mahindra Bank",
    short: "Kotak",
    color: "#ED1C24",
    minAmount: 5000,
    tenures: [3, 6, 9, 12],
  },
  {
    id: "bajaj",
    name: "Bajaj Finserv",
    short: "Bajaj",
    color: "#0B6FB8",
    minAmount: 10000,
    tenures: [3, 6, 9, 12],
  },
];

interface EmiCalculatorProps {
  price: number;
  productName?: string;
}

export function EmiCalculator({ price, productName }: EmiCalculatorProps) {
  const [open, setOpen] = useState(false);
  const [tenure, setTenure] = useState<number>(6);

  const eligibleBanks = useMemo(
    () => BANKS.filter((bank) => price >= bank.minAmount && bank.tenures.includes(tenure)),
    [price, tenure]
  );

  const monthly = Math.round(price / tenure);
  const lowestMonthly = Math.round(price / 12);
  const formattedPrice = price.toLocaleString("en-IN");
  const formattedMonthly = monthly.toLocaleString("en-IN");

  if (price < 3000) return null;

  const whatsappMessage = `Hi Shopora! I'd like to know more about No-Cost EMI options for ${
    productName ? `"${productName}" ` : ""
  }(₹${formattedPrice}).`;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-left rounded-xl border border-border/80 bg-secondary/30 hover:border-brand/50 hover:bg-brand/[0.04] px-3 py-2 transition-all"
      >
        <CreditCard className="h-4 w-4 text-brand shrink-0" />
        <span className="text-xs text-muted-foreground">
          No Cost EMI starts at{" "}
          <strong className="text-foreground font-semibold">
            ₹{lowestMonthly.toLocaleString("en-IN")}/month
          </strong>
        </span>
        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-brand uppercase tracking-wider">
          View plans
          <ChevronDown className="h-3 w-3 transition-transform group-hover:translate-y-0.5" />
        </span>
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 gap-0 overflow-hidden max-h-[90vh] overflow-y-auto custom-scrollbar">
          <DialogHeader className="p-5 pb-4 border-b border-border bg-secondary/30 space-y-1.5 text-left">
            <div className="flex items-center gap-2">
              <div className="h-9 w-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
                <Landmark className="h-4.5 w-4.5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold tracking-tight">
                  No-Cost EMI Calculator
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground">
                  Pay in easy monthly instalments with zero interest.
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-card border border-border/70 px-3.5 py-2.5 mt-3">
              <span className="text-xs uppercase tracking-wider text-muted-foreground font-medium">
                Product Price
              </span>
              <span className="text-base font-semibold text-foreground">₹{formattedPrice}</span>
            </div>
          </DialogHeader>

          <div className="p-5 space-y-5">
            {/* Tenure selector */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                Choose tenure
              </p>
              <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-secondary p-1">
                {EMI_TENURES.map((months) => (
                  <button
                    key={months}
                    type="button"
                    onClick={() => setTenure(months)}
                    className={cn(
                      "h-10 rounded-lg text-xs font-semibold transition-all",
                      tenure === months
                        ? "bg-foreground text-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {months} Months
                  </button>
                ))}
              </div>
            </div>

            {/* Monthly highlight */}
            <div className="rounded-2xl border border-brand/25 bg-gradient-to-br from-brand/10 via-brand/[0.04] to-transparent p-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-brand mb-1">
                    Your monthly EMI
                  </p>
                  <p className="text-3xl font-semibold tracking-tight text-foreground">
                    ₹{formattedMonthly}
                    <span className="text-sm font-normal text-muted-foreground"> /month</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    for {tenure} months · No interest, no hidden charges
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider">
                    <Sparkles className="h-3 w-3" />
                    No Cost EMI
                  </span>
                  <p className="text-xs text-muted-foreground mt-1.5">
                    Total payable{" "}
                    <span className="font-semibold text-foreground">₹{formattedPrice}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Bank offers */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                  Available on {eligibleBanks.length} banks
                </p>
                <span className="text-[11px] text-muted-foreground inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand" />
                  Secure &amp; instant
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {BANKS.map((bank) => {
                  const eligible = price >= bank.minAmount && bank.tenures.includes(tenure);
                  return (
                    <div
                      key={bank.id}
                      className={cn(
                        "rounded-xl border p-3 flex items-start gap-2.5 transition-colors",
                        eligible
                          ? "border-border bg-card hover:border-brand/40"
                          : "border-border/60 bg-secondary/20 opacity-60"
                      )}
                    >
                      <div
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                        style={{ backgroundColor: bank.color }}
                      >
                        {bank.short.slice(0, 5)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-foreground truncate">
                          {bank.name}
                        </p>
                        {eligible ? (
                          <>
                            <p className="text-sm font-semibold text-brand mt-0.5">
                              ₹{formattedMonthly}
                              <span className="text-[11px] font-normal text-muted-foreground">
                                {" "}
                                × {tenure} months
                              </span>
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              Processing fee: ₹0 · No Cost EMI
                            </p>
                          </>
                        ) : (
                          <p className="text-[11px] text-muted-foreground mt-0.5">
                            {price < bank.minAmount
                              ? `Available on orders above ₹${bank.minAmount.toLocaleString("en-IN")}`
                              : "Not available on this tenure"}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-xl bg-secondary/40 border border-border/70 p-3 text-[11px] text-muted-foreground leading-relaxed">
              No-Cost EMI is available on select credit &amp; debit cards. The monthly amount shown is
              an indicative no-interest instalment. Standard bank processing fees, if any, are
              governed by the card issuer&apos;s terms.
            </div>

            <a
              href={getWhatsAppUrl(whatsappMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full h-11 rounded-xl border border-emerald-600/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
            >
              <WhatsAppIcon className="h-4 w-4" />
              Ask about EMI on WhatsApp
            </a>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
