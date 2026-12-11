"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { useCart, cartTotal, cartCount } from "@/store/cart";
import { inr, productImage } from "@/lib/menu";
import { useHydrated } from "@/lib/useHydrated";

type LenisLike = { stop: () => void; start: () => void } | null | undefined;

export default function CartDrawer() {
  const { lines, open, setOpen, setQty, remove } = useCart();
  const hydrated = useHydrated();
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const lenis = (window as unknown as { __lenis?: LenisLike }).__lenis;
    // freeze the page behind (smooth scroll on the home page, native scroll elsewhere)
    lenis?.stop();
    const prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";

    const focusables = () => [...(panel.current?.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input, select, textarea") ?? [])];
    // wait for the slide-in to start before moving focus, so the browser doesn't jump-scroll
    const t = setTimeout(() => panel.current?.querySelector<HTMLElement>(".icon-btn")?.focus({ preventScroll: true }), 60);

    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return setOpen(false);
      if (e.key !== "Tab") return;
      // keep Tab inside the drawer while it's open
      const f = focusables();
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", key);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", key);
      document.documentElement.style.overflow = prevOverflow;
      lenis?.start();
      opener?.focus?.({ preventScroll: true });
    };
  }, [open, setOpen]);

  if (!hydrated) return null;
  const n = cartCount(lines);

  return (
    <>
      <div className={"scrim" + (open ? " on" : "")} onClick={() => setOpen(false)} aria-hidden />
      <aside
        ref={panel}
        className={"drawer" + (open ? " on" : "")}
        aria-label="Your box"
        aria-hidden={!open}
        inert={!open}
        role="dialog"
        aria-modal="true"
        data-lenis-prevent
      >
        <div className="drawer-head">
          <h2 className="display-sm">Your box {n > 0 && <span className="muted count">({n})</span>}</h2>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close your box">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden><path d="M3 3l10 10M13 3L3 13" /></svg>
          </button>
        </div>

        {lines.length === 0 ? (
          <div className="drawer-empty">
            <p className="hand big">Your box is empty</p>
            <p className="muted">Cookies, brownies, millet breads… pick something sweet.</p>
            <Link href="/shop" className="clay-btn primary" onClick={() => setOpen(false)}>Browse the menu</Link>
          </div>
        ) : (
          <ul className="lines">
            {lines.map((l, i) => (
              <li key={l.slug + l.variant} style={{ "--i": i } as React.CSSProperties}>
                <Link href={`/product/${l.slug}`} className="line-img" onClick={() => setOpen(false)} tabIndex={-1} aria-hidden>
                  <Image src={productImage(l.slug)} alt="" width={72} height={88} />
                </Link>
                <div className="line-main">
                  <Link href={`/product/${l.slug}`} onClick={() => setOpen(false)}><strong>{l.name}</strong></Link>
                  <span className="muted">{l.variant}, {inr(l.price)} each</span>
                  <div className="line-row">
                    <div className="qty">
                      <button onClick={() => setQty(l.slug, l.variant, l.qty - 1)} aria-label={l.qty === 1 ? `Remove ${l.name}` : `One less ${l.name}`}>−</button>
                      <span aria-live="polite"><span key={l.qty} className="qty-n">{l.qty}</span></span>
                      <button onClick={() => setQty(l.slug, l.variant, l.qty + 1)} disabled={l.qty >= 50} aria-label={`One more ${l.name}`}>+</button>
                    </div>
                    <button className="line-remove" onClick={() => remove(l.slug, l.variant)}>Remove</button>
                  </div>
                </div>
                <strong className="line-total">{inr(l.price * l.qty)}</strong>
              </li>
            ))}
          </ul>
        )}

        {lines.length > 0 && (
          <div className="drawer-foot">
            <div className="total"><span>Subtotal</span><strong>{inr(cartTotal(lines))}</strong></div>
            <Link href="/checkout" className="clay-btn primary block" onClick={() => setOpen(false)}>Checkout</Link>
            <p className="fine">You&apos;ll confirm on WhatsApp. Delivery charge and UPI payment are settled there.</p>
          </div>
        )}
      </aside>
    </>
  );
}
