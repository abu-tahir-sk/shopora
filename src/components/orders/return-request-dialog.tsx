"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  RotateCcw,
  RefreshCcw,
  Camera,
  X,
  Loader2,
  AlertTriangle,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { submitReturnRequestAction } from "@/app/actions/orders";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const RETURN_REASONS = [
  "Item arrived damaged",
  "Item is defective or faulty",
  "Wrong item delivered",
  "Item does not match description",
  "Missing parts or accessories",
  "Changed my mind",
  "Other",
];

interface ReturnRequestDialogProps {
  orderId: string;
  orderNumber: string;
}

export function ReturnRequestDialog({ orderId, orderNumber }: ReturnRequestDialogProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"RETURN" | "REPLACEMENT">("RETURN");
  const [reason, setReason] = useState("");
  const [description, setDescription] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const resetForm = () => {
    setType("RETURN");
    setReason("");
    setDescription("");
    setImages([]);
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    const remainingSlots = 4 - images.length;
    if (remainingSlots <= 0) {
      toast.error("You can upload up to 4 photos.");
      return;
    }

    const selected = Array.from(files).slice(0, remainingSlots);
    setUploading(true);

    try {
      const uploaded: string[] = [];
      for (const file of selected) {
        if (!file.type.startsWith("image/")) {
          toast.error(`${file.name} is not an image.`);
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          toast.error(`${file.name} is larger than 5MB.`);
          continue;
        }
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/returns/upload", {
          method: "POST",
          body: formData,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          toast.error(data.error || `Failed to upload ${file.name}`);
          continue;
        }
        if (data.url) uploaded.push(data.url);
      }
      if (uploaded.length > 0) {
        setImages((prev) => [...prev, ...uploaded].slice(0, 4));
        toast.success(
          uploaded.length === 1 ? "Photo uploaded" : `${uploaded.length} photos uploaded`
        );
      }
    } catch (error) {
      console.error("Return photo upload error:", error);
      toast.error("Failed to upload photos. Please try again.");
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmit = async () => {
    if (!reason) {
      toast.error("Please select a reason for your request.");
      return;
    }
    if (reason === "Other" && description.trim().length < 5) {
      toast.error("Please describe the issue briefly.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitReturnRequestAction({
        orderId,
        type,
        reason,
        description,
        images,
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          type === "REPLACEMENT"
            ? "Replacement request submitted successfully."
            : "Return request submitted successfully.",
          { description: "Our team will review your request within 24–48 hours." }
        );
        setOpen(false);
        resetForm();
        router.refresh();
      }
    } catch (error) {
      console.error("Return request submit error:", error);
      toast.error("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (submitting || uploading) return;
        setOpen(nextOpen);
      }}
    >
      <DialogTrigger
        render={
          <Button
            variant="outline"
            size="sm"
            className="rounded-full text-xs gap-1.5 border-brand/40 text-brand hover:bg-brand/10 hover:text-brand"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Return / Replacement
          </Button>
        }
      />

      <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto custom-scrollbar p-0 gap-0">
        <DialogHeader className="p-5 pb-4 border-b border-border bg-secondary/30 space-y-1.5 text-left">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0">
              <RotateCcw className="h-4 w-4" />
            </div>
            <div>
              <DialogTitle className="text-lg font-semibold tracking-tight">
                Return or Replacement Request
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Order #{orderNumber} · 7-day easy returns
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="p-5 space-y-5">
          {/* Request type */}
          <div className="space-y-2">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              What would you like?
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setType("RETURN")}
                className={cn(
                  "rounded-xl border p-3 text-left transition-all",
                  type === "RETURN"
                    ? "border-brand bg-brand/10 ring-1 ring-brand/30"
                    : "border-border hover:border-brand/40 bg-card"
                )}
              >
                <RotateCcw
                  className={cn(
                    "h-4 w-4 mb-1.5",
                    type === "RETURN" ? "text-brand" : "text-muted-foreground"
                  )}
                />
                <p className="text-sm font-semibold text-foreground">Return</p>
                <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                  Send the item back for a refund
                </p>
              </button>
              <button
                type="button"
                onClick={() => setType("REPLACEMENT")}
                className={cn(
                  "rounded-xl border p-3 text-left transition-all",
                  type === "REPLACEMENT"
                    ? "border-brand bg-brand/10 ring-1 ring-brand/30"
                    : "border-border hover:border-brand/40 bg-card"
                )}
              >
                <RefreshCcw
                  className={cn(
                    "h-4 w-4 mb-1.5",
                    type === "REPLACEMENT" ? "text-brand" : "text-muted-foreground"
                  )}
                />
                <p className="text-sm font-semibold text-foreground">Replacement</p>
                <p className="text-[11px] text-muted-foreground leading-snug mt-0.5">
                  Get a new piece delivered instead
                </p>
              </button>
            </div>
          </div>

          {/* Reason */}
          <div className="space-y-2">
            <label
              htmlFor="return-reason"
              className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Reason <span className="text-destructive">*</span>
            </label>
            <select
              id="return-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              disabled={submitting}
              className="w-full h-11 rounded-xl border border-input bg-background px-3 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-brand/40"
            >
              <option value="">Select a reason</option>
              {RETURN_REASONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <label
              htmlFor="return-description"
              className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              Tell us more {reason === "Other" ? <span className="text-destructive">*</span> : "(Optional)"}
            </label>
            <textarea
              id="return-description"
              rows={3}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              disabled={submitting}
              maxLength={1000}
              placeholder="Share a few details about the issue so we can resolve it quickly..."
              className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand/40 resize-none"
            />
            <p className="text-[10px] text-muted-foreground text-right">{description.length}/1000</p>
          </div>

          {/* Photos */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Add Photos (Optional)
              </label>
              <span className="text-[10px] text-muted-foreground">{images.length}/4</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(event) => handleFiles(event.target.files)}
            />

            {images.length > 0 && (
              <div className="grid grid-cols-4 gap-2">
                {images.map((url, index) => (
                  <div
                    key={url}
                    className="relative aspect-square rounded-lg overflow-hidden border border-border bg-muted"
                  >
                    <Image
                      src={url}
                      alt={`Return photo ${index + 1}`}
                      fill
                      sizes="100px"
                      className="object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((item) => item !== url))}
                      disabled={submitting}
                      aria-label="Remove photo"
                      className="absolute top-1 right-1 h-5 w-5 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {images.length < 4 && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading || submitting}
                className="w-full rounded-xl border border-dashed border-border hover:border-brand/60 hover:bg-brand/[0.03] py-3.5 flex flex-col items-center justify-center gap-1 text-muted-foreground hover:text-foreground transition-colors disabled:opacity-60"
              >
                {uploading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin text-brand" />
                    <span className="text-xs">Uploading photos...</span>
                  </>
                ) : (
                  <>
                    <Camera className="h-5 w-5 text-brand" />
                    <span className="text-xs font-medium">Upload photos of the item</span>
                    <span className="text-[10px]">JPG, PNG or WEBP · max 4 photos · 5MB each</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-secondary/40 border border-border/70 p-3 text-[11px] text-muted-foreground leading-relaxed">
            <ShieldCheck className="h-4 w-4 text-brand shrink-0 mt-0.5" />
            <span>
              Items must be in their original condition and packaging. Our team reviews every
              request within 24–48 hours and arranges free pickup for approved returns.
            </span>
          </div>
        </div>

        <DialogFooter className="p-4 border-t border-border bg-secondary/20 gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setOpen(false)}
            disabled={submitting || uploading}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSubmit}
            disabled={submitting || uploading}
            className="bg-brand text-white hover:bg-brand/90"
          >
            {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {type === "REPLACEMENT" ? "Submit Replacement Request" : "Submit Return Request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
