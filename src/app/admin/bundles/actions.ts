"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";

async function requireAdmin() {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return null;
  }
  return session;
}

function revalidateBundlePaths() {
  revalidatePath("/admin/bundles");
  revalidatePath("/products");
  revalidatePath("/product/[slug]", "page");
}

export type RoomBundleInput = {
  name: string;
  description?: string;
  discountPercent: number;
  minItems: number;
  isActive: boolean;
  productIds: string[];
};

function validateBundleInput(input: RoomBundleInput) {
  const name = (input.name || "").trim().slice(0, 80);
  const description = (input.description || "").trim().slice(0, 400);
  const discountPercent = Number(input.discountPercent);
  const minItems = Number(input.minItems);
  const productIds = Array.from(
    new Set((input.productIds || []).filter((id) => typeof id === "string"))
  );

  if (name.length < 2) {
    return { error: "Bundle name must be at least 2 characters." };
  }
  if (!Number.isFinite(discountPercent) || discountPercent < 1 || discountPercent > 90) {
    return { error: "Discount must be between 1% and 90%." };
  }
  if (!Number.isFinite(minItems) || minItems < 1 || minItems > 20) {
    return { error: "Minimum items must be between 1 and 20." };
  }
  if (productIds.length < 2) {
    return { error: "Select at least 2 products for a room bundle." };
  }

  return {
    data: {
      name,
      description: description || null,
      discountPercent: Math.round(discountPercent * 100) / 100,
      minItems: Math.round(minItems),
      isActive: Boolean(input.isActive),
      productIds,
    },
  };
}

function slugify(value: string) {
  return (
    value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "") || "room-bundle"
  );
}

export async function saveBundleSettings(input: {
  autoFallbackEnabled: boolean;
  fallbackDiscountPercent: number;
  fallbackMinItems: number;
}) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  const fallbackDiscountPercent = Number(input.fallbackDiscountPercent);
  const fallbackMinItems = Number(input.fallbackMinItems);

  if (
    !Number.isFinite(fallbackDiscountPercent) ||
    fallbackDiscountPercent < 1 ||
    fallbackDiscountPercent > 90
  ) {
    return { error: "Fallback discount must be between 1% and 90%." };
  }
  if (
    !Number.isFinite(fallbackMinItems) ||
    fallbackMinItems < 1 ||
    fallbackMinItems > 20
  ) {
    return { error: "Fallback minimum items must be between 1 and 20." };
  }

  try {
    await db.bundleSetting.upsert({
      where: { id: "default" },
      update: {
        autoFallbackEnabled: Boolean(input.autoFallbackEnabled),
        fallbackDiscountPercent: Math.round(fallbackDiscountPercent * 100) / 100,
        fallbackMinItems: Math.round(fallbackMinItems),
      },
      create: {
        id: "default",
        autoFallbackEnabled: Boolean(input.autoFallbackEnabled),
        fallbackDiscountPercent: Math.round(fallbackDiscountPercent * 100) / 100,
        fallbackMinItems: Math.round(fallbackMinItems),
      },
    });

    revalidateBundlePaths();
    return { success: true };
  } catch (error) {
    console.error("Save bundle settings error:", error);
    return { error: "Could not save bundle settings." };
  }
}

export async function createRoomBundle(input: RoomBundleInput) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  const validated = validateBundleInput(input);
  if (validated.error || !validated.data) {
    return { error: validated.error || "Invalid bundle details." };
  }
  const { productIds, ...data } = validated.data;

  try {
    const existingProducts = await db.product.count({
      where: { id: { in: productIds } },
    });
    if (existingProducts !== productIds.length) {
      return { error: "One or more selected products no longer exist." };
    }

    let slug = slugify(data.name);
    const existing = await db.roomBundle.findUnique({ where: { slug } });
    if (existing) {
      slug = `${slug}-${Date.now()}`;
    }

    await db.roomBundle.create({
      data: {
        ...data,
        slug,
        items: {
          create: productIds.map((productId, index) => ({
            productId,
            position: index,
          })),
        },
      },
    });

    revalidateBundlePaths();
    return { success: true };
  } catch (error) {
    console.error("Create room bundle error:", error);
    return { error: "Could not create the room bundle." };
  }
}

export async function updateRoomBundle(id: string, input: RoomBundleInput) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  const validated = validateBundleInput(input);
  if (validated.error || !validated.data) {
    return { error: validated.error || "Invalid bundle details." };
  }
  const { productIds, ...data } = validated.data;

  try {
    const bundle = await db.roomBundle.findUnique({ where: { id } });
    if (!bundle) return { error: "Room bundle not found." };

    const existingProducts = await db.product.count({
      where: { id: { in: productIds } },
    });
    if (existingProducts !== productIds.length) {
      return { error: "One or more selected products no longer exist." };
    }

    let slug = slugify(data.name);
    const slugOwner = await db.roomBundle.findUnique({ where: { slug } });
    if (slugOwner && slugOwner.id !== id) {
      slug = `${slug}-${Date.now()}`;
    }

    await db.$transaction(async (tx) => {
      await tx.roomBundleItem.deleteMany({ where: { bundleId: id } });
      await tx.roomBundle.update({
        where: { id },
        data: {
          ...data,
          slug,
          items: {
            create: productIds.map((productId, index) => ({
              productId,
              position: index,
            })),
          },
        },
      });
    });

    revalidateBundlePaths();
    return { success: true };
  } catch (error) {
    console.error("Update room bundle error:", error);
    return { error: "Could not update the room bundle." };
  }
}

export async function deleteRoomBundle(id: string) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    await db.roomBundle.delete({ where: { id } });
    revalidateBundlePaths();
    return { success: true };
  } catch (error) {
    console.error("Delete room bundle error:", error);
    return { error: "Could not delete the room bundle." };
  }
}

export async function toggleRoomBundle(id: string, isActive: boolean) {
  const session = await requireAdmin();
  if (!session) return { error: "Unauthorized" };

  try {
    await db.roomBundle.update({
      where: { id },
      data: { isActive },
    });
    revalidateBundlePaths();
    return { success: true };
  } catch (error) {
    console.error("Toggle room bundle error:", error);
    return { error: "Could not update the room bundle." };
  }
}
