import { db } from "@/lib/db";
import { getBundleSettings } from "@/lib/bundles";
import {
  BundleManager,
  type AdminBundle,
  type BundleProductOption,
} from "./components/bundle-manager";

export const metadata = {
  title: "Room Bundles | Admin",
};

export default async function AdminBundlesPage() {
  const [settings, bundleRows, productRows] = await Promise.all([
    getBundleSettings(),
    db.roomBundle.findMany({
      orderBy: [{ isActive: "desc" }, { updatedAt: "desc" }],
      include: {
        items: {
          orderBy: { position: "asc" },
          include: {
            product: {
              include: {
                images: { orderBy: { position: "asc" }, take: 1 },
                category: true,
              },
            },
          },
        },
      },
    }),
    db.product.findMany({
      orderBy: [{ category: { name: "asc" } }, { name: "asc" }],
      include: {
        images: { orderBy: { position: "asc" }, take: 1 },
        category: true,
      },
    }),
  ]);

  const mapProduct = (product: (typeof productRows)[number]): BundleProductOption => ({
    id: product.id,
    name: product.name,
    price: product.price,
    image: product.images[0]?.url || null,
    categoryName: product.category?.name || "Uncategorized",
    stock: product.stock,
    isActive: product.isActive,
  });

  const products: BundleProductOption[] = productRows.map(mapProduct);

  const bundles: AdminBundle[] = bundleRows.map((bundle) => ({
    id: bundle.id,
    name: bundle.name,
    slug: bundle.slug,
    description: bundle.description,
    discountPercent: bundle.discountPercent,
    minItems: bundle.minItems,
    isActive: bundle.isActive,
    products: bundle.items.map((item) => mapProduct(item.product)),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Room Bundles</h1>
        <p className="text-muted-foreground mt-1">
          Curate “Shop the Room” sets, automatic discounts and fallback styling
          suggestions shown on product pages.
        </p>
      </div>

      <BundleManager
        initialBundles={bundles}
        products={products}
        settings={settings}
      />
    </div>
  );
}
