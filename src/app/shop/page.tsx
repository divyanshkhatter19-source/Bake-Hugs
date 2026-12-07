import Link from "next/link";
import ProductTile from "@/components/ProductTile";
import { products, categories } from "@/lib/menu";

export const metadata = { title: "Shop", description: "The full Bake Hugs menu: cookies, gluten-free, brownies, millet breads, energy balls and granola." };

export default function Shop() {
  return (
    <main className="page">
      <div className="page-head">
        <p className="hand eyebrow-hand">the whole menu</p>
        <h1 className="display-md">Shop</h1>
      </div>
      <nav className="filters">
        <Link className="chip on" href="/shop">All</Link>
        {categories.map((c) => <Link key={c.slug} className="chip" href={`/shop/${c.slug}`}>{c.name}</Link>)}
      </nav>
      <div className="grid">{products.map((p) => <ProductTile key={p.slug} p={p} />)}</div>
    </main>
  );
}
