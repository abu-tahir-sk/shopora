/**
 * Central WhatsApp contact helpers.
 * Set NEXT_PUBLIC_WHATSAPP_NUMBER in .env (country code + number, digits only)
 * to change the receiving number. Defaults to Shopora's concierge line.
 */

export const WHATSAPP_NUMBER = (
  process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919990198889"
).replace(/\D/g, "");

export const WHATSAPP_DISPLAY_NUMBER = "+91 99901 98889";

export function getWhatsAppUrl(message?: string): string {
  const base = `https://wa.me/${WHATSAPP_NUMBER}`;
  if (!message || !message.trim()) return base;
  return `${base}?text=${encodeURIComponent(message.trim())}`;
}

export const WHATSAPP_QUICK_MESSAGES = [
  {
    label: "Track my order",
    message: "Hi Shopora! I'd like to track my order. My order number is: ",
  },
  {
    label: "Delivery & assembly",
    message: "Hi Shopora! I want to check delivery and assembly availability for my pincode: ",
  },
  {
    label: "EMI & payment options",
    message: "Hi Shopora! Could you share the No-Cost EMI and payment options for a product I'm interested in?",
  },
  {
    label: "Return / replacement",
    message: "Hi Shopora! I need help with a return or replacement request. My order number is: ",
  },
] as const;
