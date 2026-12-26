"use client";

import { useEffect, useState } from "react";
import { getWhatsAppUrl } from "@/lib/whatsapp";
import { WhatsAppIcon } from "./whatsapp-widget";

interface WhatsAppProductButtonProps {
  productName: string;
  price: number;
  slug: string;
}

export function WhatsAppProductButton({ productName, price, slug }: WhatsAppProductButtonProps) {
  const [url, setUrl] = useState("");

  useEffect(() => {
    setUrl(window.location.href);
  }, [slug]);

  const message = `Hi Shopora! I'm interested in "${productName}" (₹${price.toLocaleString(
    "en-IN"
  )}). ${url ? `Product link: ${url}` : ""} Could you help me with more details?`;

  return (
    <a
      href={getWhatsAppUrl(message)}
      target="_blank"
      rel="noopener noreferrer"
      className="w-full h-11 border border-emerald-600/30 bg-emerald-500/[0.04] hover:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 rounded-none text-xs tracking-widest font-medium uppercase flex items-center justify-center gap-2 transition-colors"
    >
      <WhatsAppIcon className="h-4 w-4" />
      Ask about this product on WhatsApp
    </a>
  );
}
