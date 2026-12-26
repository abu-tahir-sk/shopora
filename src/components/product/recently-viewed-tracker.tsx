"use client";

import { useEffect } from "react";
import { addRecentlyViewedId } from "@/lib/recently-viewed";

export function RecentlyViewedTracker({ productId }: { productId: string }) {
  useEffect(() => {
    addRecentlyViewedId(productId);
  }, [productId]);

  return null;
}
