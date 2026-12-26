import Image from "next/image";
import { format } from "date-fns";
import { RotateCcw, RefreshCcw, CheckCircle2, XCircle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ReturnRequest } from "@prisma/client";

interface ReturnRequestStatusProps {
  request: ReturnRequest;
}

export function ReturnRequestStatus({ request }: ReturnRequestStatusProps) {
  const isReplacement = request.type === "REPLACEMENT";

  const statusStyles =
    request.status === "APPROVED"
      ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
      : request.status === "REJECTED"
      ? "bg-destructive/10 text-destructive border-destructive/25"
      : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25";

  const StatusIcon =
    request.status === "APPROVED" ? CheckCircle2 : request.status === "REJECTED" ? XCircle : Clock;

  return (
    <div className="border border-border rounded-2xl p-6 bg-card space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0">
            {isReplacement ? <RefreshCcw className="h-4.5 w-4.5" /> : <RotateCcw className="h-4.5 w-4.5" />}
          </div>
          <div>
            <h2 className="text-sm uppercase tracking-widest font-semibold text-muted-foreground">
              {isReplacement ? "Replacement Request" : "Return Request"}
            </h2>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Submitted on {format(new Date(request.createdAt), "dd MMM yyyy, hh:mm a")}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider shrink-0",
            statusStyles
          )}
        >
          <StatusIcon className="h-3 w-3" />
          {request.status}
        </span>
      </div>

      <div className="space-y-2 text-xs md:text-sm">
        <div>
          <span className="text-muted-foreground">Reason: </span>
          <span className="text-foreground font-medium">{request.reason}</span>
        </div>
        {request.description && (
          <div>
            <span className="text-muted-foreground">Details: </span>
            <span className="text-foreground leading-relaxed">{request.description}</span>
          </div>
        )}
        {request.adminNote && (
          <div className="rounded-lg bg-secondary/50 border border-border/70 p-3 mt-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              Note from Shopora Team
            </p>
            <p className="text-xs text-foreground leading-relaxed">{request.adminNote}</p>
          </div>
        )}
      </div>

      {request.images.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            Attached Photos ({request.images.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {request.images.map((url, index) => (
              <a
                key={url}
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="relative h-16 w-16 rounded-lg overflow-hidden border border-border bg-muted hover:ring-2 hover:ring-brand/40 transition-all"
              >
                <Image
                  src={url}
                  alt={`Return request photo ${index + 1}`}
                  fill
                  sizes="64px"
                  className="object-cover"
                />
              </a>
            ))}
          </div>
        </div>
      )}

      {request.status === "PENDING" && (
        <p className="text-[11px] text-muted-foreground border-t border-border/60 pt-3 leading-relaxed">
          Our team is reviewing your request. You&apos;ll see the decision here as soon as it&apos;s
          processed (usually within 24–48 hours).
        </p>
      )}
      {request.status === "APPROVED" && (
        <p className="text-[11px] text-emerald-700 dark:text-emerald-400 border-t border-border/60 pt-3 leading-relaxed">
          Your request has been approved. Our logistics team will contact you to schedule the{" "}
          {isReplacement ? "replacement delivery" : "pickup and refund"}.
        </p>
      )}
    </div>
  );
}
