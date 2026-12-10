import type { Metadata, Viewport } from "next";
import { Bodoni_Moda, Jost } from "next/font/google";
import "./globals.css";
import Toolbar from "@/components/Toolbar";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import { AuthProvider } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";
import { brand } from "@/lib/menu";
import Toast from "@/components/Toast";

const display = Bodoni_Moda({ subsets: ["latin"], variable: "--f-display", style: ["normal", "italic"], axes: ["opsz"] });
const body = Jost({ subsets: ["latin"], variable: "--f-body" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Bake Hugs | Eggless, refined-sugar-free bakes from Jaipur", template: "%s | Bake Hugs" },
  description: "Cookies, brownies, millet breads, energy balls and granola. No refined flour, no refined sugar, no egg. Shipped across India.",
  openGraph: { siteName: "Bake Hugs", type: "website", locale: "en_IN", images: ["/products/vanilla-choco-chunk.jpg"] },
  twitter: { card: "summary_large_image" },
};
const business = {
  "@context": "https://schema.org",
  "@type": "Bakery",
  name: brand.name,
  url: SITE_URL,
  email: brand.email,
  telephone: `+${brand.whatsapp}`,
  address: { "@type": "PostalAddress", addressLocality: brand.city, addressCountry: "IN" },
  sameAs: [`https://instagram.com/${brand.instagram}`],
};

export const viewport: Viewport = { themeColor: "#E6CDB2" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <div className="grain" aria-hidden />
        <AuthProvider>
          <Toolbar />
          <CartDrawer />
          <div id="main">{children}</div>
          <Footer />
          <Toast />
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(business) }} />
        </AuthProvider>
      </body>
    </html>
  );
}
