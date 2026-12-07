"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { categories } from "@/lib/menu";
import { useCart, cartCount } from "@/store/cart";
import { useUser } from "@/lib/auth";
import { useHydrated } from "@/lib/useHydrated";

export default function Toolbar() {
  const [menu, setMenu] = useState(false);
  const lines = useCart((s) => s.lines);
  const setOpen = useCart((s) => s.setOpen);
  const { user, profile, admin } = useUser();
  const bar = useRef<HTMLElement>(null);
  const closeT = useRef<ReturnType<typeof setTimeout> | null>(null);
  // open instantly, close after a short grace period so crossing the gap doesn't dismiss it
  const openMenu = () => { if (closeT.current) clearTimeout(closeT.current); setMenu(true); };
  const closeSoon = () => { if (closeT.current) clearTimeout(closeT.current); closeT.current = setTimeout(() => setMenu(false), 280); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    window.addEventListener("keydown", k);
    return () => { window.removeEventListener("keydown", k); if (closeT.current) clearTimeout(closeT.current); };
  }, []);

  // magnetic hover on toolbar items
  useEffect(() => {
    const items = bar.current?.querySelectorAll<HTMLElement>("[data-mag]") ?? [];
    const on = (e: PointerEvent) => {
      const el = e.currentTarget as HTMLElement, r = el.getBoundingClientRect();
      el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.18}px, ${(e.clientY - r.top - r.height / 2) * 0.25}px)`;
    };
    const off = (e: PointerEvent) => ((e.currentTarget as HTMLElement).style.transform = "");
    items.forEach((el) => { el.addEventListener("pointermove", on); el.addEventListener("pointerleave", off); });
    return () => items.forEach((el) => { el.removeEventListener("pointermove", on); el.removeEventListener("pointerleave", off); });
  }, []);

  const hydrated = useHydrated();
  const n = hydrated ? cartCount(lines) : 0;
  const initial = user ? profile?.full_name?.trim()[0] : undefined;

  return (
    <header className="toolbar glass" ref={bar} onMouseLeave={closeSoon}>
      <Link href="/" className="brand" data-mag aria-label="Bake Hugs home">
        <span className="brand-mark" aria-hidden>♥</span> Bake Hugs
      </Link>
      <nav className="tb-links">
        <button data-mag className="tb-link" aria-expanded={menu} onClick={() => setMenu((m) => !m)} onMouseEnter={openMenu}>
          Shop <span className={"chev" + (menu ? " up" : "")}>⌄</span>
        </button>
        <Link data-mag className="tb-link hide-sm" href="/#promise">Our promise</Link>
        <Link data-mag className="tb-link hide-sm" href="/track">Track order</Link>
      </nav>
      <div className="tb-right">
        <Link data-mag href={admin ? "/admin" : user ? "/account" : "/login"} className="tb-avatar" aria-label="Account">{initial ? initial.toUpperCase() : "☺"}</Link>
        <button data-mag className="clay-btn tb-cart" onClick={() => setOpen(true)}>
          Cart {n > 0 && <span className="badge" aria-label={`${n} items`}>{n}</span>}
        </button>
      </div>
      {menu && (
        <div className="mega" role="menu" onMouseEnter={openMenu} onMouseLeave={closeSoon}>
          {categories.map((c) => (
            <Link key={c.slug} href={`/shop/${c.slug}`} className="mega-item" onClick={() => setMenu(false)}>
              <strong>{c.name}</strong>
              <span>{c.tagline}</span>
            </Link>
          ))}
          <Link href="/shop" className="mega-item all" onClick={() => setMenu(false)}><strong>All products →</strong></Link>
        </div>
      )}
    </header>
  );
}
