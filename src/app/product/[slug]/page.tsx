import Link from "next/link";
import { notFound } from "next/navigation";
import AddToCart from "@/components/AddToCart";
import Viewer from "@/components/Viewer";
import { products, bySlug, categories, promises } from "@/lib/menu";

export function generateStaticParams() { return products.map((p) => ({ slug: p.slug })); }

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = bySlug(slug);
  if (!p) notFound();
  const cat = categories.find((c) => c.slug === p.category)!;
  return (
    <main className="page">
      <div className="pd">
        <div className="pd-view clay"><Viewer slug={p.slug} /></div>
        <div className="pd-info">
          <Link className="eyebrow link" href={`/shop/${cat.slug}`}>← {cat.name}</Link>
          <h1 className="display-md">{p.name}</h1>
          <p className="lede">{p.blurb}</p>
          <div className="tags">{p.tags.map((t) => <span key={t} className="chip ghost">{t}</span>)}</div>
          <div className="glass panel"><AddToCart p={p} /></div>
          <p className="fine"><strong>Shelf life:</strong> {p.shelfLife}</p>
          {p.storage === "fridge" && <p className="quote warn">Needs refrigeration, so we deliver this within Jaipur only.</p>}
          <p className="fine">{promises.slice(0, 3).join(" · ")} · Drag the model to turn it.</p>
        </div>
      </div>
    </main>
  );
}
