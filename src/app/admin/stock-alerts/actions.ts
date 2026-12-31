"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { revalidatePath } from "next/cache";
import { retryStockAlert } from "@/lib/stock-alerts";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

export async function sendStockAlertNow(alertId: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    const result = await retryStockAlert(alertId);
    revalidatePath("/admin/stock-alerts");
    if (!result.success) {
      return { error: result.error || "Could not send the alert." };
    }
    return { success: true };
  } catch (error) {
    console.error("Send stock alert error:", error);
    return { error: "Could not send the alert right now." };
  }
}

export async function cancelStockAlert(alertId: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    await db.stockAlert.update({
      where: { id: alertId },
      data: { status: "CANCELLED", lastError: null },
    });
    revalidatePath("/admin/stock-alerts");
    return { success: true };
  } catch (error) {
    console.error("Cancel stock alert error:", error);
    return { error: "Could not cancel the alert." };
  }
}

export async function deleteStockAlert(alertId: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    await db.stockAlert.delete({ where: { id: alertId } });
    revalidatePath("/admin/stock-alerts");
    return { success: true };
  } catch (error) {
    console.error("Delete stock alert error:", error);
    return { error: "Could not delete the alert." };
  }
}
