"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  Sparkles,
  Check,
  ShoppingBag,
  Loader2,
  BadgePercent,
} from "lucide-react";
import { useCart } from "@/store/use-cart";
import { cn, formatPrice } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export type RoomBundleItemView = {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice: number | null;
  image: string;
  brand: string | null;
  stock: number;
  categoryName: string;
};

export type RoomBundleView = {
  id: string;
  name: string;
  description: string | null;
  discountPercent: number;
  minItems: number;
  isAuto: boolean;
  items: RoomBundleItemView[];
};

interface RoomBundleSectionProps {
  bundle: RoomBundleView;
  currentProductId: string;
}

export function RoomBundleSection({
  bundle,
  currentProductId,
}: RoomBundleSectionProps) {
  const { addItems } = useCart();
  const { status } = useSession();
  const [isAdding, setIsAdding] = useState(false);
  const inStockIds = useMemo(
    () => bundle.items.filter((item) => item.stock > 0).map((item) => item.id),
    [bundle.items]
  );
  const [selectedIds, setSelectedIds] = useState<string[]>(inStockIds);

  const selectedItems = bundle.items.filter((item) =>
    selectedIds.includes(item.id)
  );
  const selectedCount = selectedItems.length;
  const subtotal = selectedItems.reduce((sum, item) => sum + item.price, 0);
  const qualifies = selectedCount >= bundle.minItems;
  const discountAmount = qualifies
    ? Math.round((subtotal * bundle.discountPercent) / 100)
    : 0;
  const bundleTotal = Math.max(subtotal - discountAmount, 0);
  const piecesNeeded = Math.max(bundle.minItems - selectedCount, 0);

  const toggleItem = (item: RoomBundleItemView) => {
    if (item.stock <= 0) return;
    setSelectedIds((prev) =>
      prev.includes(item.id)
        ? prev.filter((id) => id !== item.id)
        : [...prev, item.id]
    );
  };

  const handleAddBundle = async () => {
    if (selectedItems.length === 0) return;
    setIsAdding(true);
    try {
      await addItems(
        selectedItems.map((item) => ({
          productId: item.id,
          name: item.name,
          price: item.price,
          image: item.image,
          brand: item.brand,
          quantity: 1,
        })),
        status === "authenticated"
      );
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <section className="container mx-auto px-4 md:px-8 pb-20 max-w-7xl">
      <div className="rounded-2xl border border-brand/25 bg-secondary/30 p-5 sm:p-7 md:p-9 space-y-7">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex items-center gap-2 text-brand">
              <Sparkles className="h-4 w-4" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em]">
                {bundle.isAuto ? "Complete the Look" : "Shop the Room"}
              </span>
            </div>
            <h2 className="text-2xl md:text-3xl font-light tracking-tight text-foreground">
              {bundle.name}
            </h2>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {bundle.description ||
                "Coordinated pieces chosen to bring the whole room together."}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start lg:self-end rounded-full border border-brand/30 bg-brand/10 px-4 py-2 text-xs font-semibold text-brand">
            <BadgePercent className="h-4 w-4" />
            Save {bundle.discountPercent}% when you add {bundle.minItems}+ pieces
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {bundle.items.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const isCurrent = item.id === currentProductId;
            const isSoldOut = item.stock <= 0;

            return (
              <div
                key={item.id}
                className={cn(
                  "group relative flex flex-col rounded-xl border bg-card overflow-hidden transition-all",
                  isSelected
                    ? "border-brand shadow-sm ring-1 ring-brand/30"
                    : "border-border/80 hover:border-brand/40",
                  isSoldOut && "opacity-70"
                )}
              >
                <button
                  type="button"
                  onClick={() => toggleItem(item)}
                  disabled={isSoldOut}
                  aria-pressed={isSelected}
                  aria-label={
                    isSoldOut
                      ? `${item.name} is sold out`
                      : `${isSelected ? "Remove" : "Add"} ${item.name}`
                  }
                  className="relative aspect-[4/3] w-full bg-muted/30 overflow-hidden text-left disabled:cursor-not-allowed"
                >
                  {item.image ? (
                    <Image
                      src={item.image}
                      alt={item.name}
                      fill
                      sizes="(max-width: 1024px) 50vw, 25vw"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-xs text-muted-foreground">
                      No image
                    </div>
                  )}

                  <span
                    className={cn(
                      "absolute top-2.5 left-2.5 h-6 w-6 rounded-full border flex items-center justify-center transition-colors",
                      isSelected
                        ? "bg-brand border-brand text-brand-foreground"
                        : "bg-background/90 border-border text-transparent"
                    )}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>

                  {isCurrent && (
                    <span className="absolute bottom-2.5 left-2.5 rounded-full bg-foreground text-background px-2.5 py-1 text-[9px] font-semibold uppercase tracking-widest">
                      This piece
                    </span>
                  )}

                  {isSoldOut && (
                    <span className="absolute top-2.5 right-2.5 rounded-full bg-destructive text-destructive-foreground px-2.5 py-1 text-[9px] font-semibold uppercase tracking-widest">
                      Sold out
                    </span>
                  )}
                </button>

                <div className="p-3.5 sm:p-4 flex flex-col gap-1 flex-1">
                  <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                    {item.categoryName}
                  </p>
                  <Link
                    href={`/product/${item.slug}`}
                    className="text-sm font-medium text-foreground hover:text-brand transition-colors line-clamp-1"
                  >
                    {item.name}
                  </Link>
                  <div className="flex items-baseline gap-2 mt-1 flex-wrap">
                    <span className="text-sm font-semibold text-foreground">
                      {formatPrice(item.price)}
                    </span>
                    {item.comparePrice && item.comparePrice > item.price && (
                      <span className="text-xs text-muted-foreground line-through">
                        {formatPrice(item.comparePrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-5 border-t border-border/70">
          <div className="space-y-1.5">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="text-xs uppercase tracking-widest text-muted-foreground font-medium">
                {selectedCount} {selectedCount === 1 ? "piece" : "pieces"} selected
              </span>
              <span className="text-lg font-semibold text-foreground">
                {formatPrice(bundleTotal)}
              </span>
              {discountAmount > 0 && (
                <>
                  <span className="text-sm text-muted-foreground line-through">
                    {formatPrice(subtotal)}
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    You save {formatPrice(discountAmount)}
                  </span>
                </>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              {qualifies
                ? `Room bundle discount of ${bundle.discountPercent}% applied automatically in cart & checkout.`
                : piecesNeeded > 0
                ? `Add ${piecesNeeded} more ${piecesNeeded === 1 ? "piece" : "pieces"} to unlock ${bundle.discountPercent}% off.`
                : `Select at least ${bundle.minItems} pieces to unlock the bundle price.`}
            </p>
          </div>

          <Button
            type="button"
            size="lg"
            onClick={handleAddBundle}
            disabled={isAdding || selectedItems.length === 0}
            className="rounded-none h-12 px-7 text-xs uppercase tracking-widest font-semibold bg-foreground text-background hover:bg-foreground/90 gap-2 w-full sm:w-auto"
          >
            {isAdding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ShoppingBag className="h-4 w-4" />
            )}
            Add Entire Room to Cart
          </Button>
        </div>
      </div>
    </section>
  );
}
