import Link from "next/link";
import Image from "next/image";
import type { Product } from "@/lib/menu";
import { inr, productImage } from "@/lib/menu";
import AddToCart from "./AddToCart";

export default function ProductTile({ p }: { p: Product }) {
  return (
    <article className="tile clay">
      <Link href={`/product/${p.slug}`} className="tile-art" aria-label={p.name}>
        <Image src={productImage(p.slug)} alt={p.name} fill sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 380px" className="tile-photo" />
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
