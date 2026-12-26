"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { approveReturnRequest, rejectReturnRequest } from "@/app/admin/returns/actions";
import { toast } from "sonner";

interface ReturnRequestActionsProps {
  requestId: string;
  orderNumber: string;
  compact?: boolean;
}

export function ReturnRequestActions({
  requestId,
  orderNumber,
  compact = false,
}: ReturnRequestActionsProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"APPROVE" | "REJECT">("APPROVE");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);

  const openDialog = (nextMode: "APPROVE" | "REJECT") => {
    setMode(nextMode);
    setNote("");
    setOpen(true);
  };

  const handleConfirm = async () => {
    setLoading(true);
    try {
      const res =
        mode === "APPROVE"
          ? await approveReturnRequest(requestId, note)
          : await rejectReturnRequest(requestId, note);

      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          mode === "APPROVE"
            ? `Return request for #${orderNumber} approved.`
            : `Return request for #${orderNumber} rejected.`
        );
        setOpen(false);
        router.refresh();
      }
    } catch (error) {
      console.error("Return action error:", error);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          size={compact ? "sm" : "default"}
          variant="outline"
          onClick={() => openDialog("APPROVE")}
          className="rounded-full text-xs gap-1.5 border-emerald-500/40 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10 hover:text-emerald-700"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          Approve
        </Button>
        <Button
          type="button"
          size={compact ? "sm" : "default"}
          variant="outline"
          onClick={() => openDialog("REJECT")}
          className="rounded-full text-xs gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <XCircle className="h-3.5 w-3.5" />
          Reject
        </Button>
      </div>

      <Dialog
        open={open}
        onOpenChange={(nextOpen) => {
          if (!loading) setOpen(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="space-y-2 text-left">
            <div
              className={`h-10 w-10 rounded-full flex items-center justify-center mb-1 ${
                mode === "APPROVE"
                  ? "bg-emerald-500/10 text-emerald-600"
                  : "bg-destructive/10 text-destructive"
              }`}
            >
              {mode === "APPROVE" ? (
                <CheckCircle2 className="h-5 w-5" />
              ) : (
                <XCircle className="h-5 w-5" />
              )}
            </div>
            <DialogTitle className="text-xl font-medium">
              {mode === "APPROVE" ? "Approve" : "Reject"} return request?
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground leading-relaxed">
              {mode === "APPROVE"
                ? `Approving will notify the customer for order #${orderNumber}. Prepaid orders are marked as refunded automatically.`
                : `Rejecting will close this request for order #${orderNumber}. The customer will see your note.`}
            </DialogDescription>
          </DialogHeader>

          <div className="py-2 space-y-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Note to customer {mode === "REJECT" ? "(Recommended)" : "(Optional)"}
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={500}
              placeholder={
                mode === "APPROVE"
                  ? "e.g. Approved. Our pickup team will call you within 24 hours."
                  : "e.g. Photos show signs of use, which is outside our return policy."
              }
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={handleConfirm}
              disabled={loading}
              className={
                mode === "APPROVE"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-destructive hover:bg-destructive/90 text-white"
              }
            >
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {mode === "APPROVE" ? "Confirm Approval" : "Confirm Rejection"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
