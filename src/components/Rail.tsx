"use client";
import { useEffect, useState } from "react";
import { categories, byCategory, inr } from "@/lib/menu";
import { stages } from "@/three/stages";
import { bySlug } from "@/lib/menu";
import { scrollToId } from "./SmoothScroll";
import { useCart } from "@/store/cart";

/** Left scroll card: shows where you are in the story, expands into a category panel. */
export default function Rail() {
  const [stage, setStage] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const add = useCart((s) => s.add);

  useEffect(() => {
    const h = (e: Event) => setStage((e as CustomEvent<number>).detail);
    window.addEventListener("bh:stage", h);
    return () => window.removeEventListener("bh:stage", h);
  }, []);

  const s = stages[stage];
  const activeCat = s?.type === "product" && stage > 1 ? bySlug(s.slug)?.category : null;
  const progress = stage / (stages.length - 1);

  return (
    <aside className={"rail glass" + (open ? " expanded" : "")} aria-label="Sections">
      <div className="rail-track"><div className="rail-fill" style={{ height: `${progress * 100}%` }} /></div>
      <ul className="rail-list">
        <li><button className={stage <= 1 ? "on" : ""} onClick={() => { setOpen(null); scrollToId(stage === 0 ? "promise" : "hero"); }}>{stage === 0 ? "Promise" : "Welcome"}</button></li>
        {categories.map((c) => (
          <li key={c.slug}>
            <button className={activeCat === c.slug ? "on" : ""} onClick={() => { setOpen(open === c.slug ? null : c.slug); scrollToId(byCategory(c.slug)[0].slug); }}>
              {c.name}
            </button>
          </li>
        ))}
        <li><button className={s?.type === "gift" ? "on" : ""} onClick={() => { setOpen(null); scrollToId("gift"); }}>Order</button></li>
      </ul>
      {open && (
        <div className="rail-panel">
          <p className="eyebrow">{categories.find((c) => c.slug === open)?.tagline}</p>
          {byCategory(open as never).map((p) => (
            <div key={p.slug} className="rail-item">
              <button className="rail-name" onClick={() => scrollToId(p.slug)}>{p.name}</button>
              <button className="chip" onClick={() => add({ slug: p.slug, name: p.name, variant: p.variants[0].label, price: p.variants[0].price })}>
                + {p.variants[0].label} · {inr(p.variants[0].price)}
              </button>
            </div>
          ))}
          <button className="rail-close" onClick={() => setOpen(null)}>Close</button>
        </div>
      )}
    </aside>
  );
}
