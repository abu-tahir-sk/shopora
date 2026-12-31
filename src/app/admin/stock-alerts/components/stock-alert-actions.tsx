"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Send,
  Loader2,
  Trash2,
  XCircle,
  MessageCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import {
  cancelStockAlert,
  deleteStockAlert,
  sendStockAlertNow,
} from "../actions";

interface StockAlertActionsProps {
  alertId: string;
  status: "ACTIVE" | "NOTIFIED" | "FAILED" | "CANCELLED";
  channel: "EMAIL" | "WHATSAPP";
  phone: string | null;
  whatsappMessage: string;
}

export function StockAlertActions({
  alertId,
  status,
  channel,
  phone,
  whatsappMessage,
}: StockAlertActionsProps) {
  const router = useRouter();
  const [sending, setSending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSend = async () => {
    setSending(true);
    try {
      const res = await sendStockAlertNow(alertId);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Alert sent successfully");
        router.refresh();
      }
    } catch (error) {
      console.error("Send alert error:", error);
      toast.error("Could not send the alert.");
    } finally {
      setSending(false);
    }
  };

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await cancelStockAlert(alertId);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Alert cancelled");
        router.refresh();
      }
    } finally {
      setCancelling(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Delete this alert permanently?")) return;
    setDeleting(true);
    try {
      const res = await deleteStockAlert(alertId);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Alert deleted");
        router.refresh();
      }
    } finally {
      setDeleting(false);
    }
  };

  const canSend = status === "ACTIVE" || status === "FAILED";
  const busy = sending || cancelling || deleting;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canSend && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={handleSend}
          className="rounded-full text-xs gap-1.5"
        >
          {sending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
          Send Now
        </Button>
      )}

      {channel === "WHATSAPP" && phone && status !== "CANCELLED" && (
        <Button
          asChild
          size="sm"
          variant="outline"
          className="rounded-full text-xs gap-1.5 border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-700"
        >
          <a
            href={`https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(
              whatsappMessage
            )}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            WhatsApp
          </a>
        </Button>
      )}

      {canSend && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={handleCancel}
          className="rounded-full text-xs gap-1.5"
        >
          {cancelling ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <XCircle className="h-3.5 w-3.5" />
          )}
          Cancel
        </Button>
      )}

      <Button
        type="button"
        size="icon-sm"
        variant="ghost"
        disabled={busy}
        onClick={handleDelete}
        title="Delete alert"
        className="text-muted-foreground hover:text-destructive"
      >
        {deleting ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Trash2 className="h-3.5 w-3.5" />
        )}
        <span className="sr-only">Delete alert</span>
      </Button>
    </div>
  );
}
