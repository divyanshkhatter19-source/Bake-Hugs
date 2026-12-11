"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { categories } from "@/lib/menu";
import { useCart, cartCount } from "@/store/cart";
import { useUser } from "@/lib/auth";
import { useHydrated } from "@/lib/useHydrated";

export default function Toolbar() {
  const [menu, setMenu] = useState(false);
  const lines = useCart((s) => s.lines);
  const drawerOpen = useCart((s) => s.open);
  const setOpen = useCart((s) => s.setOpen);
  const { user, profile, admin } = useUser();
  const pathname = usePathname();
  const bar = useRef<HTMLElement>(null);
  const shopBtn = useRef<HTMLButtonElement>(null);
  const closeT = useRef<ReturnType<typeof setTimeout> | null>(null);

  // open instantly, close after a short grace period so crossing the gap doesn't dismiss it
  const openMenu = () => { if (closeT.current) clearTimeout(closeT.current); setMenu(true); };
  const closeSoon = () => { if (closeT.current) clearTimeout(closeT.current); closeT.current = setTimeout(() => setMenu(false), 280); };

  // Escape closes (and hands focus back); a tap or click anywhere else closes too
  useEffect(() => {
    if (!menu) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); shopBtn.current?.focus(); } };
    const away = (e: PointerEvent) => { if (!bar.current?.contains(e.target as Node)) setMenu(false); };
    window.addEventListener("keydown", key);
    document.addEventListener("pointerdown", away);
    return () => { window.removeEventListener("keydown", key); document.removeEventListener("pointerdown", away); };
  }, [menu]);
  useEffect(() => () => { if (closeT.current) clearTimeout(closeT.current); }, []);
  useEffect(() => setMenu(false), [pathname]);

  // solid once the page moves under it; tucks away while scrolling down, returns on the way up
  const [solid, setSolid] = useState(false);
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      setSolid(y > 24);
      if (Math.abs(y - last) > 6) setTucked(y > last && y > 240);
      last = y;
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const hydrated = useHydrated();
  const n = hydrated ? cartCount(lines) : 0;
  const initial = user ? profile?.full_name?.trim()[0] : undefined;
  const hidden = tucked && !menu && !drawerOpen;

  return (
    <header
      className={"toolbar" + (solid || menu ? " solid" : "") + (hidden ? " tucked" : "")}
      ref={bar}
      onMouseLeave={closeSoon}
      onFocus={() => setTucked(false)}
    >
      <nav className="tb-links" aria-label="Main">
        <button ref={shopBtn} className="tb-link" aria-expanded={menu} aria-controls="shop-menu" onClick={() => setMenu((m) => !m)} onMouseEnter={openMenu}>
          Shop <span className={"chev" + (menu ? " up" : "")} aria-hidden />
        </button>
        <Link className="tb-link hide-sm" href="/#promise">Our promise</Link>
        <Link className="tb-link hide-sm" href="/track">Track order</Link>
      </nav>
      <Link href="/" className="brand" aria-label="Bake Hugs home">Bake Hugs</Link>
      <div className="tb-right">
        <Link href={admin ? "/admin" : user ? "/account" : "/login"} className={"tb-avatar" + (initial ? " on" : "")} aria-label={admin ? "Kitchen dashboard" : user ? "Your account" : "Sign in"} title={admin ? "Kitchen" : user ? "Your account" : "Sign in"}>
          {initial ? initial.toUpperCase() : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden><circle cx="12" cy="8.5" r="3.6" /><path d="M4.8 20c1.2-3.6 4-5.4 7.2-5.4s6 1.8 7.2 5.4" strokeLinecap="round" /></svg>
          )}
        </Link>
        <button className="clay-btn tb-cart" onClick={() => setOpen(true)} aria-label={n ? `Your box, ${n} item${n > 1 ? "s" : ""}` : "Your box"} aria-haspopup="dialog">
          Box {n > 0 && <span key={n} className="badge" aria-hidden>{n}</span>}
        </button>
      </div>
      <div id="shop-menu" className={"mega" + (menu ? " on" : "")} inert={!menu} onMouseEnter={openMenu} onMouseLeave={closeSoon}>
        {categories.map((c, i) => (
          <Link key={c.slug} href={`/shop/${c.slug}`} className="mega-item" style={{ "--i": i } as React.CSSProperties} onClick={() => setMenu(false)}>
            <strong>{c.name}</strong>
            <span>{c.tagline}</span>
          </Link>
        ))}
        <Link href="/shop" className="mega-item all" style={{ "--i": categories.length } as React.CSSProperties} onClick={() => setMenu(false)}><strong>See the whole menu</strong></Link>
      </div>
    </header>
  );
}
