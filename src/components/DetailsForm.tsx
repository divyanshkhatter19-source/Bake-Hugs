"use client";
import { useState } from "react";
import { saveProfile, type Profile, type ProfileInput } from "@/lib/auth";
import { toIndianE164, isEmail, isPin, digits } from "@/lib/validate";

/** Name, email and delivery address, saved to the signed-in user's profile. */
export default function DetailsForm({ profile, cta = "Save details", onSaved }: { profile: Profile; cta?: string; onSaved?: () => void }) {
  const [f, setF] = useState<Record<keyof ProfileInput, string>>({
    full_name: profile.full_name ?? "",
    phone: profile.phone?.replace(/^\+91/, "") ?? "",
    email: profile.email ?? "",
    address: profile.address ?? "",
    city: profile.city ?? "",
    pin: profile.pin ?? "",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const set = (k: keyof ProfileInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  const emailOk = !f.email.trim() || isEmail(f.email);
  const pinOk = !f.pin || isPin(f.pin);
  const phoneOk = !!toIndianE164(f.phone);
  const valid = f.full_name.trim().length >= 2 && phoneOk && emailOk && pinOk;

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
      <label className="field">Mobile number
        <span className="phone-input">
          <span className="cc">+91</span>
          <input required value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/[^\d\s+-]/g, "").slice(0, 15) })}
            inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" />
        </span>
      </label>
      {f.phone && !phoneOk && <p className="form-err">Enter a 10-digit Indian mobile number.</p>}
      <label className="field">Email
        <input type="email" value={f.email} onChange={set("email")} autoComplete="email" inputMode="email" placeholder="you@example.com" />
      </label>
      {!emailOk && <p className="form-err">Check the email address.</p>}
      <label className="field">Delivery address<textarea rows={3} value={f.address} onChange={set("address")} autoComplete="street-address" placeholder="House, street, area" /></label>
      <div className="row2">
        <label className="field">City<input value={f.city} onChange={set("city")} autoComplete="address-level2" placeholder="Jaipur" /></label>
        <label className="field">PIN code
          <input value={f.pin} onChange={(e) => setF({ ...f, pin: digits(e.target.value, 6) })} inputMode="numeric" autoComplete="postal-code" placeholder="302001" />
        </label>
      </div>
      {!pinOk && <p className="form-err">Enter a 6-digit PIN code.</p>}
      <button className={"clay-btn primary" + (busy ? " is-busy" : "")} disabled={!valid || busy} aria-busy={busy}>{busy ? <><span className="spinner sm" aria-hidden /> Saving…</> : cta}</button>
      {msg && <p className={msg.ok ? "fine" : "form-err"} role="status">{msg.text}</p>}
    </form>
  );
}
