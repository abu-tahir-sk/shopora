import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import { FloatingCompareBar } from "@/components/product/floating-compare-bar";
import { WhatsAppWidget } from "@/components/whatsapp/whatsapp-widget";

export default function ShopLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
      <FloatingCompareBar />
      <WhatsAppWidget />
    </div>
  );
}
