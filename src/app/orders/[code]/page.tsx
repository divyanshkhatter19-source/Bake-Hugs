"use client";
import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { getOrder, whatsappLink, STATUSES, STATUS_LABEL, type Order } from "@/lib/orders";
import { inr, brand } from "@/lib/menu";

export default function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const sent = useSearchParams().get("sent");
  const [o, setO] = useState<Order | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    const load = () => { if (!document.hidden) getOrder(code).then((x) => alive && setO(x)); };
    load();
    const t = setInterval(load, 15000); // live-ish refresh, skipped while the tab is in the background
    document.addEventListener("visibilitychange", load);
    return () => { alive = false; clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [code]);

  if (o === undefined) return <main className="page"><p className="muted">Looking up {code}…</p></main>;
  if (!o) return <main className="page"><h1 className="display-md">We couldn't find {code}</h1><p className="lede">Check the code, or ask us on <a className="link" href={`https://wa.me/${brand.whatsapp}`}>WhatsApp</a> or at <a className="link" href={`mailto:${brand.email}`}>{brand.email}</a>.</p></main>;

  const at = STATUSES.indexOf(o.status as (typeof STATUSES)[number]);
  const when = (s: string) => o.events?.find((e) => e.status === s)?.at;
  return (
    <main className="page">
      <div className="page-head">
        <p className="hand eyebrow-hand">{sent ? "Sent. Finish it in WhatsApp" : "Your order"}</p>
        <h1 className="display-md">{o.code}</h1>
        <p className="muted">{o.customer.name} · {o.region} · deliver on/after {o.customer.date}</p>
      </div>
      <div className="checkout">
        <section className="glass panel">
          {o.status === "cancelled" ? <p className="quote warn">This order was cancelled.</p> : (
            <ol className="timeline">
              {STATUSES.map((s, i) => (
                <li key={s} className={(i <= at ? "done" : "") + (i === at ? " now" : "")}>
                  <strong>{STATUS_LABEL[s]}</strong>
                  {when(s) && <div className="fine">{new Date(when(s)!).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</div>}
                </li>
              ))}
            </ol>
          )}
          {o.status === "requested" && (
            <a className="clay-btn primary" href={whatsappLink(o)} target="_blank" rel="noreferrer">Didn't send? Open WhatsApp again</a>
          )}
        </section>
        <aside className="glass panel">
          <h2 className="display-sm">Items</h2>
          <ul className="summary">{o.items.map((l) => <li key={l.slug + l.variant}><span>{l.name} <span className="muted">({l.variant}) × {l.qty}</span></span><span>{inr(l.price * l.qty)}</span></li>)}</ul>
          <div className="total"><span>Total</span><strong>{inr(o.total)}</strong></div>
          <p className="fine">{o.paid ? "Payment received ✓" : "Payment pending, settled on WhatsApp"}</p>
        </aside>
      </div>
    </main>
  );
}
