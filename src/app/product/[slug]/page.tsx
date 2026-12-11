import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import AddToCart from "@/components/AddToCart";
import ProductGallery from "@/components/ProductGallery";
import ProductTile from "@/components/ProductTile";
import { products, bySlug, categories, promises, byCategory, inr, productImage, brand } from "@/lib/menu";
import { RULES } from "@/lib/delivery";
import { SITE_URL } from "@/lib/site";

export function generateStaticParams() { return products.map((p) => ({ slug: p.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = bySlug((await params).slug);
  if (!p) return {};
  const description = `${p.blurb} From ${inr(p.variants[0].price)}. Eggless, no refined sugar. Baked in Jaipur.`;
  return {
    title: p.name,
    description,
    alternates: { canonical: `/product/${p.slug}` },
    openGraph: { title: `${p.name} | Bake Hugs`, description, images: [productImage(p.slug)] },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = bySlug(slug);
  if (!p) notFound();
  const cat = categories.find((c) => c.slug === p.category)!;
  const related = byCategory(p.category).filter((x) => x.slug !== p.slug).slice(0, 3);
  const travel =
    p.storage === "fridge" ? `Needs the fridge, so we hand-deliver it within Jaipur (${RULES.fridgeMaxKm} km).`
    : p.category === "brownies" ? `Fresh tins travel up to ${RULES.brownieMaxKm} km from Jaipur.`
    : "Ships anywhere in India.";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.blurb,
    image: `${SITE_URL}${productImage(p.slug)}`,
    brand: { "@type": "Brand", name: brand.name },
    offers: p.variants.map((v) => ({ "@type": "Offer", name: v.label, price: v.price, priceCurrency: "INR", availability: "https://schema.org/InStock" })),
  };

  return (
    <main className="page">
      <nav className="crumbs" aria-label="Breadcrumb">
        <Link href="/shop">Shop</Link><span aria-hidden>/</span><Link href={`/shop/${cat.slug}`}>{cat.name}</Link>
      </nav>
      <div className="pd">
        <ProductGallery slug={p.slug} name={p.name} />
        <div className="pd-info">
          <p className="eyebrow">{cat.name}</p>
          <h1 className="display-md">{p.name}</h1>
          <p className="lede">{p.blurb}</p>
          <div className="tags">{p.tags.map((t) => <span key={t} className="chip ghost">{t}</span>)}</div>
          <div className="glass panel"><AddToCart p={p} /></div>
          <dl className="pd-facts">
            <div><dt>Shelf life</dt><dd>{p.shelfLife}</dd></div>
            <div><dt>Delivery</dt><dd>{travel}</dd></div>
            <div><dt>Always</dt><dd>{promises.slice(0, 3).map((x, i) => (i ? x[0].toLowerCase() + x.slice(1) : x)).join(", ")}.</dd></div>
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="related">
          <div className="section-head">
            <h2 className="display-sm">More {cat.name.toLowerCase()}</h2>
            <Link className="link" href={`/shop/${cat.slug}`}>See all</Link>
          </div>
          <div className="grid">{related.map((r) => <ProductTile key={r.slug} p={r} />)}</div>
        </section>
      )}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </main>
  );
}
