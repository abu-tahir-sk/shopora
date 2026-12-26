import { db } from "@/lib/db";
import { format } from "date-fns";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Eye } from "lucide-react";
import { ExportOrdersButton } from "./export-orders-button";
import { AdminPagination } from "@/components/ui/pagination";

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

  const [totalOrders, orders] = await Promise.all([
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
