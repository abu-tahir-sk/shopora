"use client";

import { GitCompareArrows, Check } from "lucide-react";
import { toast } from "sonner";
import { useCompare, MAX_COMPARE_ITEMS } from "@/store/use-compare";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";

interface CompareButtonProps {
  product: {
    id: string;
    name: string;
    slug: string;
    price: number;
    image: string;
    brand?: string | null;
  };
  className?: string;
}

export function CompareButton({ product, className }: CompareButtonProps) {
  const mounted = useMounted();
  const items = useCompare((state) => state.items);
  const toggle = useCompare((state) => state.toggle);
  const isSelected = mounted && items.some((item) => item.id === product.id);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const result = toggle({
      id: product.id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      image: product.image,
      brand: product.brand ?? null,
    });

    if (result === "added") {
      toast.success(`Added "${product.name}" to compare`, {
        description: "Select up to 3 products and compare them side by side.",
      });
    } else if (result === "removed") {
      toast.info(`Removed "${product.name}" from compare`);
    } else {
      toast.error(`You can compare up to ${MAX_COMPARE_ITEMS} products at a time.`);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={isSelected}
      title={isSelected ? "Remove from compare" : "Add to compare"}
      className={cn(
        "inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shadow-sm backdrop-blur-md transition-all duration-200 hover:scale-[1.03] active:scale-95",
        isSelected
          ? "bg-brand text-white border-brand hover:bg-brand/90"
          : "bg-white/95 dark:bg-card/95 text-foreground border-border/70 hover:border-brand hover:text-brand",
        className
      )}
    >
      {isSelected ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <GitCompareArrows className="h-3.5 w-3.5" />
      )}
      <span>{isSelected ? "Comparing" : "Compare"}</span>
      {isSelected && (
        <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-white/25 px-1 text-[9px] font-bold">
          {items.findIndex((item) => item.id === product.id) + 1}
        </span>
      )}
    </button>
  );
}
