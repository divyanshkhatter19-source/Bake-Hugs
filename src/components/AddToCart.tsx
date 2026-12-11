"use client";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/menu";
import { inr } from "@/lib/menu";
import { useCart } from "@/store/cart";

const MAX_QTY = 50;

export default function AddToCart({ p, compact }: { p: Product; compact?: boolean }) {
  const [v, setV] = useState(0);
  const [qty, setQty] = useState(1);
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const add = useCart((s) => s.add);
  const variant = p.variants[v];
  useEffect(() => () => { if (t.current) clearTimeout(t.current); }, []);

  const onAdd = () => {
    add({ slug: p.slug, name: p.name, variant: variant.label, price: variant.price }, qty);
    setDone(true);
    if (t.current) clearTimeout(t.current);
    t.current = setTimeout(() => setDone(false), 1400);
  };

  return (
    <div className={"atc" + (compact ? " compact" : "")}>
      {p.variants.length > 1 && (
        <div className="seg" role="radiogroup" aria-label="Size">
          {p.variants.map((x, i) => (
            <button key={x.label} role="radio" aria-checked={i === v} className={i === v ? "on" : ""} onClick={() => setV(i)}>
              {x.label}
            </button>
          ))}
        </div>
      )}
      <div className="atc-row">
        {!compact && (
          <div className="qty">
            <button onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1} aria-label="One less">−</button>
            <span aria-live="polite"><span key={qty} className="qty-n">{qty}</span></span>
            <button onClick={() => setQty(Math.min(MAX_QTY, qty + 1))} disabled={qty >= MAX_QTY} aria-label="One more">+</button>
          </div>
        )}
        <button className={"clay-btn primary" + (done ? " is-done" : "")} onClick={onAdd} aria-label={`Add ${qty} ${p.name}, ${variant.label}, to your box`}>
          {done ? (
            <><svg className="btn-icon" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3 8.5l3.2 3L13 4.5" /></svg> Added</>
          ) : (
            <>Add · {inr(variant.price * qty)}</>
          )}
        </button>
      </div>
    </div>
  );
}
