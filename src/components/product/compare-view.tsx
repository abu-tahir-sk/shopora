import Link from "next/link";
import Image from "next/image";
import {
  IndianRupee,
  BadgePercent,
  Ruler,
  Layers,
  ShieldCheck,
  Palette,
  Star,
  PackageCheck,
  Wrench,
  ArrowRight,
  Sparkles,
  Check,
  Minus,
  GitCompareArrows,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CompareRemoveButton } from "./compare-remove-button";

export interface CompareProduct {
  id: string;
  name: string;
  slug: string;
  price: number;
  comparePrice: number | null;
  stock: number;
  brand: string | null;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  images: { url: string }[];
  category: { name: string; slug: string };
  specs: {
    material: string;
    dimensions: string;
    warranty: string;
    color: string;
    size: string;
  };
  needsAssembly: boolean;
}

interface CompareViewProps {
  products: CompareProduct[];
}

function discountPercent(product: CompareProduct): number {
  if (!product.comparePrice || product.comparePrice <= product.price) return 0;
  return Math.round(((product.comparePrice - product.price) / product.comparePrice) * 100);
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[0, 1, 2, 3, 4].map((index) => (
        <Star
          key={index}
          className={cn(
            "h-3.5 w-3.5",
            index < Math.round(rating) ? "fill-amber-400 text-amber-400" : "text-muted-foreground/30"
          )}
        />
      ))}
    </div>
  );
}

export function CompareView({ products }: CompareViewProps) {
  const allIds = products.map((product) => product.id);
  const bestPrice = Math.min(...products.map((product) => product.price));
  const bestDiscount = Math.max(...products.map(discountPercent));
  const bestRating = Math.max(...products.map((product) => product.rating));
  const showHighlights = products.length > 1;

  const rows: Array<{
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    render: (product: CompareProduct, index: number) => React.ReactNode;
  }> = [
    {
      label: "Price",
      icon: IndianRupee,
      render: (product) => {
        const isBest = showHighlights && product.price === bestPrice;
        return (
          <div className="space-y-1">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="text-lg font-semibold text-foreground">
                ₹{product.price.toLocaleString("en-IN")}
              </span>
              {product.comparePrice && product.comparePrice > product.price && (
                <span className="text-xs text-muted-foreground line-through">
                  ₹{product.comparePrice.toLocaleString("en-IN")}
                </span>
              )}
            </div>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                <Sparkles className="h-3 w-3" /> Best price
              </span>
            )}
          </div>
        );
      },
    },
    {
      label: "Discount",
      icon: BadgePercent,
      render: (product) => {
        const percent = discountPercent(product);
        if (percent <= 0) {
          return <span className="text-muted-foreground">No discount</span>;
        }
        const isBest = showHighlights && percent === bestDiscount;
        const saving = (product.comparePrice || 0) - product.price;
        return (
          <div className="space-y-1">
            <span className="inline-flex items-center rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 px-2 py-0.5 text-xs font-bold">
              {percent}% OFF
            </span>
            <p className="text-xs text-muted-foreground">
              You save ₹{saving.toLocaleString("en-IN")}
            </p>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                <Sparkles className="h-3 w-3" /> Best value
              </span>
            )}
          </div>
        );
      },
    },
    {
      label: "Size / Dimensions",
      icon: Ruler,
      render: (product) => {
        const { size, dimensions } = product.specs;
        const hasSize = size && size !== "—";
        const hasDimensions = dimensions && dimensions !== "—";
        if (!hasSize && !hasDimensions) {
          return <span className="text-muted-foreground">—</span>;
        }
        return (
          <div className="space-y-1">
            {hasSize && <p className="font-medium text-foreground">{size}</p>}
            {hasDimensions && <p className="text-sm text-muted-foreground">{dimensions}</p>}
          </div>
        );
      },
    },
    {
      label: "Material",
      icon: Layers,
      render: (product) => (
        <p className={cn(product.specs.material === "—" ? "text-muted-foreground" : "text-foreground")}>
          {product.specs.material}
        </p>
      ),
    },
    {
      label: "Warranty",
      icon: ShieldCheck,
      render: (product) => (
        <div className="flex items-start gap-2">
          <ShieldCheck className="h-4 w-4 text-brand shrink-0 mt-0.5" />
          <span className="text-foreground">{product.specs.warranty}</span>
        </div>
      ),
    },
    {
      label: "Colour",
      icon: Palette,
      render: (product) => (
        <p className={cn(product.specs.color === "—" ? "text-muted-foreground" : "text-foreground")}>
          {product.specs.color}
        </p>
      ),
    },
    {
      label: "User Rating",
      icon: Star,
      render: (product) => {
        const isBest = showHighlights && product.rating > 0 && product.rating === bestRating;
        return (
          <div className="space-y-1.5">
            <Stars rating={product.rating} />
            <p className="text-sm text-foreground">
              {product.rating > 0 ? (
                <>
                  <span className="font-semibold">{product.rating.toFixed(1)}</span>
                  <span className="text-muted-foreground"> / 5</span>
                  <span className="text-xs text-muted-foreground">
                    {" "}
                    ({product.reviewCount} {product.reviewCount === 1 ? "review" : "reviews"})
                  </span>
                </>
              ) : (
                <span className="text-muted-foreground">No reviews yet</span>
              )}
            </p>
            {isBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/10 text-amber-700 dark:text-amber-400 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                <Sparkles className="h-3 w-3" /> Top rated
              </span>
            )}
          </div>
        );
      },
    },
    {
      label: "Availability",
      icon: PackageCheck,
      render: (product) => {
        if (product.stock === 0) {
          return (
            <span className="inline-flex items-center gap-1.5 text-destructive font-medium">
              <Minus className="h-4 w-4" /> Out of stock
            </span>
          );
        }
        if (product.stock <= 5) {
          return (
            <div className="space-y-1">
              <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-medium">
                <PackageCheck className="h-4 w-4" /> Only {product.stock} left
              </span>
              <p className="text-xs text-muted-foreground">Ships within 24–48 hours</p>
            </div>
          );
        }
        return (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
              <Check className="h-4 w-4" /> In stock
            </span>
            <p className="text-xs text-muted-foreground">Ships within 24–48 hours</p>
          </div>
        );
      },
    },
    {
      label: "Assembly",
      icon: Wrench,
      render: (product) =>
        product.needsAssembly ? (
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
              <Check className="h-4 w-4" /> Free installation
            </span>
            <p className="text-xs text-muted-foreground">
              Professional assembly included at delivery
            </p>
          </div>
        ) : (
          <span className="text-muted-foreground">Not required for this item</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Summary bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
            <GitCompareArrows className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Comparing {products.length} {products.length === 1 ? "product" : "products"}
            </p>
            <p className="text-xs text-muted-foreground">
              Side-by-side specifications, pricing and ratings at a glance.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {products.length < 3 && (
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand hover:text-brand/80 transition-colors"
            >
              Add another
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
          <CompareRemoveButton productId="" remainingIds={[]} variant="clear" />
        </div>
      </div>

      {/* Comparison table */}
      <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-sm">
        <div className="overflow-x-auto custom-scrollbar">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr>
                <th className="sticky left-0 z-20 bg-card w-[150px] md:w-[180px] p-4 md:p-5 align-bottom text-left border-b border-border">
                  <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Product
                  </span>
                </th>
                {products.map((product) => {
                  const percent = discountPercent(product);
                  const image = product.images?.[0]?.url;
                  return (
                    <th
                      key={product.id}
                      className="p-4 md:p-5 align-top border-b border-l border-border font-normal min-w-[220px]"
                    >
                      <div className="relative">
                        <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-muted/40 border border-border/60 mb-3">
                          {image ? (
                            <Image
                              src={image}
                              alt={product.name}
                              fill
                              sizes="(max-width: 768px) 220px, 260px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground text-xs">
                              No image
                            </div>
                          )}
                          <CompareRemoveButton productId={product.id} remainingIds={allIds.filter((id) => id !== product.id)} />
                        </div>
                        <p className="text-[10px] uppercase tracking-widest text-brand font-semibold mb-1">
                          {product.category.name}
                        </p>
                        <Link
                          href={`/product/${product.slug}`}
                          className="block font-medium text-sm md:text-base leading-snug line-clamp-2 hover:text-brand transition-colors mb-2"
                        >
                          {product.name}
                        </Link>
                        <Link
                          href={`/product/${product.slug}`}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-foreground hover:text-brand transition-colors"
                        >
                          View details
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const Icon = row.icon;
                return (
                  <tr key={row.label} className="group">
                    <td className="sticky left-0 z-10 bg-card group-hover:bg-secondary/40 p-4 md:p-5 align-top border-t border-border transition-colors">
                      <div className="flex items-center gap-2 text-[11px] md:text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        <Icon className="h-3.5 w-3.5 text-brand shrink-0" />
                        <span>{row.label}</span>
                      </div>
                    </td>
                    {products.map((product, index) => (
                      <td
                        key={product.id}
                        className="p-4 md:p-5 align-top border-t border-l border-border group-hover:bg-secondary/20 transition-colors"
                      >
                        {row.render(product, index)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <p className="text-[11px] text-muted-foreground text-center">
        Specifications are extracted from each product&apos;s detailed description. Colours may vary slightly by screen.
      </p>
    </div>
  );
}
