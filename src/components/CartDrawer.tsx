"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useCart, cartTotal } from "@/store/cart";
import { inr } from "@/lib/menu";

export default function CartDrawer() {
  const { lines, open, setOpen, setQty } = useCart();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [setOpen]);
  if (!mounted) return null;
  return (
    <>
      <div className={"scrim" + (open ? " on" : "")} onClick={() => setOpen(false)} />
      <aside className={"drawer glass" + (open ? " on" : "")} aria-label="Cart" aria-hidden={!open}>
        <div className="drawer-head">
          <h2 className="display-sm">Your box</h2>
          <button className="icon-btn" onClick={() => setOpen(false)} aria-label="Close cart">✕</button>
        </div>
        {lines.length === 0 ? (
          <p className="muted">Nothing here yet. Scroll the menu and add something sweet.</p>
        ) : (
          <ul className="lines">
            {lines.map((l) => (
              <li key={l.slug + l.variant}>
                <div>
                  <strong>{l.name}</strong>
                  <span className="muted">{l.variant} · {inr(l.price)}</span>
                </div>
                <div className="qty">
                  <button onClick={() => setQty(l.slug, l.variant, l.qty - 1)} aria-label="Less">−</button>
                  <span>{l.qty}</span>
                  <button onClick={() => setQty(l.slug, l.variant, l.qty + 1)} aria-label="More">+</button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="drawer-foot">
          <div className="total"><span>Subtotal</span><strong>{inr(cartTotal(lines))}</strong></div>
          <Link href="/checkout" className={"clay-btn primary block" + (lines.length ? "" : " disabled")} onClick={() => setOpen(false)}>
            Continue to order on WhatsApp
          </Link>
          <p className="fine">Delivery charges and payment (UPI) are confirmed on WhatsApp.</p>
        </div>
      </aside>
    </>
  );
}
