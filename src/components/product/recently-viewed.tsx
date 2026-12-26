"use client";

import { useCallback, useEffect, useState } from "react";
import { History, Trash2 } from "lucide-react";
import { ProductCard } from "./product-card";
import {
  clearRecentlyViewed,
  getRecentlyViewedIds,
  RECENTLY_VIEWED_EVENT,
} from "@/lib/recently-viewed";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";

interface RecentlyViewedProps {
  excludeId?: string;
  limit?: number;
  title?: string;
  subtitle?: string;
  className?: string;
}

export function RecentlyViewed({
  excludeId,
  limit = 5,
  title = "Recently Viewed",
  subtitle = "Pieces you've explored recently — pick up where you left off.",
  className,
}: RecentlyViewedProps) {
  const mounted = useMounted();
  const [products, setProducts] = useState<any[]>([]);

  const loadProducts = useCallback(async () => {
    const ids = getRecentlyViewedIds()
      .filter((id) => id !== excludeId)
      .slice(0, limit);

    if (ids.length === 0) {
      setProducts([]);
      return;
    }

    try {
      const res = await fetch(`/api/products/recent?ids=${encodeURIComponent(ids.join(","))}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed to fetch recently viewed products");
      const data = await res.json();
      setProducts(Array.isArray(data.products) ? data.products : []);
    } catch (error) {
      console.error("Recently viewed load error:", error);
      setProducts([]);
    }
  }, [excludeId, limit]);

  useEffect(() => {
    if (!mounted) return;
    loadProducts();

    const handleUpdate = () => {
      loadProducts();
    };
    window.addEventListener(RECENTLY_VIEWED_EVENT, handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener(RECENTLY_VIEWED_EVENT, handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [mounted, loadProducts]);

  if (!mounted || products.length === 0) return null;

  const handleClear = () => {
    clearRecentlyViewed();
    setProducts([]);
  };

  return (
    <section className={cn("py-16 md:py-20 px-4 sm:px-6 md:px-8 border-t border-border/70 bg-background", className)}>
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-brand mb-2">
              <History className="h-3.5 w-3.5" />
              <span>Continue Browsing</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-light tracking-tight text-foreground">
              {title}
            </h2>
            <p className="text-muted-foreground text-sm sm:text-base font-light mt-1">
              {subtitle}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 self-start sm:self-auto text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear history
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3.5 sm:gap-4 md:gap-5">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
