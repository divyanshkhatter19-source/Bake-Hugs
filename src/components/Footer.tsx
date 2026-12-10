import Link from "next/link";
import { brand, categories } from "@/lib/menu";

export default function Footer() {
  return (
    <footer className="footer" data-zone>
      <div className="foot-inner">
        <div className="foot-brand">
          <p className="foot-mark">Bake Hugs</p>
          <p className="foot-about">Eggless bakes with no refined flour or refined sugar. Baked to order in {brand.city} by {brand.curator}, shipped across India.</p>
        </div>
        <nav className="foot-col" aria-label="Menu">
          <h2>Menu</h2>
          {categories.map((c) => <Link key={c.slug} href={`/shop/${c.slug}`}>{c.name}</Link>)}
        </nav>
        <nav className="foot-col" aria-label="Orders">
          <h2>Orders</h2>
          <Link href="/shop">Start a box</Link>
          <Link href="/track">Track an order</Link>
          <Link href="/account">Your account</Link>
        </nav>
        <div className="foot-col">
          <h2>Say hello</h2>
          <a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp +{brand.whatsapp.replace(/^91/, "91 ")}</a>
          <a href={`mailto:${brand.email}`}>{brand.email}</a>
          <a href={`https://instagram.com/${brand.instagram}`} target="_blank" rel="noreferrer">Instagram @{brand.instagram}</a>
        </div>
      </div>
      <div className="foot-base">
        <span>© {new Date().getFullYear()} Bake Hugs, {brand.city}</span>
        <span>Thank you for supporting a home bakery</span>
      </div>
    </footer>
  );
}
