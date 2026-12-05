import Link from "next/link";
import type { Product } from "@/lib/menu";
import { inr } from "@/lib/menu";
import AddToCart from "./AddToCart";

const swatch = (p: Product) => {
  const s = p.shape;
  return s.kind === "cookie" ? s.dough : s.kind === "brownie" ? "#2b150b" : s.kind === "loaf" ? s.crust : s.kind === "balls" ? s.color : s.base;
};

export default function ProductTile({ p }: { p: Product }) {
  return (
    <article className="tile clay">
      <Link href={`/product/${p.slug}`} className="tile-art" style={{ ["--c" as string]: swatch(p) }} aria-label={p.name}>
        <span className="blob" />
        <span className="tag-price">from {inr(p.variants[0].price)}</span>
      </Link>
      <div className="tile-body">
        <Link href={`/product/${p.slug}`}><h3>{p.name}</h3></Link>
        <p className="muted">{p.blurb}</p>
        <div className="tags">{p.tags.map((t) => <span key={t} className="chip ghost">{t}</span>)}{p.storage === "fridge" && <span className="chip ghost cobalt">Jaipur only</span>}</div>
        <AddToCart p={p} compact />
      </div>
    </article>
  );
}
