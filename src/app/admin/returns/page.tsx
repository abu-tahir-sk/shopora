import { db } from "@/lib/db";
import { format } from "date-fns";
import Link from "next/link";
import Image from "next/image";
import {
  RotateCcw,
  RefreshCcw,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Package,
  User,
  Phone,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ReturnRequestActions } from "@/components/admin/return-request-actions";
import type { ReturnStatus } from "@prisma/client";

export const metadata = {
  title: "Returns & Replacements | Admin",
};

interface ReturnsPageProps {
  searchParams?: Promise<{ status?: string }>;
}

const FILTERS: Array<{ label: string; value: string }> = [
  { label: "All", value: "ALL" },
  { label: "Pending", value: "PENDING" },
  { label: "Approved", value: "APPROVED" },
  { label: "Rejected", value: "REJECTED" },
];

export default async function AdminReturnsPage({ searchParams }: ReturnsPageProps) {
  const params = await searchParams;
  const statusParam = (params?.status || "ALL").toUpperCase();
  const validStatuses = ["PENDING", "APPROVED", "REJECTED"];
  const statusFilter = validStatuses.includes(statusParam) ? (statusParam as ReturnStatus) : null;

  const [requests, counts] = await Promise.all([
    db.returnRequest.findMany({
      where: statusFilter ? { status: statusFilter } : undefined,
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            orderStatus: true,
            paymentStatus: true,
            total: true,
            user: { select: { name: true, email: true } },
            address: { select: { phone: true, city: true, state: true, pinCode: true } },
          },
        },
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.returnRequest.groupBy({
      by: ["status"],
      _count: true,
    }),
  ]);

  const countByStatus = new Map(counts.map((entry) => [entry.status, entry._count]));
  const pendingCount = countByStatus.get("PENDING") || 0;
  const totalCount = counts.reduce((sum, entry) => sum + entry._count, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Returns &amp; Replacements</h1>
          <p className="text-muted-foreground mt-1">
            Review customer return and replacement requests, uploads and pickup details.
          </p>
        </div>
        {pendingCount > 0 && (
          <div className="inline-flex items-center gap-2 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-400 px-4 py-2 text-sm font-medium self-start">
            <Clock className="h-4 w-4" />
            {pendingCount} pending {pendingCount === 1 ? "request" : "requests"} awaiting review
          </div>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {FILTERS.map((filter) => {
          const isActive =
            filter.value === "ALL"
              ? !statusFilter
              : statusParam === filter.value;
          const count =
            filter.value === "ALL"
              ? totalCount
              : countByStatus.get(filter.value as ReturnStatus) || 0;
          return (
            <Link
              key={filter.value}
              href={
                filter.value === "ALL"
                  ? "/admin/returns"
                  : `/admin/returns?status=${filter.value}`
              }
              className={cn(
                "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium border transition-colors",
                isActive
                  ? "bg-foreground text-background border-foreground"
                  : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-brand/40"
              )}
            >
              {filter.label}
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                  isActive
                    ? "bg-background/20 text-background"
                    : "bg-secondary text-muted-foreground"
                )}
              >
                {count}
              </span>
            </Link>
          );
        })}
      </div>

      {requests.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl bg-card py-16 px-6 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground mb-4">
            <RotateCcw className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-semibold">No return requests found</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            {statusFilter
              ? `There are no ${statusFilter.toLowerCase()} return or replacement requests.`
              : "When a customer submits a return or replacement request from their order page, it will appear here for review."}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => {
            const isReplacement = request.type === "REPLACEMENT";
            const statusBadge =
              request.status === "APPROVED"
                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                : request.status === "REJECTED"
                ? "bg-destructive/10 text-destructive border-destructive/25"
                : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25";
            const StatusIcon =
              request.status === "APPROVED"
                ? CheckCircle2
                : request.status === "REJECTED"
                ? XCircle
                : Clock;

            return (
              <div
                key={request.id}
                className="border border-border rounded-xl bg-card p-5 md:p-6 space-y-5"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={cn(
                        "h-11 w-11 rounded-xl flex items-center justify-center shrink-0",
                        isReplacement
                          ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                          : "bg-brand/10 text-brand"
                      )}
                    >
                      {isReplacement ? (
                        <RefreshCcw className="h-5 w-5" />
                      ) : (
                        <RotateCcw className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-semibold">
                          {isReplacement ? "Replacement Request" : "Return Request"}
                        </h2>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                            statusBadge
                          )}
                        >
                          <StatusIcon className="h-3 w-3" />
                          {request.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">
                        Submitted {format(new Date(request.createdAt), "dd MMM yyyy, hh:mm a")}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-xs">
                        <Link
                          href={`/admin/orders/${request.orderId}`}
                          className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                        >
                          <Package className="h-3.5 w-3.5" />
                          Order #{request.order.orderNumber}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <User className="h-3.5 w-3.5" />
                          {request.user.name || request.order.user.name || "Customer"} ·{" "}
                          {request.user.email || request.order.user.email}
                        </span>
                        {request.order.address?.phone && (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Phone className="h-3.5 w-3.5" />
                            {request.order.address.phone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right hidden sm:block">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                        Order Total
                      </p>
                      <p className="text-sm font-semibold">
                        ₹{request.order.total.toLocaleString("en-IN")}
                      </p>
                      <p
                        className={cn(
                          "text-[10px] font-semibold uppercase tracking-wider mt-0.5",
                          request.order.paymentStatus === "PAID" ||
                            request.order.paymentStatus === "REFUNDED"
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-amber-600 dark:text-amber-400"
                        )}
                      >
                        {request.order.paymentStatus}
                      </p>
                    </div>
                    {request.status === "PENDING" && (
                      <ReturnRequestActions
                        requestId={request.id}
                        orderNumber={request.order.orderNumber}
                        compact
                      />
                    )}
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4 pt-4 border-t border-border/70">
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="text-xs text-muted-foreground">Reason: </span>
                      <span className="font-medium">{request.reason}</span>
                    </div>
                    {request.description && (
                      <div>
                        <span className="text-xs text-muted-foreground">Customer details: </span>
                        <p className="text-sm text-foreground leading-relaxed mt-1 bg-secondary/40 border border-border/70 rounded-lg p-3">
                          {request.description}
                        </p>
                      </div>
                    )}
                    {request.adminNote && (
                      <div>
                        <span className="text-xs text-muted-foreground">Admin note: </span>
                        <p className="text-xs text-foreground leading-relaxed mt-1 bg-brand/[0.06] border border-brand/20 rounded-lg p-3">
                          {request.adminNote}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground font-medium">
                      Attached Photos ({request.images.length})
                    </p>
                    {request.images.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {request.images.map((url, index) => (
                          <a
                            key={url}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="relative h-20 w-20 rounded-lg overflow-hidden border border-border bg-muted hover:ring-2 hover:ring-brand/40 transition-all"
                          >
                            <Image
                              src={url}
                              alt={`${request.type} photo ${index + 1}`}
                              fill
                              sizes="80px"
                              className="object-cover"
                            />
                          </a>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground italic">
                        No photos attached by the customer.
                      </p>
                    )}
                    {request.order.address && (
                      <p className="text-[11px] text-muted-foreground pt-1">
                        Pickup location: {request.order.address.city},{" "}
                        {request.order.address.state} – {request.order.address.pinCode}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
