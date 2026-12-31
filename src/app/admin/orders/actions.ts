"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import { notifyBackInStock } from "@/lib/stock-alerts";

const VALID_ORDER_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

const VALID_PAYMENT_STATUSES: PaymentStatus[] = ["PENDING", "PAID", "FAILED", "REFUNDED"];

export async function updateOrderStatus(orderId: string, formData: FormData) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized");
  }

  const rawStatus = (formData.get("orderStatus") || formData.get("status")) as string | null;
  if (!rawStatus || !VALID_ORDER_STATUSES.includes(rawStatus as OrderStatus)) {
    throw new Error("Invalid order status");
  }
  const orderStatus = rawStatus as OrderStatus;
  const adminNote = ((formData.get("note") as string) || "").trim().slice(0, 250);

  const stockTransitions: Array<{
    productId: string;
    previousStock: number;
    newStock: number;
  }> = [];

  await db.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) throw new Error("Order not found");
    if (order.orderStatus === orderStatus) return;

    // Check if we are transitioning to CANCELLED from a non-cancelled state
    if (orderStatus === "CANCELLED" && order.orderStatus !== "CANCELLED") {
      // Restore stock
      for (const item of order.items) {
        if (item.variantId) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { increment: item.quantity } },
          });
        } else {
          const currentProduct = await tx.product.findUnique({
            where: { id: item.productId },
            select: { stock: true },
          });
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { increment: item.quantity } },
          });
          if (currentProduct) {
            const newStock = currentProduct.stock + item.quantity;
            if (currentProduct.stock <= 0 && newStock > 0) {
              stockTransitions.push({
                productId: item.productId,
                previousStock: currentProduct.stock,
                newStock,
              });
            }
          }
        }
      }
    }

    // Handle transitioning back from CANCELLED to a valid state
    if (order.orderStatus === "CANCELLED" && orderStatus !== "CANCELLED") {
      // Deduct stock again
      for (const item of order.items) {
        if (item.variantId) {
          await tx.productVariant.update({
            where: { id: item.variantId },
            data: { stock: { decrement: item.quantity } },
          });
        } else {
          await tx.product.update({
            where: { id: item.productId },
            data: { stock: { decrement: item.quantity } },
          });
        }
      }
    }

    await tx.order.update({
      where: { id: orderId },
      data: {
        orderStatus,
        ...(orderStatus === "CANCELLED"
          ? { cancelReason: adminNote || "Cancelled by admin", cancelledAt: new Date() }
          : order.orderStatus === "CANCELLED"
          ? { cancelReason: null, cancelledAt: null }
          : {}),
      },
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        status: orderStatus,
        note: adminNote || `Status updated to ${orderStatus.replace(/_/g, " ")} by admin`,
      },
    });
  });

  for (const transition of stockTransitions) {
    await notifyBackInStock(
      transition.productId,
      transition.previousStock,
      transition.newStock
    );
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/stock-alerts");
  // Also revalidate user's order history
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
}

export async function updatePaymentStatus(orderId: string, formData: FormData) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized");
  }

  const rawStatus = formData.get("paymentStatus") as string | null;
  if (!rawStatus || !VALID_PAYMENT_STATUSES.includes(rawStatus as PaymentStatus)) {
    throw new Error("Invalid payment status");
  }
  const paymentStatus = rawStatus as PaymentStatus;

  await db.order.update({
    where: { id: orderId },
    data: { paymentStatus },
  });

  if (paymentStatus === "PAID") {
    await db.payment.updateMany({
      where: { orderId },
      data: { status: "PAID" },
    });
  } else if (paymentStatus === "REFUNDED") {
    await db.payment.updateMany({
      where: { orderId },
      data: { status: "REFUNDED" },
    });
  }

  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/orders");
  revalidatePath(`/orders/${orderId}`);
}
