import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductTile from "@/components/ProductTile";
import { categories, byCategory, type CategorySlug } from "@/lib/menu";

export function generateStaticParams() { return categories.map((c) => ({ category: c.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ category: string }> }): Promise<Metadata> {
  const { category } = await params;
  const cat = categories.find((c) => c.slug === category);
  return cat ? { title: cat.name, description: cat.tagline, alternates: { canonical: `/shop/${cat.slug}` } } : {};
}

export default async function Category({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const cat = categories.find((c) => c.slug === category);
  if (!cat) notFound();
  return (
    <main className="page">
      <div className="page-head">
        <p className="hand eyebrow-hand">{cat.tagline}</p>
        <h1 className="display-md">{cat.name}</h1>
      </div>
      <nav className="filters">
        <Link className="chip" href="/shop">All</Link>
        {categories.map((c) => <Link key={c.slug} className={"chip" + (c.slug === cat.slug ? " on" : "")} href={`/shop/${c.slug}`}>{c.name}</Link>)}
      </nav>
      <div className="grid">{byCategory(cat.slug as CategorySlug).map((p) => <ProductTile key={p.slug} p={p} />)}</div>
    </main>
  );
}
