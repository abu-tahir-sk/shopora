"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { GitCompareArrows, ArrowRight } from "lucide-react";
import { useCompare } from "@/store/use-compare";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function CompareEmptyState() {
  const mounted = useMounted();
  const router = useRouter();
  const items = useCompare((state) => state.items);

  useEffect(() => {
    if (mounted && items.length > 0) {
      router.replace(`/compare?ids=${items.map((item) => item.id).join(",")}`);
    }
  }, [mounted, items, router]);

  return (
    <div className="py-16 md:py-24 text-center bg-card rounded-3xl border border-dashed border-border px-6">
      <div className="mx-auto h-16 w-16 rounded-2xl bg-brand/10 text-brand flex items-center justify-center mb-5">
        <GitCompareArrows className="h-8 w-8" />
      </div>
      <h2 className="text-2xl md:text-3xl font-light tracking-tight mb-2">
        Nothing to compare yet
      </h2>
      <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed mb-7">
        Tap the <span className="font-medium text-foreground">Compare</span> button on any 2 or 3
        product cards to see prices, dimensions, materials, warranty, colours and ratings side by side.
      </p>
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
        <Link
          href="/products"
          className={cn(
            buttonVariants(),
            "rounded-full px-6 h-11 text-xs uppercase tracking-widest font-semibold"
          )}
        >
          Browse Products
          <ArrowRight className="h-3.5 w-3.5 ml-2" />
        </Link>
        <Link
          href="/categories"
          className={cn(
            buttonVariants({ variant: "outline" }),
            "rounded-full px-6 h-11 text-xs uppercase tracking-widest font-semibold"
          )}
        >
          Explore Categories
        </Link>
      </div>
    </div>
  );
}
