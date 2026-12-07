import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope, Caveat } from "next/font/google";
import "./globals.css";
import Toolbar from "@/components/Toolbar";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import { AuthProvider } from "@/lib/auth";
import { SITE_URL } from "@/lib/site";
import Toast from "@/components/Toast";

const display = Fraunces({ subsets: ["latin"], variable: "--f-display", axes: ["SOFT", "opsz"] });
const body = Manrope({ subsets: ["latin"], variable: "--f-body" });
const hand = Caveat({ subsets: ["latin"], variable: "--f-hand" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Bake Hugs | Eggless, refined-sugar-free bakes from Jaipur", template: "%s | Bake Hugs" },
  description: "Cookies, brownies, millet breads, energy balls and granola. No refined flour, no refined sugar, no egg. Shipped across India.",
  openGraph: { siteName: "Bake Hugs", type: "website", locale: "en_IN", images: ["/products/vanilla-choco-chunk.jpg"] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#DFBFA0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <div className="grain" aria-hidden />
        <AuthProvider>
          <Toolbar />
          <CartDrawer />
          <div id="main">{children}</div>
          <Footer />
          <Toast />
        </AuthProvider>
      </body>
    </html>
  );
}
