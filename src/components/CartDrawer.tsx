"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef } from "react";
import { useCart, cartTotal, cartCount } from "@/store/cart";
import { inr, productImage } from "@/lib/menu";
import { useHydrated } from "@/lib/useHydrated";

export default function CartDrawer() {
  const { lines, open, setOpen, setQty, remove } = useCart();
  const hydrated = useHydrated();
  const panel = useRef<HTMLElement>(null);

  // Escape closes; focus moves into the drawer when it opens.
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    panel.current?.querySelector<HTMLElement>("button, a")?.focus();
    return () => window.removeEventListener("keydown", k);
  }, [open, setOpen]);

  if (!hydrated) return null;
  const n = cartCount(lines);

  return (
    <>
      <div className={"scrim" + (open ? " on" : "")} onClick={() => setOpen(false)} aria-hidden />
      <aside ref={panel} className={"drawer glass" + (open ? " on" : "")} aria-label="Your box" aria-hidden={!open} inert={!open} role="dialog" aria-modal="true">
        <div className="drawer-head">
          <h2 className="display-sm">Your box {n > 0 && <span className="muted count">· {n} item{n > 1 ? "s" : ""}</span>}</h2>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">✕</button>
        </div>

        {lines.length === 0 ? (
          <div className="drawer-empty">
            <p className="hand big">it&apos;s empty</p>
            <p className="muted">Cookies, brownies, millet breads… pick something sweet.</p>
            <Link href="/shop" className="clay-btn primary" onClick={() => setOpen(false)}>Browse the menu</Link>
          </div>
        ) : (
          <ul className="lines">
            {lines.map((l) => (
              <li key={l.slug + l.variant}>
                <Link href={`/product/${l.slug}`} className="line-img" onClick={() => setOpen(false)} tabIndex={-1}>
                  <Image src={productImage(l.slug)} alt="" width={64} height={64} />
                </Link>
                <div className="line-main">
                  <Link href={`/product/${l.slug}`} onClick={() => setOpen(false)}><strong>{l.name}</strong></Link>
                  <span className="muted">{l.variant} · {inr(l.price)}</span>
                  <div className="line-row">
                    <div className="qty">
                      <button onClick={() => setQty(l.slug, l.variant, l.qty - 1)} aria-label={`One less ${l.name}`}>−</button>
                      <span aria-live="polite">{l.qty}</span>
                      <button onClick={() => setQty(l.slug, l.variant, l.qty + 1)} aria-label={`One more ${l.name}`}>+</button>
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
