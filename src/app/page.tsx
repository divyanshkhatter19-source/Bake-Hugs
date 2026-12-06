import Link from "next/link";
import HomeStage from "@/components/HomeStage";
import AddToCart from "@/components/AddToCart";
import ScrollCue from "@/components/ScrollCue";
import { products, categories, promises, inr, brand } from "@/lib/menu";
import { stages } from "@/three/stages";

export default function Home() {
  const idx = (id: string) => stages.findIndex((s) => s.id === id);
  return (
    <main className="home">
      <HomeStage />

      <section id="hero" data-stage={idx("hero")} className="stage hero">
        <div className="hero-copy" data-reveal data-zone>
          <p className="hand eyebrow-hand">baked with love, in Jaipur</p>
          <h1 className="display">Baked<br />with love</h1>
          <p className="lede">Cookies, brownies, millet breads and energy balls. No refined flour, no refined sugar, no egg.</p>
          <div className="hero-cta">
            <Link href="/shop" className="clay-btn primary">Order a box</Link>
            <ScrollCue to="promise" className="clay-btn">Scroll the menu ↓</ScrollCue>
          </div>
        </div>
        <ul className="hero-facts">
          <li>Eggless, always</li><li>From {inr(109)}</li><li>Ships across India</li>
        </ul>
      </section>

      <section id="promise" data-stage={idx("promise")} className="stage promise">
        <div className="promise-card glass" data-reveal>
          <p className="eyebrow">The Bake Hugs promise</p>
          {promises.map((p) => <h2 key={p} className="promise-line">{p}</h2>)}
        </div>
      </section>

      {products.map((p, i) => {
        const cat = categories.find((c) => c.slug === p.category)!;
        const first = i === 0 || products[i - 1].category !== p.category;
        const side = stages[idx(p.slug)].side > 0 ? "left" : "right"; // copy opposite the object
        return (
          <section key={p.slug} id={p.slug} data-stage={idx(p.slug)} className={`stage product-stage copy-${side}`}>
            <div className="stage-copy" data-reveal data-zone>
              {first && <p className="chapter hand">{cat.name}</p>}
              <p className="eyebrow">{cat.name} · {String(i + 1).padStart(2, "0")}/{products.length}</p>
              <h2 className="display-md">{p.name}</h2>
              <p className="lede">{p.blurb}</p>
              <p className="fine">{p.shelfLife}{p.storage === "fridge" ? " · Delivered within Jaipur only" : ""}</p>
              <div className="glass stage-buy"><AddToCart p={p} /></div>
              <Link className="link" href={`/product/${p.slug}`}>See it up close →</Link>
            </div>
          </section>
        );
      })}

      <section id="gift" data-stage={idx("gift")} className="stage gift">
        <div className="gift-copy glass" data-reveal data-zone>
          <p className="eyebrow">How ordering works</p>
          <h2 className="display-md">Pack a box, send it on WhatsApp</h2>
          <ol className="steps">
            <li><strong>Fill your box.</strong> <span>Pick sizes and add them to your cart.</span></li>
            <li><strong>Enter your PIN code.</strong> <span>We work out the earliest delivery date from Jaipur.</span></li>
            <li><strong>Send on WhatsApp.</strong> <span>Your order goes straight to Rashi with everything filled in.</span></li>
            <li><strong>Track it.</strong> <span>Follow it from the oven to your door.</span></li>
          </ol>
          <div className="hero-cta">
            <Link href="/shop" className="clay-btn primary">Start your box</Link>
            <a className="clay-btn" href={`https://wa.me/${brand.whatsapp}`} target="_blank" rel="noreferrer">Ask on WhatsApp</a>
          </div>
        </div>
      </section>
    </main>
  );
}
