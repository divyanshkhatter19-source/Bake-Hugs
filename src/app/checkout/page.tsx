"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCart, cartTotal } from "@/store/cart";
import { bySlug, inr } from "@/lib/menu";
import { quote, fmtDate, isoDate, RULES } from "@/lib/delivery";
import { createOrder, newCode, whatsappLink, type Order } from "@/lib/orders";
import { useUser } from "@/lib/useUser";
import { supabase } from "@/lib/supabase";

export default function Checkout() {
  const router = useRouter();
  const { lines, clear, setQty } = useCart();
  const { user } = useUser();
  const [mounted, setMounted] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", address: "", pin: "", date: "", note: "" });
  const [busy, setBusy] = useState(false);
  useEffect(() => setMounted(true), []);

  // prefill from saved profile
  useEffect(() => {
    if (!user) return;
    supabase()?.from("profiles").select("full_name, phone, address, pin").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (data) setF((x) => ({ ...x, name: x.name || data.full_name || "", phone: x.phone || data.phone || "", address: x.address || data.address || "", pin: x.pin || data.pin || "" }));
    });
  }, [user]);

  const products = lines.map((l) => bySlug(l.slug)!).filter(Boolean);
  const q = useMemo(() => (f.pin.length === 6 ? quote(f.pin, products) : null), [f.pin, products]);
  const minDate = q?.ok ? isoDate(q.earliest) : "";
  useEffect(() => { if (minDate && (!f.date || f.date < minDate)) setF((x) => ({ ...x, date: minDate })); }, [minDate, f.date]);

  const blocked = new Set(q?.blocked ?? []);
  const total = cartTotal(lines);
  const valid = lines.length > 0 && q?.ok && blocked.size === 0 && f.name.trim() && /^\+?\d[\d\s-]{8,}$/.test(f.phone) && f.address.trim().length > 8 && f.date >= minDate;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid || !q) return;
    setBusy(true);
    const tab = window.open("", "_blank"); // open now (user gesture) so it isn't blocked
    const order: Order = {
      code: newCode(), status: "requested", paid: false, total, items: lines, region: q.region,
      customer: { name: f.name.trim(), phone: f.phone.trim(), address: f.address.trim(), pin: q.pin, date: f.date, note: f.note.trim() || undefined },
      created_at: new Date().toISOString(), events: [{ status: "requested", at: new Date().toISOString() }],
    };
    await createOrder(order);
    if (user) await supabase()?.from("profiles").update({ phone: order.customer.phone, address: order.customer.address, pin: order.customer.pin }).eq("id", user.id);
    const link = whatsappLink(order);
    if (tab) tab.location.href = link; else window.location.href = link;
    clear();
    router.push(`/orders/${order.code}?sent=1`);
  }

  if (!mounted) return <main className="page" />;
  if (!lines.length) return (
    <main className="page"><h1 className="display-md">Your box is empty</h1><p className="lede">Head to the <Link className="link" href="/shop">shop</Link> to fill it.</p></main>
  );

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <main className="page">
      <div className="page-head"><p className="hand eyebrow-hand">almost there</p><h1 className="display-md">Order on WhatsApp</h1></div>
      <div className="checkout">
        <form className="glass panel form" onSubmit={submit}>
          <div className="row2">
            <label className="field">Name<input required value={f.name} onChange={set("name")} autoComplete="name" /></label>
            <label className="field">Phone<input required value={f.phone} onChange={set("phone")} inputMode="tel" autoComplete="tel" placeholder="+91" /></label>
          </div>
          <label className="field">Delivery address<textarea required rows={3} value={f.address} onChange={set("address")} autoComplete="street-address" /></label>
          <div className="row2">
            <label className="field">PIN code<input required value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, "").slice(0, 6) })} inputMode="numeric" autoComplete="postal-code" /></label>
            <label className="field">Deliver on or after<input type="date" required min={minDate} value={f.date} onChange={set("date")} disabled={!q?.ok} /></label>
          </div>
          {q && !q.ok && <p className="quote warn">{q.error}</p>}
          {q?.ok && (
            <p className="quote">
              <strong>{q.region}</strong> · about {q.km.toLocaleString("en-IN")} km from Jaipur · {q.tier}.<br />
              Earliest delivery: <strong>{fmtDate(q.earliest)}</strong> ({q.leadDays} day{q.leadDays > 1 ? "s" : ""} lead time).
            </p>
          )}
          {blocked.size > 0 && (
            <p className="quote warn">
              Some items can't travel this far (refrigerated items stay within {RULES.fridgeMaxKm} km, brownies within {RULES.brownieMaxKm} km). Remove them to continue.
            </p>
          )}
          <label className="field">Note for Rashi (optional)<input value={f.note} onChange={set("note")} placeholder="Gift message, sugar-free request…" /></label>
          <button className="clay-btn primary block" disabled={!valid || busy}>{busy ? "Opening WhatsApp…" : "Send order on WhatsApp"}</button>
          <p className="fine">This opens WhatsApp with your order filled in. Rashi confirms the delivery charge and shares UPI details there.</p>
        </form>
        <aside className="glass panel">
          <h2 className="display-sm">Your box</h2>
          <ul className="summary">
            {lines.map((l) => (
              <li key={l.slug + l.variant} className={blocked.has(l.slug) ? "blocked" : ""}>
                <span>{l.name} <span className="muted">({l.variant}) × {l.qty}</span></span>
                <span>{inr(l.price * l.qty)} {blocked.has(l.slug) && <button type="button" className="link" onClick={() => setQty(l.slug, l.variant, 0)}>remove</button>}</span>
              </li>
            ))}
          </ul>
          <div className="total"><span>Subtotal</span><strong>{inr(total)}</strong></div>
          <p className="fine">+ delivery, confirmed on WhatsApp</p>
        </aside>
      </div>
    </main>
  );
}
