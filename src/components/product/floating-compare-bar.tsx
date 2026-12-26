"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { GitCompareArrows, X, Trash2, ArrowRight } from "lucide-react";
import { useCompare } from "@/store/use-compare";
import { useMounted } from "@/hooks/use-mounted";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

export function FloatingCompareBar() {
  const mounted = useMounted();
  const pathname = usePathname();
  const router = useRouter();
  const items = useCompare((state) => state.items);
  const remove = useCompare((state) => state.remove);
  const clear = useCompare((state) => state.clear);

  if (!mounted || items.length === 0 || pathname?.startsWith("/compare") || pathname?.startsWith("/admin")) {
    return null;
  }

  const canCompare = items.length >= 2;
  const compareUrl = `/compare?ids=${items.map((item) => item.id).join(",")}`;

  return (
    <div className="fixed bottom-4 left-4 right-20 md:left-1/2 md:right-auto md:-translate-x-1/2 md:w-[min(620px,calc(100vw-11rem))] z-40 animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="rounded-2xl border border-border/80 bg-card/95 backdrop-blur-xl shadow-2xl shadow-black/10 px-3 py-2.5 sm:px-4 sm:py-3 flex items-center gap-2.5 sm:gap-3">
        {/* Selected product thumbs */}
        <div className="flex items-center -space-x-2 shrink-0">
          {items.map((item) => (
            <div
              key={item.id}
              className="relative h-10 w-10 sm:h-11 sm:w-11 rounded-xl border-2 border-card bg-muted overflow-hidden shadow-sm"
              title={item.name}
            >
              {item.image ? (
                <div
                  className="absolute inset-0 bg-cover bg-center"
                  style={{ backgroundImage: `url("${item.image}")` }}
                />
              ) : null}
            </div>
          ))}
        </div>

        <div className="min-w-0 flex-1 hidden sm:block">
          <p className="text-[11px] font-semibold uppercase tracking-widest text-foreground flex items-center gap-1.5">
            <GitCompareArrows className="h-3.5 w-3.5 text-brand" />
            Compare <span className="text-brand">{items.length}/3</span>
          </p>
          <p className="text-[11px] text-muted-foreground truncate">
            {canCompare
              ? items.map((item) => item.name).join("  ·  ")
              : "Select one more product to compare side by side"}
          </p>
        </div>

        {/* Mobile count */}
        <div className="sm:hidden flex-1 min-w-0">
          <p className="text-[11px] font-semibold text-foreground leading-tight">
            Compare <span className="text-brand">{items.length}/3</span>
          </p>
          <p className="text-[10px] text-muted-foreground truncate">
            {canCompare ? "Ready to compare" : "Pick 1 more"}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={clear}
            aria-label="Clear compare selection"
            title="Clear all"
            className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
          >
            <Trash2 className="h-4 w-4" />
          </button>

          {canCompare ? (
            <Link
              href={compareUrl}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-foreground text-background hover:bg-foreground/90 text-[11px] sm:text-xs font-semibold uppercase tracking-wider transition-colors"
            >
              Compare
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => toast.info("Select at least 2 products to compare.")}
              className={cn(
                "inline-flex items-center gap-1.5 h-10 px-4 rounded-full bg-secondary text-muted-foreground text-[11px] sm:text-xs font-semibold uppercase tracking-wider cursor-not-allowed"
              )}
            >
              Compare
            </button>
          )}
        </div>
      </div>

      {/* Individual remove chips (desktop only, keeps bar tidy) */}
      <div className="hidden md:flex flex-wrap items-center justify-center gap-1.5 mt-1.5">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => remove(item.id)}
            className="inline-flex items-center gap-1 rounded-full bg-card/90 backdrop-blur border border-border/70 px-2.5 py-1 text-[10px] text-muted-foreground hover:text-foreground hover:border-brand/50 transition-colors max-w-[180px]"
          >
            <span className="truncate">{item.name}</span>
            <X className="h-3 w-3 shrink-0" />
          </button>
        ))}
      </div>
    </div>
  );
}
