import { db } from "@/lib/db";
import { notFound } from "next/navigation";
import { format } from "date-fns";
import Link from "next/link";
import {
  ChevronLeft,
  Package,
  CreditCard,
  Truck,
  Calendar,
  User,
  MapPin,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import Image from "next/image";
import { cn } from "@/lib/utils";
import { updateOrderStatus, updatePaymentStatus } from "../actions";
import { OrderTimeline } from "@/components/orders/order-timeline";
import { ReturnRequestActions } from "@/components/admin/return-request-actions";

export const metadata = {
  title: "Order Details | Admin",
};

export default async function OrderDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await params;
  const order = await db.order.findUnique({
    where: { id: p.id },
    include: {
      user: true,
      address: true,
      statusHistory: { orderBy: { createdAt: "asc" } },
      returnRequests: { orderBy: { createdAt: "desc" } },
      items: {
        include: {
          product: {
            include: {
              images: true,
            },
          },
        },
      },
    },
  });

  if (!order) {
    notFound();
  }

  const updateOrderWithId = updateOrderStatus.bind(null, order.id);
  const updatePaymentWithId = updatePaymentStatus.bind(null, order.id);
  const pendingReturnCount = order.returnRequests.filter((r) => r.status === "PENDING").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/admin/orders">
            <ChevronLeft className="h-5 w-5" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Order #{order.orderNumber || order.id.slice(-6).toUpperCase()}
          </h1>
          <div className="flex items-center gap-2 mt-1 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            {format(new Date(order.createdAt), "MMMM d, yyyy 'at' h:mm a")}
          </div>
        </div>
      </div>

      {/* Order Timeline */}
      <OrderTimeline
        orderStatus={order.orderStatus}
        createdAt={order.createdAt}
        updatedAt={order.updatedAt}
        history={order.statusHistory}
        cancelReason={order.cancelReason}
        cancelledAt={order.cancelledAt}
      />

      {/* Return Requests */}
      {order.returnRequests.length > 0 && (
        <div className="border rounded-xl bg-card p-5 md:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <RotateCcw className="h-5 w-5 text-brand" />
              Return &amp; Replacement Requests
              {pendingReturnCount > 0 && (
                <span className="inline-flex items-center rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 px-2 py-0.5 text-[11px] font-bold">
                  {pendingReturnCount} pending
                </span>
              )}
            </h2>
            <Link
              href="/admin/returns"
              className="text-xs font-semibold uppercase tracking-wider text-brand hover:underline inline-flex items-center gap-1"
            >
              View all
            </Link>
          </div>

          <div className="space-y-4">
            {order.returnRequests.map((request) => {
              const statusBadge =
                request.status === "APPROVED"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                  : request.status === "REJECTED"
                  ? "bg-destructive/10 text-destructive border-destructive/25"
                  : "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/25";
              return (
                <div
                  key={request.id}
                  className="rounded-xl border border-border/80 bg-secondary/20 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold">
                          {request.type === "REPLACEMENT" ? "Replacement" : "Return"}
                        </p>
                        <span
                          className={cn(
                            "inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                            statusBadge
                          )}
                        >
                          {request.status}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Submitted {format(new Date(request.createdAt), "dd MMM yyyy, hh:mm a")}
                      </p>
                    </div>
                    {request.status === "PENDING" && (
                      <ReturnRequestActions
                        requestId={request.id}
                        orderNumber={order.orderNumber || order.id.slice(-6).toUpperCase()}
                        compact
                      />
                    )}
                  </div>

                  <div className="text-sm space-y-1.5">
                    <p>
                      <span className="text-muted-foreground">Reason: </span>
                      <span className="font-medium">{request.reason}</span>
                    </p>
                    {request.description && (
                      <p className="text-xs text-muted-foreground leading-relaxed bg-card border border-border/70 rounded-lg p-3">
                        {request.description}
                      </p>
                    )}
                    {request.adminNote && (
                      <p className="text-xs text-foreground leading-relaxed bg-brand/[0.06] border border-brand/20 rounded-lg p-3">
                        <span className="font-semibold">Admin note: </span>
                        {request.adminNote}
                      </p>
                    )}
                  </div>

                  {request.images.length > 0 && (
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
                            alt={`Return photo ${index + 1}`}
                            fill
                            sizes="64px"
                            className="object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        <div className="md:col-span-2 space-y-6">
          <div className="border rounded-md bg-card p-6">
            <h2 className="text-lg font-semibold mb-4">Order Items</h2>
            <div className="space-y-4">
              {order.items.map((item) => (
                <div
                  key={item.id}
                  className="flex gap-4 items-center py-4 border-b last:border-0 last:pb-0"
                >
                  <div className="relative h-16 w-16 bg-muted rounded-md overflow-hidden flex-shrink-0">
                    {item.product.images[0] ? (
                      <Image
                        src={item.product.images[0].url}
                        alt={item.product.name}
                        fill
                        className="object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <Package className="h-6 w-6" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-base truncate">
                      <Link href={`/product/${item.product.slug}`} className="hover:underline">
                        {item.product.name}
                      </Link>
                    </h3>
                    <div className="text-sm text-muted-foreground mt-1">
                      Qty: {item.quantity} × ₹{item.price.toFixed(2)}
                    </div>
                  </div>
                  <div className="font-medium">₹{(item.quantity * item.price).toFixed(2)}</div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-6 border-t space-y-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span>₹{order.subtotal.toFixed(2)}</span>
              </div>
              {order.bundleDiscount > 0 && (
                <div className="flex justify-between text-sm text-brand">
                  <span>Room Bundle{order.bundleName ? ` (${order.bundleName})` : ""}</span>
                  <span>-₹{order.bundleDiscount.toFixed(2)}</span>
                </div>
              )}
              {order.discount > 0 && (
                <div className="flex justify-between text-sm text-emerald-600 dark:text-emerald-400">
                  <span>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</span>
                  <span>-₹{order.discount.toFixed(2)}</span>
                </div>
              )}
              {(order.loyaltyDiscount > 0 || order.pointsRedeemed > 0) && (
                <div className="flex justify-between text-sm text-emerald-600 dark:text-emerald-400">
                  <span>Reward Points ({order.pointsRedeemed} pts)</span>
                  <span>-₹{order.loyaltyDiscount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Shipping</span>
                <span>{order.shipping === 0 ? "Free" : `₹${order.shipping.toFixed(2)}`}</span>
              </div>
              <div className="flex justify-between font-medium text-lg pt-2 border-t">
                <span>Total</span>
                <span>₹{order.total.toFixed(2)}</span>
              </div>
              {(order.pointsEarned > 0 || order.pointsRedeemed > 0) && (
                <div className="flex justify-between text-xs text-muted-foreground pt-2 border-t">
                  <span>Loyalty Activity</span>
                  <span>
                    {order.pointsRedeemed > 0 ? `Redeemed ${order.pointsRedeemed} pts` : ""}
                    {order.pointsRedeemed > 0 && order.pointsEarned > 0 ? " • " : ""}
                    {order.pointsEarned > 0 ? `Earned ${order.pointsEarned} pts` : ""}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-6">
          <div className="border rounded-md bg-card p-6">
            <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <User className="h-5 w-5" />
              Customer Details
            </h2>
            <div className="space-y-2 text-sm">
              <p className="font-medium">{order.user.name}</p>
              <p className="text-muted-foreground">{order.user.email}</p>
            </div>

            <h3 className="font-medium mt-6 mb-2 flex items-center gap-2">
              <MapPin className="h-4 w-4" />
              Shipping Address
            </h3>
            {order.address ? (
              <div className="text-sm text-muted-foreground space-y-1">
                <p>{order.user.name}</p>
                <p>{order.address.street}</p>
                <p>
                  {order.address.city}, {order.address.state} {order.address.pinCode}
                </p>
                <p>{order.address.phone}</p>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground italic">No address provided</p>
            )}
          </div>

          <div className="border rounded-md bg-card p-6 space-y-6">
            <div>
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <Truck className="h-5 w-5" />
                Order Status
              </h2>
              <form action={updateOrderWithId} className="space-y-3">
                <select
                  name="orderStatus"
                  defaultValue={order.orderStatus}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                >
                  <option value="PENDING">Pending</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="PROCESSING">Processing</option>
                  <option value="SHIPPED">Shipped</option>
                  <option value="OUT_FOR_DELIVERY">Out for Delivery</option>
                  <option value="DELIVERED">Delivered</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
                <input
                  type="text"
                  name="note"
                  maxLength={250}
                  placeholder="Optional note for timeline (e.g. Tracking ID / courier)"
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm placeholder:text-muted-foreground"
                />
                <Button type="submit" variant="secondary" className="w-full">
                  Update Status
                </Button>
                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Status changes are recorded in the customer&apos;s visual tracking timeline.
                  Cancelling restores stock automatically.
                </p>
              </form>
            </div>

            <div className="pt-6 border-t">
              <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                <CreditCard className="h-5 w-5" />
                Payment Status
              </h2>
              <form action={updatePaymentWithId} className="space-y-3">
                <select
                  name="paymentStatus"
                  defaultValue={order.paymentStatus}
                  className="w-full h-9 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm"
                >
                  <option value="PENDING">Pending</option>
                  <option value="PAID">Paid</option>
                  <option value="FAILED">Failed</option>
                  <option value="REFUNDED">Refunded</option>
                </select>
                <Button type="submit" variant="secondary" className="w-full">
                  Update Payment
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
