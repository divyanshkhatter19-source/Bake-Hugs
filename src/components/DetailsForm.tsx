"use client";
import { useState } from "react";
import { saveProfile, type Profile, type ProfileInput } from "@/lib/useUser";

/** Name, email and delivery address, saved to the signed-in user's profile. */
export default function DetailsForm({ profile, cta = "Save details", onSaved }: { profile: Profile; cta?: string; onSaved?: () => void }) {
  const [f, setF] = useState<Record<keyof ProfileInput, string>>({
    full_name: profile.full_name ?? "",
    email: profile.email ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    pin: profile.pin ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof ProfileInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const emailOk = !f.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim());
  const pinOk = !f.pin || /^[1-8]\d{5}$/.test(f.pin);
  const valid = f.full_name.trim().length >= 2 && emailOk && pinOk;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setBusy(true);
    const { error } = await saveProfile(profile.id, f);
    setBusy(false);
    setMsg(error ? { ok: false, text: error } : { ok: true, text: "Saved." });
    if (!error) onSaved?.();
  };

  return (
    <form className="details-form" onSubmit={submit}>
      <label className="field">Your name<input required value={f.full_name} onChange={set("full_name")} autoComplete="name" placeholder="Full name" /></label>
      <label className="field">Email <span className="fine">(optional)</span>
        <input type="email" value={f.email} onChange={set("email")} autoComplete="email" inputMode="email" placeholder="you@example.com" />
      </label>
      {!emailOk && <p className="form-err">Check the email address.</p>}
      <label className="field">Delivery address<textarea rows={3} value={f.address} onChange={set("address")} autoComplete="street-address" placeholder="House, street, area" /></label>
      <div className="row2">
        <label className="field">City<input value={f.city} onChange={set("city")} autoComplete="address-level2" placeholder="Jaipur" /></label>
        <label className="field">PIN code
          <input value={f.pin} onChange={(e) => setF({ ...f, pin: e.target.value.replace(/\D/g, "").slice(0, 6) })} inputMode="numeric" autoComplete="postal-code" placeholder="302001" />
        </label>
      </div>
      {!pinOk && <p className="form-err">Enter a 6-digit PIN code.</p>}
      <button className="clay-btn primary" disabled={!valid || busy}>{busy ? "Saving…" : cta}</button>
      {msg && <p className={msg.ok ? "fine" : "form-err"} role="status">{msg.text}</p>}
    </form>
  );
}
