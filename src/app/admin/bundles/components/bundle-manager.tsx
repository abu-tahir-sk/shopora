"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  Plus,
  Pencil,
  Trash2,
  Save,
  Loader2,
  Sparkles,
  Package,
  Search,
  Check,
  XCircle,
  BadgePercent,
  Layers,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn, formatPrice } from "@/lib/utils";
import { toast } from "sonner";
import {
  createRoomBundle,
  deleteRoomBundle,
  saveBundleSettings,
  toggleRoomBundle,
  updateRoomBundle,
} from "../actions";
import type { BundleOfferSettings } from "@/lib/bundle-calculator";

export type BundleProductOption = {
  id: string;
  name: string;
  price: number;
  image: string | null;
  categoryName: string;
  stock: number;
  isActive: boolean;
};

export type AdminBundle = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  discountPercent: number;
  minItems: number;
  isActive: boolean;
  products: BundleProductOption[];
};

interface BundleManagerProps {
  initialBundles: AdminBundle[];
  products: BundleProductOption[];
  settings: BundleOfferSettings;
}

type BundleFormState = {
  name: string;
  description: string;
  discountPercent: number;
  minItems: number;
  isActive: boolean;
  productIds: string[];
};

const EMPTY_FORM: BundleFormState = {
  name: "",
  description: "",
  discountPercent: 10,
  minItems: 3,
  isActive: true,
  productIds: [],
};

export function BundleManager({
  initialBundles,
  products,
  settings,
}: BundleManagerProps) {
  const router = useRouter();

  // Global fallback settings
  const [autoFallbackEnabled, setAutoFallbackEnabled] = useState(
    settings.autoFallbackEnabled
  );
  const [fallbackDiscountPercent, setFallbackDiscountPercent] = useState(
    settings.fallbackDiscountPercent
  );
  const [fallbackMinItems, setFallbackMinItems] = useState(
    settings.fallbackMinItems
  );
  const [savingSettings, setSavingSettings] = useState(false);

  // Bundle dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AdminBundle | null>(null);
  const [form, setForm] = useState<BundleFormState>(EMPTY_FORM);
  const [productSearch, setProductSearch] = useState("");
  const [savingBundle, setSavingBundle] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredProducts = useMemo(() => {
    const term = productSearch.trim().toLowerCase();
    if (!term) return products;
    return products.filter(
      (product) =>
        product.name.toLowerCase().includes(term) ||
        product.categoryName.toLowerCase().includes(term)
    );
  }, [products, productSearch]);

  const selectedProducts = useMemo(
    () => products.filter((product) => form.productIds.includes(product.id)),
    [products, form.productIds]
  );

  const openCreateDialog = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setProductSearch("");
    setDialogOpen(true);
  };

  const openEditDialog = (bundle: AdminBundle) => {
    setEditing(bundle);
    setForm({
      name: bundle.name,
      description: bundle.description || "",
      discountPercent: bundle.discountPercent,
      minItems: bundle.minItems,
      isActive: bundle.isActive,
      productIds: bundle.products.map((product) => product.id),
    });
    setProductSearch("");
    setDialogOpen(true);
  };

  const toggleProduct = (productId: string) => {
    setForm((prev) => ({
      ...prev,
      productIds: prev.productIds.includes(productId)
        ? prev.productIds.filter((id) => id !== productId)
        : [...prev.productIds, productId],
    }));
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      const res = await saveBundleSettings({
        autoFallbackEnabled,
        fallbackDiscountPercent: Number(fallbackDiscountPercent),
        fallbackMinItems: Number(fallbackMinItems),
      });
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Bundle settings saved");
        router.refresh();
      }
    } catch (error) {
      console.error("Save bundle settings error:", error);
      toast.error("Could not save settings.");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveBundle = async (event: React.FormEvent) => {
    event.preventDefault();
    setSavingBundle(true);
    try {
      const payload = {
        name: form.name,
        description: form.description,
        discountPercent: Number(form.discountPercent),
        minItems: Number(form.minItems),
        isActive: form.isActive,
        productIds: form.productIds,
      };
      const res = editing
        ? await updateRoomBundle(editing.id, payload)
        : await createRoomBundle(payload);

      if (res.error) {
        toast.error(res.error);
        return;
      }

      toast.success(editing ? "Room bundle updated" : "Room bundle created");
      setDialogOpen(false);
      router.refresh();
    } catch (error) {
      console.error("Save room bundle error:", error);
      toast.error("Something went wrong while saving.");
    } finally {
      setSavingBundle(false);
    }
  };

  const handleDelete = async (bundle: AdminBundle) => {
    if (
      !window.confirm(
        `Delete the room bundle “${bundle.name}”? This cannot be undone.`
      )
    ) {
      return;
    }
    setBusyId(bundle.id);
    try {
      const res = await deleteRoomBundle(bundle.id);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success("Room bundle deleted");
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleToggle = async (bundle: AdminBundle) => {
    setBusyId(bundle.id);
    try {
      const res = await toggleRoomBundle(bundle.id, !bundle.isActive);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(
          !bundle.isActive ? "Room bundle activated" : "Room bundle paused"
        );
        router.refresh();
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Automatic fallback offer settings */}
      <section className="rounded-xl border border-border bg-card p-5 md:p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-semibold">Automatic “Complete the Look” Offer</h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              When a product isn&apos;t part of a curated bundle, suggest
              complementary pieces from other categories and apply this
              store-wide room discount.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="flex items-start gap-3 rounded-lg border border-border p-4 md:col-span-3 cursor-pointer">
            <input
              type="checkbox"
              checked={autoFallbackEnabled}
              onChange={(event) => setAutoFallbackEnabled(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-border accent-[#A38C6D]"
            />
            <span>
              <span className="block text-sm font-medium">
                Enable automatic room suggestions &amp; discount
              </span>
              <span className="block text-xs text-muted-foreground mt-0.5">
                Shows a “Complete the Look” section on product pages and applies
                the discount automatically in cart and checkout.
              </span>
            </span>
          </label>

          <div className="space-y-1.5">
            <Label htmlFor="fallbackDiscountPercent" className="text-xs uppercase tracking-wider text-muted-foreground">
              Discount (%)
            </Label>
            <Input
              id="fallbackDiscountPercent"
              type="number"
              min={1}
              max={90}
              step={0.5}
              value={fallbackDiscountPercent}
              onChange={(event) =>
                setFallbackDiscountPercent(Number(event.target.value))
              }
              disabled={!autoFallbackEnabled}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="fallbackMinItems" className="text-xs uppercase tracking-wider text-muted-foreground">
              Minimum Pieces
            </Label>
            <Input
              id="fallbackMinItems"
              type="number"
              min={1}
              max={20}
              value={fallbackMinItems}
              onChange={(event) =>
                setFallbackMinItems(Number(event.target.value))
              }
              disabled={!autoFallbackEnabled}
            />
          </div>

          <div className="flex items-end">
            <Button
              type="button"
              onClick={handleSaveSettings}
              disabled={savingSettings}
              className="w-full"
            >
              {savingSettings ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Settings
            </Button>
          </div>
        </div>
      </section>

      {/* Curated bundles */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Layers className="h-5 w-5 text-brand" />
              Curated Room Bundles
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              These curated sets take priority over the automatic offer on
              product pages.
            </p>
          </div>
          <Button type="button" onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            Create Bundle
          </Button>
        </div>

        {initialBundles.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl bg-card py-16 px-6 text-center">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-secondary flex items-center justify-center text-muted-foreground mb-4">
              <Layers className="h-7 w-7" />
            </div>
            <h3 className="text-lg font-semibold">No curated bundles yet</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-md mx-auto">
              Create your first room set — for example a sofa, coffee table and
              rug — and choose its bundle discount.
            </p>
            <Button type="button" className="mt-5" onClick={openCreateDialog}>
              <Plus className="h-4 w-4" />
              Create Bundle
            </Button>
          </div>
        ) : (
          <div className="grid gap-4">
            {initialBundles.map((bundle) => (
              <div
                key={bundle.id}
                className="rounded-xl border border-border bg-card p-5 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-semibold">{bundle.name}</h3>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                          bundle.isActive
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/25"
                            : "bg-secondary text-muted-foreground border-border"
                        )}
                      >
                        {bundle.isActive ? "Active" : "Paused"}
                      </span>
                    </div>
                    {bundle.description && (
                      <p className="text-sm text-muted-foreground max-w-2xl">
                        {bundle.description}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 text-brand px-2.5 py-1 font-semibold">
                        <BadgePercent className="h-3.5 w-3.5" />
                        {bundle.discountPercent}% off
                      </span>
                      <span className="text-muted-foreground">
                        Minimum {bundle.minItems} pieces
                      </span>
                      <span className="text-muted-foreground">
                        {bundle.products.length} products
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === bundle.id}
                      onClick={() => handleToggle(bundle)}
                      className="rounded-full text-xs"
                    >
                      {bundle.isActive ? "Pause" : "Activate"}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => openEditDialog(bundle)}
                      className="rounded-full text-xs gap-1.5"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === bundle.id}
                      onClick={() => handleDelete(bundle)}
                      className="rounded-full text-xs gap-1.5 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-3 border-t border-border/70">
                  {bundle.products.map((product) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5"
                    >
                      <div className="relative h-8 w-8 rounded-md overflow-hidden bg-muted shrink-0">
                        {product.image ? (
                          <Image
                            src={product.image}
                            alt={product.name}
                            fill
                            sizes="32px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                            <Package className="h-3.5 w-3.5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-medium truncate max-w-40">
                          {product.name}
                        </p>
                        <p className="text-[10px] text-muted-foreground">
                          {formatPrice(product.price)}
                          {!product.isActive ? " · Draft" : ""}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Create / edit dialog */}
      <Dialog
        open={dialogOpen}
        onOpenChange={(nextOpen) => {
          if (!savingBundle) setDialogOpen(nextOpen);
        }}
      >
        <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader className="text-left">
            <DialogTitle>
              {editing ? "Edit Room Bundle" : "Create Room Bundle"}
            </DialogTitle>
            <DialogDescription>
              Choose the pieces in this room set and the discount unlocked when
              customers add the minimum number of pieces.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBundle} className="space-y-5 pt-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bundleName">Bundle Name *</Label>
                <Input
                  id="bundleName"
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm((prev) => ({ ...prev, name: event.target.value }))
                  }
                  placeholder="e.g. Warm Minimal Living Room"
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="bundleDescription">Short Description</Label>
                <textarea
                  id="bundleDescription"
                  rows={2}
                  value={form.description}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      description: event.target.value,
                    }))
                  }
                  placeholder="A calm, cohesive living room set built around our bestselling sofa."
                  className="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bundleDiscount">Bundle Discount (%) *</Label>
                <Input
                  id="bundleDiscount"
                  type="number"
                  min={1}
                  max={90}
                  step={0.5}
                  required
                  value={form.discountPercent}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      discountPercent: Number(event.target.value),
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="bundleMinItems">Minimum Pieces *</Label>
                <Input
                  id="bundleMinItems"
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={form.minItems}
                  onChange={(event) =>
                    setForm((prev) => ({
                      ...prev,
                      minItems: Number(event.target.value),
                    }))
                  }
                />
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-border p-3.5 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  setForm((prev) => ({
                    ...prev,
                    isActive: event.target.checked,
                  }))
                }
                className="mt-0.5 h-4 w-4 rounded border-border accent-[#A38C6D]"
              />
              <span>
                <span className="block text-sm font-medium">Active</span>
                <span className="block text-xs text-muted-foreground">
                  Show this bundle on product pages and apply its discount in cart.
                </span>
              </span>
            </label>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Label>Products in this Bundle *</Label>
                <span
                  className={cn(
                    "text-xs font-medium",
                    form.productIds.length >= 2
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-amber-600 dark:text-amber-400"
                  )}
                >
                  {form.productIds.length} selected
                </span>
              </div>

              {selectedProducts.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedProducts.map((product) => (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => toggleProduct(product.id)}
                      className="inline-flex items-center gap-1 rounded-full border border-brand/30 bg-brand/10 text-brand px-2.5 py-1 text-[11px] font-medium hover:bg-brand/20 transition-colors"
                    >
                      {product.name}
                      <XCircle className="h-3 w-3" />
                    </button>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  value={productSearch}
                  onChange={(event) => setProductSearch(event.target.value)}
                  placeholder="Search products by name or category..."
                  className="pl-9"
                />
              </div>

              <div className="max-h-64 overflow-y-auto rounded-lg border border-border divide-y divide-border">
                {filteredProducts.length === 0 ? (
                  <p className="p-4 text-sm text-muted-foreground text-center">
                    No products match your search.
                  </p>
                ) : (
                  filteredProducts.map((product) => {
                    const isSelected = form.productIds.includes(product.id);
                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => toggleProduct(product.id)}
                        className={cn(
                          "w-full flex items-center gap-3 p-2.5 text-left transition-colors",
                          isSelected
                            ? "bg-brand/[0.07]"
                            : "hover:bg-secondary/40"
                        )}
                      >
                        <span
                          className={cn(
                            "h-5 w-5 rounded-md border flex items-center justify-center shrink-0",
                            isSelected
                              ? "bg-brand border-brand text-brand-foreground"
                              : "border-border bg-background text-transparent"
                          )}
                        >
                          <Check className="h-3.5 w-3.5" />
                        </span>
                        <div className="relative h-9 w-9 rounded-md overflow-hidden bg-muted shrink-0">
                          {product.image ? (
                            <Image
                              src={product.image}
                              alt={product.name}
                              fill
                              sizes="36px"
                              className="object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-muted-foreground">
                              <Package className="h-4 w-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium truncate">
                            {product.name}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {product.categoryName} · {formatPrice(product.price)}
                            {product.stock <= 0 ? " · Out of stock" : ""}
                            {!product.isActive ? " · Draft" : ""}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
              <p className="text-[11px] text-muted-foreground">
                Select at least 2 products. Out-of-stock pieces stay visible in
                the bundle but are disabled for selection by customers.
              </p>
            </div>

            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={savingBundle}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={savingBundle}>
                {savingBundle && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? "Save Changes" : "Create Bundle"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
