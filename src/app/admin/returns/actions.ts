"use server";

import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { reverseOrderRewards } from "@/lib/loyalty";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function approveReturnRequest(requestId: string, adminNote?: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    const request = await db.returnRequest.findUnique({
      where: { id: requestId },
      include: {
        order: {
          select: {
            id: true,
            userId: true,
            orderNumber: true,
            paymentStatus: true,
            pointsRedeemed: true,
            pointsEarned: true,
          },
        },
      },
    });

    if (!request) return { error: "Return request not found." };
    if (request.status !== "PENDING") {
      return { error: "This request has already been processed." };
    }

    const note =
      (adminNote || "").trim().slice(0, 500) ||
      "Your request has been approved. Our team will contact you shortly to arrange the next steps.";

    await db.$transaction(async (tx) => {
      await tx.returnRequest.update({
        where: { id: requestId },
        data: { status: "APPROVED", adminNote: note },
      });

      // For prepaid orders, initiate the refund status as soon as the return is approved
      if (request.order.paymentStatus === "PAID") {
        await tx.order.update({
          where: { id: request.orderId },
          data: { paymentStatus: "REFUNDED" },
        });
        await tx.payment.updateMany({
          where: { orderId: request.orderId },
          data: { status: "REFUNDED" },
        });
      }

      // Return redeemed points and reverse points earned from the returned order
      await reverseOrderRewards(
        tx,
        {
          id: request.order.id,
          userId: request.order.userId,
          orderNumber: request.order.orderNumber,
          pointsRedeemed: request.order.pointsRedeemed,
          pointsEarned: request.order.pointsEarned,
        },
        "Return approved"
      );
    });

    revalidatePath("/admin/returns");
    revalidatePath(`/admin/orders/${request.orderId}`);
    revalidatePath("/admin/orders");
    revalidatePath("/orders");
    revalidatePath(`/orders/${request.orderId}`);
    revalidatePath("/rewards");
    revalidatePath("/profile");

    return { success: true };
  } catch (error) {
    console.error("Approve return request error:", error);
    return { error: "Failed to approve the return request." };
  }
}

export async function rejectReturnRequest(requestId: string, adminNote?: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    const request = await db.returnRequest.findUnique({
      where: { id: requestId },
      select: { id: true, orderId: true, status: true },
    });

    if (!request) return { error: "Return request not found." };
    if (request.status !== "PENDING") {
      return { error: "This request has already been processed." };
    }

    const note =
      (adminNote || "").trim().slice(0, 500) ||
      "Your return request could not be approved. Please contact our concierge for more details.";

    await db.returnRequest.update({
      where: { id: requestId },
      data: { status: "REJECTED", adminNote: note },
    });

    revalidatePath("/admin/returns");
    revalidatePath(`/admin/orders/${request.orderId}`);
    revalidatePath("/orders");
    revalidatePath(`/orders/${request.orderId}`);

    return { success: true };
  } catch (error) {
    console.error("Reject return request error:", error);
    return { error: "Failed to reject the return request." };
  }
}
