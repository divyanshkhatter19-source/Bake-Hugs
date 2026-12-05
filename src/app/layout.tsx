import type { Metadata, Viewport } from "next";
import { Fraunces, Manrope, Caveat } from "next/font/google";
import "./globals.css";
import Toolbar from "@/components/Toolbar";
import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";

const display = Fraunces({ subsets: ["latin"], variable: "--f-display", axes: ["SOFT", "opsz"] });
const body = Manrope({ subsets: ["latin"], variable: "--f-body" });
const hand = Caveat({ subsets: ["latin"], variable: "--f-hand" });

export const metadata: Metadata = {
  title: "Bake Hugs | Eggless, refined-sugar-free bakes from Jaipur",
  description: "Cookies, brownies, millet breads, energy balls and granola. No refined flour, no refined sugar, no egg. Shipped across India.",
};
export const viewport: Viewport = { themeColor: "#DFBFA0" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${hand.variable}`}>
      <body>
        <div className="grain" aria-hidden />
        <Toolbar />
        <CartDrawer />
        {children}
        <Footer />
      </body>
    </html>
  );
}
