import type { OrderStatus } from "@prisma/client";

export const RETURN_WINDOW_DAYS = 7;

export const CANCELLABLE_STATUSES: OrderStatus[] = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
];

export const TIMELINE_STEPS: Array<{
  key: string;
  label: string;
  description: string;
  status: OrderStatus;
}> = [
  {
    key: "PLACED",
    label: "Order Placed",
    description: "We received your order",
    status: "PENDING",
  },
  {
    key: "CONFIRMED",
    label: "Confirmed",
    description: "Order confirmed by our team",
    status: "CONFIRMED",
  },
  {
    key: "SHIPPED",
    label: "Shipped",
    description: "Handed over to our delivery partner",
    status: "SHIPPED",
  },
  {
    key: "OUT_FOR_DELIVERY",
    label: "Out for Delivery",
    description: "Your order is arriving today",
    status: "OUT_FOR_DELIVERY",
  },
  {
    key: "DELIVERED",
    label: "Delivered",
    description: "Delivered to your doorstep",
    status: "DELIVERED",
  },
];

/** Returns the step index (0-4) for an order status. PROCESSING maps to Confirmed. */
export function getTimelineStepIndex(status: OrderStatus): number {
  switch (status) {
    case "PENDING":
      return 0;
    case "CONFIRMED":
    case "PROCESSING":
      return 1;
    case "SHIPPED":
      return 2;
    case "OUT_FOR_DELIVERY":
      return 3;
    case "DELIVERED":
      return 4;
    default:
      return -1;
  }
}

interface HistoryLike {
  status: OrderStatus;
  createdAt: Date | string;
  note?: string | null;
}

interface OrderLike {
  orderStatus: OrderStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  statusHistory?: HistoryLike[];
}

export function getDeliveredAt(order: OrderLike): Date | null {
  const delivered = [...(order.statusHistory || [])]
    .filter((entry) => entry.status === "DELIVERED")
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
  if (delivered) return new Date(delivered.createdAt);
  if (order.orderStatus === "DELIVERED") return new Date(order.updatedAt);
  return null;
}

export function getReturnDeadline(deliveredAt: Date): Date {
  const deadline = new Date(deliveredAt);
  deadline.setDate(deadline.getDate() + RETURN_WINDOW_DAYS);
  return deadline;
}

export function getReturnEligibility(order: OrderLike): {
  delivered: boolean;
  withinWindow: boolean;
  deliveredAt: Date | null;
  deadline: Date | null;
} {
  const deliveredAt = getDeliveredAt(order);
  const delivered = order.orderStatus === "DELIVERED" && Boolean(deliveredAt);
  const deadline = deliveredAt ? getReturnDeadline(deliveredAt) : null;
  const withinWindow = Boolean(deadline && Date.now() <= deadline.getTime());
  return { delivered, withinWindow, deliveredAt, deadline };
}
