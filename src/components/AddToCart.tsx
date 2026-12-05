"use client";
import { useState } from "react";
import type { Product } from "@/lib/menu";
import { inr } from "@/lib/menu";
import { useCart } from "@/store/cart";

export default function AddToCart({ p, compact }: { p: Product; compact?: boolean }) {
  const [v, setV] = useState(0);
  const [qty, setQty] = useState(1);
  const add = useCart((s) => s.add);
  const variant = p.variants[v];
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
            <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Less">−</button>
            <span>{qty}</span>
            <button onClick={() => setQty(qty + 1)} aria-label="More">+</button>
          </div>
        )}
        <button className="clay-btn primary" onClick={() => add({ slug: p.slug, name: p.name, variant: variant.label, price: variant.price }, qty)}>
          Add · {inr(variant.price * qty)}
        </button>
      </div>
    </div>
  );
}
