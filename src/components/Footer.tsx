import Link from "next/link";
import { brand } from "@/lib/menu";

export default function Footer() {
  return (
    <footer className="footer" data-zone>
      <div className="foot-inner">
        <div>
          <p className="hand big">Bake Hugs</p>
          <p className="muted">Curated by {brand.curator} · baked in {brand.city}, shipped across India.</p>
        </div>
        <div className="foot-links">
          <a href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer">WhatsApp +{brand.whatsapp.replace(/^91/, "91 ")}</a>
          <a href={`https://instagram.com/${brand.instagram}`} target="_blank" rel="noreferrer">@{brand.instagram}</a>
          <Link href="/shop">Shop</Link>
          <Link href="/track">Track order</Link>
        </div>
      </div>
      <p className="fine center">Thank you for your support ♥</p>
    </footer>
  );
}
