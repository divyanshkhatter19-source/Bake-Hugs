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


  // the bar turns solid once the page moves under it
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 24);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const hydrated = useHydrated();
  const n = hydrated ? cartCount(lines) : 0;
  const initial = user ? profile?.full_name?.trim()[0] : undefined;

  return (
    <header className={"toolbar" + (solid || menu ? " solid" : "")} ref={bar} onMouseLeave={closeSoon}>
      <nav className="tb-links" aria-label="Main">
        <button className="tb-link" aria-expanded={menu} onClick={() => setMenu((m) => !m)} onMouseEnter={openMenu}>
          Shop <span className={"chev" + (menu ? " up" : "")} aria-hidden />
        </button>
        <Link className="tb-link hide-sm" href="/#promise">Our promise</Link>
        <Link className="tb-link hide-sm" href="/track">Track order</Link>
      </nav>
      <Link href="/" className="brand" aria-label="Bake Hugs home">Bake Hugs</Link>
      <div className="tb-right">
        <Link href={admin ? "/admin" : user ? "/account" : "/login"} className={"tb-avatar" + (initial ? " on" : "")} aria-label={user ? "Your account" : "Sign in"}>
          {initial ? initial.toUpperCase() : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><circle cx="12" cy="8.5" r="3.6" /><path d="M4.8 20c1.2-3.6 4-5.4 7.2-5.4s6 1.8 7.2 5.4" strokeLinecap="round" /></svg>
          )}
        </Link>
        <button className="clay-btn tb-cart" onClick={() => setOpen(true)} aria-label={n ? `Your box, ${n} item${n > 1 ? "s" : ""}` : "Your box"}>
          Box {n > 0 && <span className="badge" aria-hidden>{n}</span>}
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
          <Link href="/shop" className="mega-item all" onClick={() => setMenu(false)}><strong>See the whole menu</strong></Link>
        </div>
      )}
    </header>
  );
}
