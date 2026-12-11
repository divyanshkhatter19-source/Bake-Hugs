"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { useCart, cartTotal } from "@/store/cart";
import { bySlug, inr, productImage } from "@/lib/menu";
import { quote, fmtDate, isoDate, RULES } from "@/lib/delivery";
import { placeOrder, whatsappLink } from "@/lib/orders";
import { useUser, saveProfile } from "@/lib/auth";
import { useHydrated } from "@/lib/useHydrated";
import { toIndianE164, prettyPhone, digits } from "@/lib/validate";

type Form = { name: string; phone: string; address: string; pin: string; date: string; note: string };

export default function Checkout() {
  const router = useRouter();
  const hydrated = useHydrated();
  const { lines, clear, remove } = useCart();
  const { user, profile } = useUser();
  const [f, setF] = useState<Form>({ name: "", phone: "", address: "", pin: "", date: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  // Fill from the saved profile once it arrives (never overwrite what was typed).
  useEffect(() => {
    if (!profile) return;
    setF((x) => ({
      ...x,
      name: x.name || profile.full_name || "",
      phone: x.phone || (profile.phone ?? "").replace(/^\+91/, ""),
      address: x.address || [profile.address, profile.city].filter(Boolean).join(", "),
      pin: x.pin || profile.pin || "",
    }));
  }, [profile]);

  const products = useMemo(() => lines.map((l) => bySlug(l.slug)).filter((p) => !!p), [lines]);
  const q = useMemo(() => (f.pin.length === 6 ? quote(f.pin, products) : null), [f.pin, products]);
  const minDate = q?.ok ? isoDate(q.earliest) : "";
  useEffect(() => { if (minDate && (!f.date || f.date < minDate)) setF((x) => ({ ...x, date: minDate })); }, [minDate, f.date]);

  const blocked = new Set(q?.blocked ?? []);
  const total = cartTotal(lines);
  const phone = toIndianE164(f.phone);

  const missing = [
    f.pin.length !== 6 && "Enter your 6-digit PIN code",
    q && !q.ok && (q.error ?? "Check the PIN code"),
    blocked.size > 0 && "Remove the items marked as unable to travel",
    f.address.trim().length < 8 && "Add your full delivery address",
    q?.ok && (!f.date || f.date < minDate) && "Pick a delivery date",
    f.name.trim().length < 2 && "Add your name",
    !phone && "Add a 10-digit mobile number",
  ].filter(Boolean) as string[];
  const valid = lines.length > 0 && missing.length === 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!valid || !q?.ok || !phone) return;
    setBusy(true); setErr(null);
    const tab = window.open("", "_blank"); // open now, during the click, so pop-up blockers allow it
    const { order, error } = await placeOrder({
      items: lines,
      region: q.region,
      customer: { name: f.name.trim(), phone: prettyPhone(phone), address: f.address.trim(), pin: q.pin, date: f.date, note: f.note.trim() || undefined },
    });
    if (!order) { tab?.close(); setErr(error); setBusy(false); return; }
    if (user && profile) {
      const patch: Record<string, string> = {};
      if (!profile.phone) patch.phone = phone;
      if (!profile.address) patch.address = f.address.trim();
      if (!profile.pin) patch.pin = q.pin;
      if (Object.keys(patch).length) saveProfile(user.id, patch);
    }
    const link = whatsappLink(order);
    if (tab) tab.location.href = link; else window.location.href = link;
    clear();
    router.push(`/orders/${order.code}?sent=1`);
  }

  if (!hydrated) return <main className="page" />;
  if (!lines.length) return (
    <main className="page empty-state">
      <p className="hand eyebrow-hand">Nothing to send yet</p>
      <h1 className="display-md">Your box is empty</h1>
      <div className="hero-cta"><Link className="clay-btn primary" href="/shop">Browse the menu</Link></div>
    </main>
  );

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <main className="page">
      <div className="page-head">
        <p className="hand eyebrow-hand">Almost there</p>
        <h1 className="display-md">Checkout</h1>
        {!user && <p className="muted"><Link className="link" href="/login?next=/checkout">Sign in</Link> to fill this in automatically next time.</p>}
      </div>

      <div className="checkout">
        <form className="co-form" onSubmit={submit} noValidate>
          <fieldset className="glass panel co-step">
            <legend><span className="co-num">1</span> Where should it go?</legend>
            <label className="field">PIN code
              <input value={f.pin} onChange={(e) => setF({ ...f, pin: digits(e.target.value, 6) })} inputMode="numeric" autoComplete="postal-code" placeholder="302001" />
            </label>
            {q && !q.ok && <p className="quote warn">{q.error}</p>}
            {q?.ok && (
              <p className="quote">
                <strong>{q.region}</strong> · about {q.km.toLocaleString("en-IN")} km from Jaipur · {q.tier}.<br />
                Earliest delivery <strong>{fmtDate(q.earliest)}</strong> ({q.leadDays} day{q.leadDays > 1 ? "s" : ""} to bake and ship).
              </p>
            )}
            {blocked.size > 0 && (
              <p className="quote warn">
                Some items can&apos;t travel this far: refrigerated bakes stay within {RULES.fridgeMaxKm} km and brownies within {RULES.brownieMaxKm} km. Remove them from your box to continue.
              </p>
            )}
            <label className="field">Full address<textarea rows={3} value={f.address} onChange={set("address")} autoComplete="street-address" placeholder="House, street, area, city" /></label>
          </fieldset>

          <fieldset className="glass panel co-step" disabled={!q?.ok}>
            <legend><span className="co-num">2</span> When?</legend>
            <label className="field">Deliver on or after
              <input type="date" min={minDate} value={f.date} onChange={set("date")} />
            </label>
            {!q?.ok && <p className="fine">Enter your PIN code first to see the earliest date.</p>}
          </fieldset>

          <fieldset className="glass panel co-step">
            <legend><span className="co-num">3</span> Who&apos;s it for?</legend>
            <div className="row2">
              <label className="field">Name<input value={f.name} onChange={set("name")} autoComplete="name" /></label>
              <label className="field">Mobile number
                <span className="phone-input">
                  <span className="cc">+91</span>
                  <input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/[^\d\s+-]/g, "").slice(0, 15) })} inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" />
                </span>
              </label>
            </div>
            <label className="field">Note for Rashi <span className="fine">(optional)</span>
              <input value={f.note} onChange={set("note")} placeholder="Gift message, sugar-free request…" maxLength={300} />
            </label>
          </fieldset>

          {tried && missing.length > 0 && (
            <ul className="co-missing" role="alert">{missing.map((m) => <li key={m}>{m}</li>)}</ul>
          )}
          {err && <p className="quote warn" role="alert">{err}</p>}

          <button className={"clay-btn primary block co-send" + (busy ? " is-busy" : "")} disabled={busy} aria-busy={busy}>
            {busy ? <><span className="spinner sm" aria-hidden /> Opening WhatsApp…</> : `Send order on WhatsApp · ${inr(total)}`}
          </button>
          <p className="fine">This opens WhatsApp with everything filled in. Rashi confirms the delivery charge and shares UPI details there.</p>
        </form>

        <aside className="glass panel co-summary">
          <h2 className="display-sm">Your box</h2>
          <ul className="co-lines">
            {lines.map((l) => (
              <li key={l.slug + l.variant} className={blocked.has(l.slug) ? "blocked" : ""}>
                <Image src={productImage(l.slug)} alt="" width={52} height={52} />
                <span className="co-line-name">{l.name}<span className="muted"> · {l.variant} × {l.qty}</span>
                  {blocked.has(l.slug) && <><br /><span className="form-err">Can&apos;t travel to {q?.region}</span> <button type="button" className="link" onClick={() => remove(l.slug, l.variant)}>Remove</button></>}
                </span>
                <span>{inr(l.price * l.qty)}</span>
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
