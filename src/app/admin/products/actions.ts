"use server";

import { db } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { productSchema } from "@/lib/validations/product";
import { notifySubscribersAboutProduct } from "@/lib/subscriber-notifications";
import { notifyBackInStock, notifyPriceDrop } from "@/lib/stock-alerts";

export async function createProduct(formData: FormData) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized");
  }

  const rawData = {
    name: formData.get("name"),
    description: formData.get("description"),
    price: parseFloat(formData.get("price") as string),
    comparePrice: formData.get("comparePrice") ? formData.get("comparePrice") : undefined,
    stock: parseInt(formData.get("stock") as string) || 0,
    sku: formData.get("sku") || undefined,
    brand: formData.get("brand") || undefined,
    categoryId: formData.get("categoryId"),
    isFeatured: formData.get("isFeatured") === "on",
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
    images: formData.getAll("images") as string[],
    variants: formData.get("variants") ? JSON.parse(formData.get("variants") as string) : [],
  };

  const validationResult = productSchema.safeParse(rawData);
  
  if (!validationResult.success) {
    throw new Error(validationResult.error.issues?.[0]?.message || "Validation failed");
  }

  const data = validationResult.data;

  // Generate slug from name
  let slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");
  
  // Check for uniqueness
  const existing = await db.product.findUnique({ where: { slug } });
  if (existing) {
    slug = `${slug}-${Date.now()}`;
  }

  const product = await db.product.create({
    data: {
      name: data.name,
      slug,
      description: data.description || "",
      price: data.price,
      comparePrice: data.comparePrice === "" ? null : data.comparePrice,
      stock: data.stock,
      sku: data.sku,
      brand: data.brand,
      categoryId: data.categoryId,
      isFeatured: data.isFeatured,
      isActive: data.isActive,
      images: {
        create: data.images.map((url, i) => ({
          url,
          position: i,
        })),
      },
      variants: {
        create: data.variants?.map((v) => ({
          size: v.size || null,
          color: v.color || null,
          sku: v.sku || null,
          price: v.price === "" ? null : (v.price as number),
          stock: v.stock,
        })) || []
      }
    },
  });

  const shouldNotify = formData.get("notifySubscribers") === "on" || formData.get("notifySubscribers") === "true";
  if (data.isActive && shouldNotify) {
    try {
      const firstImage = data.images?.[0] || null;
      await notifySubscribersAboutProduct({
        name: product.name,
        price: product.price,
        comparePrice: product.comparePrice,
        slug: product.slug,
        description: product.description,
        imageUrl: firstImage,
      });
    } catch (notifyErr) {
      console.warn("Subscriber notification failed:", notifyErr);
    }
  }

  revalidatePath("/admin/products");
  revalidatePath("/products");
  return { success: true };
}

export async function deleteProduct(id: string) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized");
  }

  await db.product.delete({
    where: { id },
  });

  revalidatePath("/admin/products");
  revalidatePath("/products");
}

export async function updateProduct(id: string, formData: FormData) {
  const session = await auth();
  if (!session || session.user.role !== "ADMIN") {
    throw new Error("Unauthorized");
  }

  const rawData = {
    name: formData.get("name"),
    description: formData.get("description"),
    price: parseFloat(formData.get("price") as string),
    comparePrice: formData.get("comparePrice") ? formData.get("comparePrice") : undefined,
    stock: parseInt(formData.get("stock") as string) || 0,
    sku: formData.get("sku") || undefined,
    brand: formData.get("brand") || undefined,
    categoryId: formData.get("categoryId"),
    isFeatured: formData.get("isFeatured") === "on",
    isActive: formData.get("isActive") === "on" || formData.get("isActive") === "true",
    images: formData.getAll("images") as string[],
    variants: formData.get("variants") ? JSON.parse(formData.get("variants") as string) : [],
  };

  const validationResult = productSchema.safeParse(rawData);
  
  if (!validationResult.success) {
    throw new Error(validationResult.error.issues?.[0]?.message || "Validation failed");
  }

  const data = validationResult.data;

  const previousProduct = await db.product.findUnique({
    where: { id },
    select: { price: true, stock: true },
  });

  if (!previousProduct) {
    throw new Error("Product not found");
  }

  let slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)+/g, "");
  
  const existing = await db.product.findUnique({ where: { slug } });
  if (existing && existing.id !== id) {
    slug = `${slug}-${Date.now()}`;
  }

  await db.product.update({
    where: { id },
    data: {
      name: data.name,
      slug,
      description: data.description || "",
      price: data.price,
      comparePrice: data.comparePrice === "" ? null : data.comparePrice,
      stock: data.stock,
      sku: data.sku,
      brand: data.brand,
      categoryId: data.categoryId,
      isFeatured: data.isFeatured,
      isActive: data.isActive,
      images: {
        deleteMany: {},
        create: data.images.map((url, i) => ({
          url,
          position: i,
        })),
      },
      variants: {
        deleteMany: {}, // The simplest way is to recreate them, or do upsert. Since it's a simple relationship, delete and create is fine.
        create: data.variants?.map((v) => ({
          size: v.size || null,
          color: v.color || null,
          sku: v.sku || null,
          price: v.price === "" ? null : (v.price as number),
          stock: v.stock,
        })) || []
      }
    },
  });

  // Trigger customer alerts for restocks and price drops
  if (data.isActive) {
    try {
      await Promise.allSettled([
        notifyBackInStock(id, previousProduct.stock, data.stock),
        notifyPriceDrop(id, previousProduct.price, data.price),
      ]);
    } catch (alertError) {
      console.warn("Stock/price alert notification failed:", alertError);
    }
  }

  revalidatePath("/admin/products");
  revalidatePath(`/products`);
  revalidatePath(`/product/${slug}`);
  revalidatePath("/admin/stock-alerts");
  return { success: true };
}
