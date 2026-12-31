import { db } from "@/lib/db";
import { format } from "date-fns";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Eye, RotateCcw, RefreshCcw } from "lucide-react";
import { ExportOrdersButton } from "./export-orders-button";
import { AdminPagination } from "@/components/ui/pagination";
import { ReturnRequestActions } from "@/components/admin/return-request-actions";

export const metadata = {
  title: "Orders | Admin",
};

interface OrdersPageProps {
  searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
}

export default async function OrdersPage({ searchParams }: OrdersPageProps) {
  const params = await searchParams;
  const currentPage = Math.max(1, Number(params?.page) || 1);
  const PAGE_SIZE = 10;

  const [totalOrders, orders, pendingReturns] = await Promise.all([
    db.order.count(),
    db.order.findMany({
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        user: {
          select: {
            name: true,
            email: true,
          },
        },
        items: true,
        returnRequests: {
          where: { status: "PENDING" },
          select: { id: true },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    }),
    db.returnRequest.findMany({
      where: { status: "PENDING" },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
          },
        },
        user: {
          select: {
            name: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const totalPages = Math.ceil(totalOrders / PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Orders</h1>
          <p className="text-muted-foreground mt-1">
            Manage, fulfill, and track all customer orders.
          </p>
        </div>
        <ExportOrdersButton
          orders={orders.map((o) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            createdAt: o.createdAt,
            total: o.total,
            orderStatus: o.orderStatus,
            paymentStatus: o.paymentStatus,
            user: {
              name: o.user.name,
              email: o.user.email,
            },
            itemsCount: o.items.length,
          }))}
        />
      </div>

      {/* Pending Return / Replacement Requests — Approve or Reject directly */}
      {pendingReturns.length > 0 && (
        <div className="border border-amber-500/30 rounded-xl bg-amber-500/[0.04] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <RotateCcw className="h-4.5 w-4.5" />
              </div>
              <div>
                <h2 className="text-base font-semibold">
                  Pending Return &amp; Replacement Requests
                  <span className="ml-2 inline-flex items-center rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-400 px-2 py-0.5 text-[11px] font-bold">
                    {pendingReturns.length}
                  </span>
                </h2>
                <p className="text-xs text-muted-foreground">
                  Review and Approve or Reject customer requests directly from here.
                </p>
              </div>
            </div>
            <Link
              href="/admin/returns?status=PENDING"
              className="text-xs font-semibold uppercase tracking-wider text-brand hover:underline self-start sm:self-auto"
            >
              View all requests
            </Link>
          </div>

          <div className="grid gap-3">
            {pendingReturns.map((request) => {
              const isReplacement = request.type === "REPLACEMENT";
              return (
                <div
                  key={request.id}
                  className="rounded-lg border border-border bg-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isReplacement
                          ? "bg-blue-500/10 text-blue-600 dark:text-blue-400"
                          : "bg-brand/10 text-brand"
                      }`}
                    >
                      {isReplacement ? (
                        <RefreshCcw className="h-4 w-4" />
                      ) : (
                        <RotateCcw className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                        <span className="font-semibold">
                          {isReplacement ? "Replacement" : "Return"}
                        </span>
                        <span className="text-muted-foreground">·</span>
                        <Link
                          href={`/admin/orders/${request.orderId}`}
                          className="font-semibold text-brand hover:underline"
                        >
                          #{request.order.orderNumber || request.orderId.slice(-6).toUpperCase()}
                        </Link>
                        <span className="text-muted-foreground">·</span>
                        <span className="text-xs text-muted-foreground">
                          {request.user.name || request.user.email || "Customer"}
                        </span>
                      </div>
                      <p className="text-xs text-foreground mt-1">
                        <span className="text-muted-foreground">Reason: </span>
                        {request.reason}
                      </p>
                      {request.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                          {request.description}
                        </p>
                      )}
                      <p className="text-[11px] text-muted-foreground mt-1">
                        Submitted {format(new Date(request.createdAt), "dd MMM yyyy, hh:mm a")}
                        {request.images.length > 0
                          ? ` · ${request.images.length} photo${request.images.length > 1 ? "s" : ""} attached`
                          : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 lg:pl-2">
                    <ReturnRequestActions
                      requestId={request.id}
                      orderNumber={request.order.orderNumber || request.orderId.slice(-6).toUpperCase()}
                      compact
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="border rounded-md bg-card overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="text-xs uppercase bg-muted/50 text-muted-foreground border-b">
            <tr>
              <th className="px-6 py-4 font-medium">Order ID</th>
              <th className="px-6 py-4 font-medium">Date</th>
              <th className="px-6 py-4 font-medium">Customer</th>
              <th className="px-6 py-4 font-medium">Total</th>
              <th className="px-6 py-4 font-medium">Status</th>
              <th className="px-6 py-4 font-medium">Payment</th>
              <th className="px-6 py-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {orders.map((order) => (
              <tr key={order.id} className="hover:bg-muted/30 transition-colors">
                <td className="px-6 py-4 font-medium">
                  <div className="flex items-center gap-2">
                    <span>#{order.orderNumber || order.id.slice(-6).toUpperCase()}</span>
                    {order.returnRequests.length > 0 && (
                      <Link
                        href={`/admin/returns?status=PENDING`}
                        title="Pending return request"
                        className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                      >
                        Return
                      </Link>
                    )}
                  </div>
                </td>
                <td className="px-6 py-4 text-muted-foreground">
                  {format(new Date(order.createdAt), "MMM d, yyyy")}
                </td>
                <td className="px-6 py-4">
                  <div className="font-medium">{order.user.name || "Guest"}</div>
                  <div className="text-xs text-muted-foreground">{order.user.email}</div>
                </td>
                <td className="px-6 py-4 font-medium">₹{order.total.toFixed(2)}</td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                    ${order.orderStatus === "DELIVERED" ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300" : 
                      order.orderStatus === "CANCELLED" ? "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-300" : 
                      "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300"}`}>
                    {order.orderStatus.toLowerCase()}
                  </span>
                </td>
                <td className="px-6 py-4">
                  <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium capitalize
                    ${order.paymentStatus === "PAID" ? "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300" : 
                      "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-300"}`}>
                    {order.paymentStatus.toLowerCase()}
                  </span>
                </td>
                <td className="px-6 py-4 text-right">
                  <Button variant="ghost" size="sm" asChild>
                    <Link href={`/admin/orders/${order.id}`}>
                      <Eye className="h-4 w-4 mr-2" />
                      View
                    </Link>
                  </Button>
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                  No orders found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="border-t border-border px-4 bg-card">
          <AdminPagination
            currentPage={currentPage}
            totalPages={totalPages}
            totalItems={totalOrders}
            pageSize={PAGE_SIZE}
          />
        </div>
      </div>
    </div>
  );
}
