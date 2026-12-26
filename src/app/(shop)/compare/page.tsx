import type { Metadata } from "next";
import { db } from "@/lib/db";
import { extractProductSpecs } from "@/lib/product-specs";
import { productNeedsAssembly } from "@/lib/delivery";
import { CompareView, type CompareProduct } from "@/components/product/compare-view";
import { CompareEmptyState } from "@/components/product/compare-empty-state";

export const metadata: Metadata = {
  title: "Compare Products | Shopora",
  description:
    "Compare furniture prices, discounts, dimensions, materials, warranty, colours and ratings side by side.",
};

interface ComparePageProps {
  searchParams: Promise<{ ids?: string | string[] }>;
}

export default async function ComparePage({ searchParams }: ComparePageProps) {
  const params = await searchParams;
  const rawIds = Array.isArray(params.ids) ? params.ids.join(",") : params.ids || "";
  const ids = Array.from(
    new Set(
      rawIds
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    )
  ).slice(0, 3);

  let products: CompareProduct[] = [];

  if (ids.length > 0) {
    try {
      const rows = await db.product.findMany({
        where: { id: { in: ids }, isActive: true },
        include: {
          images: { orderBy: { position: "asc" }, take: 2 },
          category: { select: { name: true, slug: true } },
          variants: { select: { color: true, size: true } },
        },
      });

      const byId = new Map(rows.map((row) => [row.id, row]));
      products = ids
        .map((id) => byId.get(id))
        .filter((row): row is NonNullable<typeof row> => Boolean(row))
        .map((product) => {
          const specs = extractProductSpecs({
            description: product.description,
            variants: product.variants,
          });
          return {
            id: product.id,
            name: product.name,
            slug: product.slug,
            price: product.price,
            comparePrice: product.comparePrice,
            stock: product.stock,
            brand: product.brand,
            rating: product.rating,
            reviewCount: product.reviewCount,
            isFeatured: product.isFeatured,
            images: product.images.map((image) => ({ url: image.url })),
            category: product.category,
            specs: {
              material: specs.material,
              dimensions: specs.dimensions,
              warranty: specs.warranty,
              color: specs.color,
              size: specs.size,
            },
            needsAssembly: productNeedsAssembly(product.name, product.category.slug),
          } satisfies CompareProduct;
        });
    } catch (error) {
      console.error("Failed to load compare products:", error);
    }
  }

  return (
    <div className="bg-background min-h-screen pb-24">
      {/* Header */}
      <section className="border-b border-border bg-secondary/30">
        <div className="container mx-auto px-4 md:px-8 max-w-7xl py-10 md:py-14">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-brand mb-2">
            Make the right choice
          </p>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-light tracking-tight text-foreground">
            Compare Products
          </h1>
          <p className="text-sm md:text-base text-muted-foreground font-light mt-3 max-w-2xl leading-relaxed">
            Weigh price, discount, dimensions, material, warranty, colour and user ratings across
            your shortlisted pieces — all in one clear, side-by-side view.
          </p>
        </div>
      </section>

      <div className="container mx-auto px-4 md:px-8 max-w-7xl pt-8 md:pt-10">
        {products.length > 0 ? (
          <CompareView products={products} />
        ) : (
          <CompareEmptyState />
        )}
      </div>
    </div>
  );
}
