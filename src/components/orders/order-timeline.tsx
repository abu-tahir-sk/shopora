import { format } from "date-fns";
import {
  ShoppingBag,
  CheckCircle2,
  Package,
  Truck,
  Home,
  XCircle,
  Clock,
  Circle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrderStatus } from "@prisma/client";
import { TIMELINE_STEPS, getTimelineStepIndex } from "@/lib/orders";

export interface TimelineHistoryEntry {
  status: OrderStatus;
  createdAt: Date | string;
  note?: string | null;
}

interface OrderTimelineProps {
  orderStatus: OrderStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  history: TimelineHistoryEntry[];
  cancelReason?: string | null;
  cancelledAt?: Date | string | null;
}

const STEP_ICONS = [ShoppingBag, CheckCircle2, Package, Truck, Home];

function safeFormat(date: Date | string | null | undefined, pattern = "dd MMM, hh:mm a"): string | null {
  if (!date) return null;
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) return null;
  return format(parsed, pattern);
}

export function OrderTimeline({
  orderStatus,
  createdAt,
  updatedAt,
  history,
  cancelReason,
  cancelledAt,
}: OrderTimelineProps) {
  const isCancelled = orderStatus === "CANCELLED";
  const currentStep = getTimelineStepIndex(orderStatus);

  // Earliest time we entered each status (from recorded history)
  const firstEntryByStatus = new Map<OrderStatus, TimelineHistoryEntry>();
  for (const entry of history) {
    const existing = firstEntryByStatus.get(entry.status);
    if (!existing || new Date(entry.createdAt).getTime() < new Date(existing.createdAt).getTime()) {
      firstEntryByStatus.set(entry.status, entry);
    }
  }

  const stepTimes = TIMELINE_STEPS.map((step, index) => {
    if (isCancelled) {
      return index === 0 ? new Date(createdAt) : null;
    }
    if (index === 0) {
      return new Date(createdAt);
    }
    if (index > currentStep) return null;
    const recorded = firstEntryByStatus.get(step.status);
    if (recorded) return new Date(recorded.createdAt);
    // Legacy orders without history: use updatedAt for the current step
    if (index === currentStep) return new Date(updatedAt);
    return null;
  });

  const currentNote = history
    .slice()
    .reverse()
    .find((entry) => entry.status === orderStatus)?.note;

  const cancelledEntry = [...history]
    .reverse()
    .find((entry) => entry.status === "CANCELLED");
  const cancelledDate = cancelledAt || cancelledEntry?.createdAt;
  const cancellationReason = cancelReason || cancelledEntry?.note?.replace(/^Cancelled by (customer|admin):\s*/i, "");

  const statusHeadline = isCancelled
    ? "Order cancelled"
    : orderStatus === "DELIVERED"
    ? "Delivered successfully"
    : orderStatus === "OUT_FOR_DELIVERY"
    ? "Out for delivery today"
    : orderStatus === "SHIPPED"
    ? "On its way to you"
    : orderStatus === "PROCESSING"
    ? "We're processing your order"
    : orderStatus === "CONFIRMED"
    ? "Order confirmed"
    : "Order placed — awaiting confirmation";

  const fillPercent = isCancelled || currentStep < 0 ? 0 : (currentStep / (TIMELINE_STEPS.length - 1)) * 100;

  return (
    <div className="border border-border bg-card rounded-2xl p-6 md:p-8 mb-8 overflow-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-7">
        <div>
          <h2 className="text-xs uppercase tracking-widest font-semibold text-muted-foreground">
            Visual Order Tracking
          </h2>
          <p className="text-lg md:text-xl font-light tracking-tight text-foreground mt-1">
            {statusHeadline}
          </p>
        </div>
        {!isCancelled && currentNote && (
          <p className="text-[11px] text-muted-foreground max-w-xs sm:text-right leading-relaxed">
            {currentNote}
          </p>
        )}
      </div>

      {isCancelled ? (
        <div className="rounded-xl border border-destructive/25 bg-destructive/[0.05] p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-destructive/10 text-destructive flex items-center justify-center shrink-0">
              <XCircle className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-destructive">This order was cancelled</p>
              {cancellationReason && (
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  Reason: <span className="text-foreground">{cancellationReason}</span>
                </p>
              )}
              <p className="text-[11px] text-muted-foreground mt-1">
                Order placed on {safeFormat(createdAt, "dd MMM yyyy, hh:mm a")}
                {cancelledDate ? ` · Cancelled on ${safeFormat(cancelledDate, "dd MMM yyyy, hh:mm a")}` : ""}
              </p>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground border-t border-destructive/15 pt-3 leading-relaxed">
            Any refund for prepaid orders will be credited to the original payment method within 5–7
            business days. Reserved stock has been released back to inventory.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop horizontal stepper */}
          <div className="hidden md:block relative">
            <div className="absolute top-[22px] left-[10%] right-[10%] h-1 rounded-full bg-secondary" />
            <div
              className="absolute top-[22px] left-[10%] h-1 rounded-full bg-brand transition-all duration-700"
              style={{ width: `calc((100% - 20%) * ${fillPercent / 100})` }}
            />
            <div className="relative grid grid-cols-5">
              {TIMELINE_STEPS.map((step, index) => {
                const Icon = STEP_ICONS[index];
                const isCompleted = index < currentStep;
                const isCurrent = index === currentStep;
                const isDelivered = orderStatus === "DELIVERED" && index === 4;
                const reached = index <= currentStep;
                const time = stepTimes[index];

                return (
                  <div key={step.key} className="flex flex-col items-center text-center px-2">
                    <div
                      className={cn(
                        "h-11 w-11 rounded-full flex items-center justify-center border-2 transition-all duration-300 bg-card relative z-10",
                        reached
                          ? "bg-brand text-white border-brand"
                          : "text-muted-foreground border-border",
                        isCurrent && !isDelivered && "ring-4 ring-brand/15",
                        isDelivered && "bg-emerald-600 border-emerald-600 text-white ring-4 ring-emerald-500/15"
                      )}
                    >
                      <Icon className="h-4.5 w-4.5" />
                      {isCurrent && !isDelivered && (
                        <span className="absolute inset-0 rounded-full border-2 border-brand/40 animate-ping opacity-40" />
                      )}
                    </div>
                    <span
                      className={cn(
                        "mt-3 text-xs uppercase tracking-wider font-semibold",
                        isCurrent
                          ? isDelivered
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-brand"
                          : reached
                          ? "text-foreground"
                          : "text-muted-foreground"
                      )}
                    >
                      {step.label}
                    </span>
                    <span className="mt-0.5 text-[11px] text-muted-foreground leading-snug">
                      {step.description}
                    </span>
                    <span className="mt-1.5 text-[10px] font-medium text-muted-foreground/90 h-4">
                      {time ? safeFormat(time, "dd MMM, hh:mm a") : reached ? "Completed" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Mobile vertical timeline */}
          <div className="md:hidden">
            {TIMELINE_STEPS.map((step, index) => {
              const Icon = STEP_ICONS[index];
              const isCompleted = index < currentStep;
              const isCurrent = index === currentStep;
              const isDelivered = orderStatus === "DELIVERED" && index === 4;
              const reached = index <= currentStep;
              const time = stepTimes[index];
              const isLast = index === TIMELINE_STEPS.length - 1;

              return (
                <div key={step.key} className="relative flex gap-4 pb-6 last:pb-0">
                  {!isLast && (
                    <span
                      className={cn(
                        "absolute left-[19px] top-10 bottom-0 w-0.5 rounded-full",
                        index < currentStep ? "bg-brand" : "bg-border"
                      )}
                    />
                  )}
                  <div
                    className={cn(
                      "h-10 w-10 rounded-full flex items-center justify-center border-2 shrink-0 relative z-10 bg-card",
                      reached
                        ? isDelivered
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-brand text-white border-brand"
                        : "text-muted-foreground border-border",
                      isCurrent && !isDelivered && "ring-4 ring-brand/15"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="pt-0.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p
                        className={cn(
                          "text-sm font-semibold",
                          isCurrent
                            ? isDelivered
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-brand"
                            : reached
                            ? "text-foreground"
                            : "text-muted-foreground"
                        )}
                      >
                        {step.label}
                      </p>
                      {isCurrent && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 text-brand px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider">
                          <Clock className="h-2.5 w-2.5" />
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">{step.description}</p>
                    {time && (
                      <p className="text-[10px] text-muted-foreground mt-1 font-medium">
                        {safeFormat(time, "dd MMM yyyy, hh:mm a")}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {currentStep < TIMELINE_STEPS.length - 1 && (
            <div className="mt-6 pt-4 border-t border-border/60 flex items-center gap-2 text-[11px] text-muted-foreground">
              <Circle className="h-2 w-2 fill-brand text-brand" />
              <span>
                Live updates will appear here as your order moves through each stage.
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
