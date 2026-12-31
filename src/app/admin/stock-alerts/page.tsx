import { db } from "@/lib/db";
import Link from "next/link";
import Image from "next/image";
import { format } from "date-fns";
import {
  BellRing,
  BadgePercent,
  CheckCircle2,
  XCircle,
  Clock3,
  Mail,
  MessageCircle,
  Package,
  User,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { cn, formatPrice } from "@/lib/utils";
import { AdminPagination } from "@/components/ui/pagination";
import type {
  Prisma,
  StockAlertStatus,
  StockAlertType,
} from "@prisma/client";
import { StockAlertActions } from "./components/stock-alert-actions";

export const metadata = {
  title: "Stock & Price Alerts | Admin",
};

interface StockAlertsPageProps {
  searchParams?: Promise<{
    status?: string | string[];
    type?: string | string[];
    page?: string | string[];
  }>;
}

const STATUS_FILTERS: Array<{ label: string; value: string }> = [
  { label: "All Statuses", value: "ALL" },
  { label: "Active", value: "ACTIVE" },
  { label: "Notified", value: "NOTIFIED" },
  { label: "Failed", value: "FAILED" },
  { label: "Cancelled", value: "CANCELLED" },
];

const TYPE_FILTERS: Array<{ label: string; value: string }> = [
  { label: "All Types", value: "ALL" },
  { label: "Back in Stock", value: "BACK_IN_STOCK" },
  { label: "Price Drop", value: "PRICE_DROP" },
];

const VALID_STATUSES: StockAlertStatus[] = [
  "ACTIVE",
  "NOTIFIED",
  "FAILED",
  "CANCELLED",
];
const VALID_TYPES: StockAlertType[] = ["BACK_IN_STOCK", "PRICE_DROP"];

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AdminStockAlertsPage({
  searchParams,
}: StockAlertsPageProps) {
  const params = await searchParams;
  const rawStatus = (firstParam(params?.status) || "ALL").toUpperCase();
  const rawType = (firstParam(params?.type) || "ALL").toUpperCase();
  const currentPage = Math.max(1, Number(firstParam(params?.page)) || 1);
  const PAGE_SIZE = 15;

  const statusFilter = VALID_STATUSES.includes(rawStatus as StockAlertStatus)
    ? (rawStatus as StockAlertStatus)
    : null;
  const typeFilter = VALID_TYPES.includes(rawType as StockAlertType)
    ? (rawType as StockAlertType)
    : null;

  const where: Prisma.StockAlertWhereInput = {
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(typeFilter ? { type: typeFilter } : {}),
  };

  const [alerts, totalFiltered, statusCounts, typeCounts] = await Promise.all([
    db.stockAlert.findMany({
      where,
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      orderBy: { createdAt: "desc" },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            price: true,
            stock: true,
            isActive: true,
            images: { orderBy: { position: "asc" }, take: 1 },
          },
        },
        user: { select: { name: true, email: true } },
      },
    }),
    db.stockAlert.count({ where }),
    db.stockAlert.groupBy({ by: ["status"], _count: true }),
    db.stockAlert.groupBy({ by: ["type"], _count: true }),
  ]);

  const statusCountMap = new Map(
    statusCounts.map((entry) => [entry.status, entry._count])
  );
  const typeCountMap = new Map(
    typeCounts.map((entry) => [entry.type, entry._count])
  );
  const totalCount = statusCounts.reduce((sum, entry) => sum + entry._count, 0);
  const activeCount = statusCountMap.get("ACTIVE") || 0;
  const notifiedCount = statusCountMap.get("NOTIFIED") || 0;
  const failedCount = statusCountMap.get("FAILED") || 0;
  const totalPages = Math.ceil(totalFiltered / PAGE_SIZE);

  const buildHref = (nextStatus: string, nextType: string) => {
    const query = new URLSearchParams();
    if (nextStatus !== "ALL") query.set("status", nextStatus);
    if (nextType !== "ALL") query.set("type", nextType);
    const qs = query.toString();
    return qs ? `/admin/stock-alerts?${qs}` : "/admin/stock-alerts";
  };

  const activeStatusValue = statusFilter || "ALL";
  const activeTypeValue = typeFilter || "ALL";

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          Back-in-Stock &amp; Price-Drop Alerts
        </h1>
        <p className="text-muted-foreground mt-1">
          Customers waiting for a restock or a better price. Alerts send
          automatically when stock returns or a price drops.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Total Requests
            <BellRing className="h-4 w-4 text-brand" />
          </div>
          <p className="text-2xl font-bold mt-2">{totalCount}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {typeCountMap.get("BACK_IN_STOCK") || 0} restock ·{" "}
            {typeCountMap.get("PRICE_DROP") || 0} price drop
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Active
            <Clock3 className="h-4 w-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold mt-2">{activeCount}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Waiting for trigger
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Notified
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="text-2xl font-bold mt-2">{notifiedCount}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Delivered to customer
          </p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Needs Attention
            <XCircle className="h-4 w-4 text-destructive" />
          </div>
          <p className="text-2xl font-bold mt-2">{failedCount}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Failed delivery — retry below
          </p>
        </div>
      </div>

      {/* Info note */}
      <div className="rounded-xl border border-brand/25 bg-brand/[0.05] p-4 text-xs text-muted-foreground leading-relaxed">
        <strong className="text-foreground">How automatic alerts work:</strong>{" "}
        When a product moves from out-of-stock to in-stock (Inventory →
        Adjust Stock, or editing the product) or its price is lowered, every
        active matching alert is sent by email or WhatsApp. Email uses your
        configured SMTP/Resend provider. WhatsApp auto-send requires{" "}
        <code className="rounded bg-background px-1 py-0.5 text-foreground">
          WHATSAPP_ACCESS_TOKEN
        </code>{" "}
        and{" "}
        <code className="rounded bg-background px-1 py-0.5 text-foreground">
          WHATSAPP_PHONE_NUMBER_ID
        </code>
        ; otherwise use the WhatsApp button on each request to send manually.
      </div>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          {STATUS_FILTERS.map((filter) => {
            const isActive = activeStatusValue === filter.value;
            const count =
              filter.value === "ALL"
                ? totalCount
                : statusCountMap.get(filter.value as StockAlertStatus) || 0;
            return (
              <Link
                key={filter.value}
                href={buildHref(filter.value, activeTypeValue)}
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

        <div className="flex items-center gap-2 flex-wrap">
          {TYPE_FILTERS.map((filter) => {
            const isActive = activeTypeValue === filter.value;
            const count =
              filter.value === "ALL"
                ? totalCount
                : typeCountMap.get(filter.value as StockAlertType) || 0;
            return (
              <Link
                key={filter.value}
                href={buildHref(activeStatusValue, filter.value)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium border transition-colors",
                  isActive
                    ? "bg-brand text-brand-foreground border-brand"
                    : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-brand/40"
                )}
              >
                {filter.value === "BACK_IN_STOCK" && (
                  <BellRing className="h-3.5 w-3.5" />
                )}
                {filter.value === "PRICE_DROP" && (
                  <BadgePercent className="h-3.5 w-3.5" />
                )}
                {filter.label}
                <span className="opacity-75">({count})</span>
              </Link>
            );
          })}
        </div>
      </div>

      {alerts.length === 0 ? (
        <div className="border border-dashed border-border rounded-xl bg-card py-16 px-6 text-center">
          <div className="mx-auto h-14 w-14 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground mb-4">
            <BellRing className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-semibold">No alerts found</h2>
          <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
            {statusFilter || typeFilter
              ? "No notify-me requests match the selected filters."
              : "When customers ask to be notified about a restock or price drop on a product page, their requests will appear here."}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const isPriceDrop = alert.type === "PRICE_DROP";
            const primaryImage = alert.product.images[0]?.url || null;
            const productUrl = `${appUrl}/product/${alert.product.slug}`;
            const whatsappMessage =
              isPriceDrop && alert.priceAtRequest > alert.product.price
                ? `Hi! Price drop alert from Shopora — ${alert.product.name} is now ${formatPrice(
                    alert.product.price
                  )} (was ${formatPrice(alert.priceAtRequest)}). Shop now: ${productUrl}`
                : isPriceDrop
                ? `Hi! Price drop alert from Shopora — ${alert.product.name} is currently ${formatPrice(
                    alert.product.price
                  )}. View: ${productUrl}`
                : `Hi! Good news from Shopora — ${alert.product.name} is back in stock (${formatPrice(
                    alert.product.price
                  )}). Shop now: ${productUrl}`;

            const statusBadge = {
              ACTIVE: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25",
              NOTIFIED: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
              FAILED: "bg-destructive/10 text-destructive border-destructive/25",
              CANCELLED: "bg-secondary text-muted-foreground border-border",
            }[alert.status];

            const StatusIcon = {
              ACTIVE: Clock3,
              NOTIFIED: CheckCircle2,
              FAILED: XCircle,
              CANCELLED: XCircle,
            }[alert.status];

            return (
              <div
                key={alert.id}
                className="rounded-xl border border-border bg-card p-4 md:p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="relative h-14 w-14 rounded-xl overflow-hidden bg-muted border border-border shrink-0">
                      {primaryImage ? (
                        <Image
                          src={primaryImage}
                          alt={alert.product.name}
                          fill
                          sizes="56px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                          <Package className="h-5 w-5" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                            isPriceDrop
                              ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                              : "bg-brand/10 text-brand border-brand/25"
                          )}
                        >
                          {isPriceDrop ? (
                            <BadgePercent className="h-3 w-3" />
                          ) : (
                            <BellRing className="h-3 w-3" />
                          )}
                          {isPriceDrop ? "Price Drop Alert" : "Back in Stock"}
                        </span>
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                            statusBadge
                          )}
                        >
                          <StatusIcon className="h-3 w-3" />
                          {alert.status}
                        </span>
                      </div>

                      <Link
                        href={`/product/${alert.product.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 text-base font-semibold text-foreground hover:text-brand transition-colors"
                      >
                        {alert.product.name}
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      </Link>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          {alert.channel === "EMAIL" ? (
                            <Mail className="h-3.5 w-3.5" />
                          ) : (
                            <MessageCircle className="h-3.5 w-3.5" />
                          )}
                          {alert.channel === "EMAIL"
                            ? alert.email || "No email"
                            : `+${(alert.phone || "").replace(/\D/g, "")}`}
                        </span>
                        {alert.user && (
                          <span className="inline-flex items-center gap-1">
                            <User className="h-3.5 w-3.5" />
                            {alert.user.name || alert.user.email || "Customer"}
                          </span>
                        )}
                        <span>
                          Requested {format(new Date(alert.createdAt), "dd MMM yyyy, hh:mm a")}
                        </span>
                        {alert.notifiedAt && (
                          <span className="text-emerald-700 dark:text-emerald-400">
                            Notified{" "}
                            {format(new Date(alert.notifiedAt), "dd MMM yyyy, hh:mm a")}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row lg:flex-col lg:items-end gap-3 shrink-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                        {isPriceDrop ? "Price at request → Now" : "Current price"}
                      </p>
                      <p className="text-sm font-semibold">
                        {formatPrice(alert.priceAtRequest)}
                        {isPriceDrop ? (
                          <span className="text-muted-foreground"> → </span>
                        ) : null}
                        {isPriceDrop && (
                          <span
                            className={cn(
                              alert.product.price < alert.priceAtRequest
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-foreground"
                            )}
                          >
                            {formatPrice(alert.product.price)}
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        {alert.product.stock > 0
                          ? `${alert.product.stock} in stock`
                          : "Out of stock"}
                        {!alert.product.isActive ? " · Draft product" : ""}
                      </p>
                    </div>

                    <StockAlertActions
                      alertId={alert.id}
                      status={alert.status}
                      channel={alert.channel}
                      phone={alert.phone}
                      whatsappMessage={whatsappMessage}
                    />
                  </div>
                </div>

                {alert.lastError && (
                  <div className="rounded-lg border border-destructive/25 bg-destructive/[0.05] px-3.5 py-2.5 text-xs text-destructive break-words">
                    <strong>Last delivery error:</strong> {alert.lastError}
                  </div>
                )}

                {alert.status === "ACTIVE" && alert.lastError === null && isPriceDrop && alert.product.price >= alert.priceAtRequest && (
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock3 className="h-3.5 w-3.5" />
                    Waiting for the product price to drop below{" "}
                    {formatPrice(alert.priceAtRequest)}.
                  </div>
                )}

                {alert.status === "ACTIVE" && !isPriceDrop && alert.product.stock <= 0 && (
                  <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <Clock3 className="h-3.5 w-3.5" />
                    Waiting for this product to return to stock.
                  </div>
                )}

                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <ArrowRight className="h-3 w-3" />
                  View product:{" "}
                  <Link
                    href={`/product/${alert.product.slug}`}
                    target="_blank"
                    className="text-brand hover:underline"
                  >
                    /product/{alert.product.slug}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="border-t border-border bg-card rounded-xl">
        <AdminPagination
          currentPage={currentPage}
          totalPages={totalPages}
          totalItems={totalFiltered}
          pageSize={PAGE_SIZE}
        />
      </div>
    </div>
  );
}
