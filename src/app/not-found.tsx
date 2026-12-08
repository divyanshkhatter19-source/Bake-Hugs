import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page empty-state">
      <p className="hand eyebrow-hand">Only crumbs left</p>
      <h1 className="display-md">This page got eaten</h1>
      <p className="lede">The link may be old, or the bake may have left the menu.</p>
      <div className="hero-cta">
        <Link className="clay-btn primary" href="/shop">See the menu</Link>
        <Link className="clay-btn" href="/">Home</Link>
      </div>
    </main>
  );
}
