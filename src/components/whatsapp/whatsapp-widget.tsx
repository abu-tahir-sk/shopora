"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { X, Send, Clock3 } from "lucide-react";
import {
  getWhatsAppUrl,
  WHATSAPP_QUICK_MESSAGES,
} from "@/lib/whatsapp";

export function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="currentColor" className={className} aria-hidden="true">
      <path d="M16.004 3.2c-7.06 0-12.8 5.74-12.8 12.8 0 2.26.6 4.47 1.73 6.42L3.2 28.8l6.56-1.72a12.74 12.74 0 0 0 6.24 1.6h.005c7.06 0 12.795-5.74 12.795-12.8 0-3.42-1.33-6.63-3.75-9.05a12.72 12.72 0 0 0-9.05-3.63zm0 23.32h-.004a10.6 10.6 0 0 1-5.4-1.48l-.39-.23-4.02 1.05 1.08-3.92-.25-.4a10.6 10.6 0 0 1-1.63-5.64c0-5.87 4.78-10.64 10.65-10.64 2.84 0 5.51 1.11 7.52 3.12a10.57 10.57 0 0 1 3.11 7.53c0 5.87-4.78 10.64-10.65 10.64zm5.84-7.97c-.32-.16-1.9-.94-2.19-1.04-.3-.11-.51-.16-.73.16-.21.32-.84 1.04-1.03 1.25-.19.21-.38.24-.7.08-.32-.16-1.35-.5-2.57-1.59-.95-.85-1.59-1.9-1.78-2.22-.19-.32-.02-.5.14-.66.16-.16.35-.4.53-.61.17-.21.23-.35.35-.59.12-.24.06-.45-.03-.61-.09-.16-.73-1.75-1-2.4-.26-.63-.53-.55-.73-.56h-.62c-.21 0-.56.08-.85.4-.29.32-1.12 1.09-1.12 2.66s1.15 3.09 1.31 3.3c.16.21 2.25 3.44 5.46 4.82.76.33 1.36.53 1.82.68.77.24 1.47.21 2.02.13.62-.09 1.9-.78 2.17-1.53.27-.75.27-1.39.19-1.53-.08-.13-.29-.21-.61-.37z" />
    </svg>
  );
}

export function WhatsAppWidget() {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  const handleQuickMessage = (quickMessage: string) => {
    setMessage(quickMessage);
    inputRef.current?.focus();
  };

  return (
    <div ref={panelRef} className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-3">
      {open && (
        <div className="w-[min(340px,calc(100vw-2.5rem))] rounded-2xl border border-border bg-card shadow-2xl shadow-black/20 overflow-hidden animate-in fade-in slide-in-from-bottom-3 zoom-in-95 duration-200">
          {/* Header */}
          <div className="relative bg-gradient-to-r from-[#075E54] to-[#128C7E] text-white px-4 py-3.5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close WhatsApp chat"
              className="absolute top-3 right-3 h-7 w-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
            <div className="flex items-center gap-3">
              <div className="relative h-10 w-10 rounded-full bg-white/15 flex items-center justify-center shrink-0">
                <WhatsAppIcon className="h-5 w-5" />
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-300 border-2 border-[#0b6b61]" />
              </div>
              <div>
                <p className="text-sm font-semibold leading-tight">Shopora Concierge</p>
                <p className="text-[11px] text-emerald-100/90 flex items-center gap-1 mt-0.5">
                  <Clock3 className="h-3 w-3" />
                  Typically replies within minutes
                </p>
              </div>
            </div>
          </div>

          {/* Body */}
          <div className="p-4 space-y-3 bg-[#ECE5DD]/40 dark:bg-secondary/30">
            <div className="rounded-2xl rounded-tl-sm bg-card border border-border/70 px-3.5 py-2.5 text-xs text-foreground leading-relaxed shadow-sm">
              <span className="font-semibold">Hi there! 👋</span>
              <br />
              Need help choosing the perfect piece, checking delivery, or tracking an order? Send us
              a message on WhatsApp.
            </div>

            <div className="space-y-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground px-1">
                Quick messages
              </p>
              <div className="flex flex-wrap gap-1.5">
                {WHATSAPP_QUICK_MESSAGES.map((quick) => (
                  <button
                    key={quick.label}
                    type="button"
                    onClick={() => handleQuickMessage(quick.message)}
                    className="rounded-full border border-border bg-card hover:border-[#128C7E] hover:text-[#128C7E] dark:hover:text-emerald-400 px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors"
                  >
                    {quick.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <textarea
                ref={inputRef}
                rows={2}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Type your message..."
                className="w-full resize-none rounded-xl border border-input bg-background px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#128C7E]/50"
              />
              <a
                href={getWhatsAppUrl(message)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full h-10 rounded-xl bg-[#25D366] hover:bg-[#1ebe5b] text-white text-xs font-semibold uppercase tracking-widest flex items-center justify-center gap-2 transition-colors"
              >
                <Send className="h-3.5 w-3.5" />
                Start Chat on WhatsApp
              </a>
              <p className="text-[10px] text-muted-foreground text-center">
                Opens WhatsApp with your message pre-filled
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Floating trigger */}
      <div className="flex items-center gap-2.5">
        {!open && (
          <span className="hidden sm:inline-flex items-center rounded-full bg-card border border-border/80 shadow-md px-3 py-1.5 text-[11px] font-medium text-foreground animate-in fade-in duration-300">
            Need help? Chat with us
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-label={open ? "Close WhatsApp chat" : "Chat on WhatsApp"}
          aria-expanded={open}
          className="relative h-14 w-14 rounded-full bg-[#25D366] hover:bg-[#1ebe5b] text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95"
        >
          {!open && (
            <span className="absolute inset-0 rounded-full bg-[#25D366] animate-ping opacity-20" />
          )}
          {open ? <X className="h-6 w-6" /> : <WhatsAppIcon className="h-7 w-7 relative z-10" />}
          {!open && (
            <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full bg-red-500 border-2 border-background" />
          )}
        </button>
      </div>
    </div>
  );
}
