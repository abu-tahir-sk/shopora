"use client";

import { useRouter } from "next/navigation";
import { X, Trash2 } from "lucide-react";
import { useCompare } from "@/store/use-compare";

interface CompareRemoveButtonProps {
  productId: string;
  remainingIds: string[];
  variant?: "icon" | "clear";
}

export function CompareRemoveButton({
  productId,
  remainingIds,
  variant = "icon",
}: CompareRemoveButtonProps) {
  const router = useRouter();
  const remove = useCompare((state) => state.remove);
  const clear = useCompare((state) => state.clear);

  if (variant === "clear") {
    return (
      <button
        type="button"
        onClick={() => {
          clear();
          router.push("/products");
        }}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
      >
        <Trash2 className="h-3.5 w-3.5" />
        Clear comparison
      </button>
    );
  }

  return (
    <button
      type="button"
      aria-label="Remove from comparison"
      title="Remove from comparison"
      onClick={() => {
        remove(productId);
        if (remainingIds.length > 0) {
          router.replace(`/compare?ids=${remainingIds.join(",")}`);
        } else {
          router.push("/compare");
        }
      }}
      className="absolute top-2.5 right-2.5 z-20 h-8 w-8 rounded-full bg-white/95 dark:bg-card/95 border border-border/70 shadow-sm flex items-center justify-center text-muted-foreground hover:text-destructive hover:border-destructive/40 hover:scale-105 transition-all"
    >
      <X className="h-4 w-4" />
    </button>
  );
}
