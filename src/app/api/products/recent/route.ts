import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const idsParam = req.nextUrl.searchParams.get("ids") || "";
    const ids = Array.from(
      new Set(
        idsParam
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
      )
    ).slice(0, 8);

    if (ids.length === 0) {
      return NextResponse.json({ products: [] });
    }

    const products = await db.product.findMany({
      where: { id: { in: ids }, isActive: true },
      include: {
        images: { orderBy: { position: "asc" }, take: 2 },
        category: { select: { id: true, name: true, slug: true } },
        variants: { select: { color: true, size: true } },
      },
    });

    const order = new Map(ids.map((id, index) => [id, index]));
    const ordered = products.sort(
      (a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999)
    );

    return NextResponse.json({ products: ordered });
  } catch (error) {
    console.error("Recently viewed products API error:", error);
    return NextResponse.json({ products: [] }, { status: 500 });
  }
}
