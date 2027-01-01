"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import {
  CANCELLABLE_STATUSES,
  RETURN_WINDOW_DAYS,
  getReturnEligibility,
} from "@/lib/orders";
import { notifyBackInStock } from "@/lib/stock-alerts";
import { reverseOrderRewards } from "@/lib/loyalty";

export async function cancelOrderAction(orderId: string, reason?: string) {
  try {
    const session = await auth();

    if (!session?.user?.id) {
      return { error: "Please log in to manage your order." };
    }

    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
      },
    });

    if (!order) {
      return { error: "Order not found." };
    }

    // Only owner or admin can cancel
    if (order.userId !== session.user.id && session.user.role !== "ADMIN") {
      return { error: "Unauthorized to cancel this order." };
    }

    // Customers can cancel any time before the order is shipped
    if (!CANCELLABLE_STATUSES.includes(order.orderStatus)) {
      if (order.orderStatus === "CANCELLED") {
        return { error: "This order has already been cancelled." };
      }
      return {
        error: `This order is already ${order.orderStatus
          .toLowerCase()
          .replace(/_/g, " ")} and can no longer be cancelled. You can request a return after delivery.`,
      };
    }

    const cleanReason = (reason || "").trim().slice(0, 300) || "Customer requested cancellation";
    const stockTransitions: Array<{
      productId: string;
      previousStock: number;
      newStock: number;
    }> = [];

    // Execute cancellation & stock restoration in a transaction
    await db.$transaction(async (tx) => {
      // 1. Update order status
      await tx.order.update({
        where: { id: orderId },
        data: {
          orderStatus: "CANCELLED",
          paymentStatus: order.paymentStatus === "PAID" ? "REFUNDED" : order.paymentStatus,
          cancelReason: cleanReason,
          cancelledAt: new Date(),
        },
      });

      await tx.orderStatusHistory.create({
        data: {
          orderId,
          status: "CANCELLED",
          note: `Cancelled by ${session.user.role === "ADMIN" ? "admin" : "customer"}: ${cleanReason}`,
        },
      });

      // Return redeemed reward points (and reverse any earned points)
      await reverseOrderRewards(
        tx,
        {
          id: order.id,
          userId: order.userId,
          orderNumber: order.orderNumber,
          pointsRedeemed: order.pointsRedeemed,
          pointsEarned: order.pointsEarned,
        },
        "Order cancelled"
      );

      // 2. Restore stock for each order item
      for (const item of order.items) {
        if (item.variantId) {
          const currentVariant = await tx.productVariant.findUnique({
            where: { id: item.variantId },
          });

          if (currentVariant) {
            const restoredStock = currentVariant.stock + item.quantity;
            await tx.productVariant.update({
              where: { id: item.variantId },
              data: { stock: restoredStock },
            });

            await tx.inventoryTransaction.create({
              data: {
                productId: item.productId,
                variantId: item.variantId,
                previousStock: currentVariant.stock,
                changedAmount: item.quantity,
                newStock: restoredStock,
                reason: `Customer Order #${order.orderNumber} Cancelled: ${cleanReason}`,
                userId: session.user.id,
              },
            });
          }
        } else {
          // Restore main product stock only if not a variant
          const currentProduct = await tx.product.findUnique({
            where: { id: item.productId },
          });

          if (currentProduct) {
            const restoredStock = currentProduct.stock + item.quantity;
            await tx.product.update({
              where: { id: item.productId },
              data: { stock: restoredStock },
            });

            await tx.inventoryTransaction.create({
              data: {
                productId: item.productId,
                previousStock: currentProduct.stock,
                changedAmount: item.quantity,
                newStock: restoredStock,
                reason: `Customer Order #${order.orderNumber} Cancelled: ${cleanReason}`,
                userId: session.user.id,
              },
            });

            if (currentProduct.stock <= 0 && restoredStock > 0) {
              stockTransitions.push({
                productId: item.productId,
                previousStock: currentProduct.stock,
                newStock: restoredStock,
              });
            }
          }
        }
      }
    });

    for (const transition of stockTransitions) {
      await notifyBackInStock(
        transition.productId,
        transition.previousStock,
        transition.newStock
      );
    }

    revalidatePath(`/orders/${orderId}`);
    revalidatePath("/orders");
    revalidatePath("/admin/orders");
    revalidatePath(`/admin/orders/${orderId}`);
    revalidatePath("/admin/inventory");
    revalidatePath("/admin/stock-alerts");
    revalidatePath("/admin/rewards");
    revalidatePath("/rewards");
    revalidatePath("/profile");

    return { success: true };
  } catch (error) {
    console.error("Failed to cancel order:", error);
    return { error: "An unexpected error occurred while cancelling your order." };
  }
}

export interface ReturnRequestInput {
  orderId: string;
  type: "RETURN" | "REPLACEMENT";
  reason: string;
  description?: string;
  images?: string[];
}

export async function submitReturnRequestAction(input: ReturnRequestInput) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return { error: "Please log in to request a return or replacement." };
    }

    const type = input.type === "REPLACEMENT" ? "REPLACEMENT" : "RETURN";
    const reason = (input.reason || "").trim();
    const description = (input.description || "").trim().slice(0, 1000);
    const images = Array.isArray(input.images)
      ? input.images
          .filter(
            (url): url is string =>
              typeof url === "string" &&
              (url.startsWith("https://") || url.startsWith("http://") || url.startsWith("/api/uploads/"))
          )
          .slice(0, 4)
      : [];

    if (reason.length < 3) {
      return { error: "Please select a reason for your request." };
    }

    const order = await db.order.findUnique({
      where: { id: input.orderId },
      include: {
        statusHistory: { orderBy: { createdAt: "asc" } },
        returnRequests: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!order) {
      return { error: "Order not found." };
    }

    if (order.userId !== session.user.id) {
      return { error: "You can only request a return for your own orders." };
    }

    if (order.orderStatus !== "DELIVERED") {
      return {
        error: "Returns and replacements can only be requested after the order is delivered.",
      };
    }

    const eligibility = getReturnEligibility(order);
    if (!eligibility.withinWindow) {
      return {
        error: `The ${RETURN_WINDOW_DAYS}-day return window for this order has closed. Please contact support for assistance.`,
      };
    }

    const activeRequest = order.returnRequests.find(
      (request) => request.status === "PENDING" || request.status === "APPROVED"
    );
    if (activeRequest) {
      return {
        error:
          activeRequest.status === "APPROVED"
            ? "A return/replacement request for this order has already been approved."
            : "You already have a pending return/replacement request for this order.",
      };
    }

    const request = await db.returnRequest.create({
      data: {
        orderId: order.id,
        userId: session.user.id,
        type,
        reason: reason.slice(0, 150),
        description: description || null,
        images,
      },
    });

    revalidatePath(`/orders/${order.id}`);
    revalidatePath("/orders");
    revalidatePath("/admin/returns");
    revalidatePath(`/admin/orders/${order.id}`);

    return { success: true, requestId: request.id };
  } catch (error) {
    console.error("Failed to submit return request:", error);
    return { error: "Could not submit your request right now. Please try again." };
  }
}
