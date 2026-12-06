"use client";
import Link from "next/link";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser, sendOtp, verifyOtp, toIndianE164 } from "@/lib/useUser";
import DetailsForm from "@/components/DetailsForm";

type Step = "phone" | "code" | "details";
const RESEND_S = 60;

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}

function Login() {
  const router = useRouter();
  const params = useSearchParams();
  const asked = params.get("next");
  const next = safeNext(asked);
  const { user, profile, ready, configured, refresh } = useUser();

  const [step, setStep] = useState<Step>("phone");
  const [raw, setRaw] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  // Already signed in: go on, or finish the details step first.
  useEffect(() => {
    if (!ready || !user) return;
    if (profile && !profile.full_name) setStep("details");
    else if (profile) router.replace(profile.role === "admin" && !asked ? "/admin" : next);
  }, [ready, user, profile, next, asked, router]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const e164 = toIndianE164(raw);

  const request = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const p = step === "phone" ? e164 : phone;
    if (!p) return;
    setBusy(true); setErr(null);
    const { error } = await sendOtp(p);
    setBusy(false);
    if (error) return setErr(error);
    setPhone(p); setStep("code"); setCode(""); setWait(RESEND_S);
    setTimeout(() => codeRef.current?.focus(), 50);
  };

  const confirm = async (token: string) => {
    if (token.length !== 6 || busy) return;
    setBusy(true); setErr(null);
    const { error } = await verifyOtp(phone, token);
    setBusy(false);
    if (error) { setErr(error); setCode(""); return; }
    // onAuthStateChange loads the profile; the effect above routes from there.
  };

  return (
    <main className="page login-page">
      <div className="glass panel login-card">
        <p className="hand eyebrow-hand">{step === "details" ? "almost there" : "welcome"}</p>
        <h1 className="display-md">{step === "details" ? "Tell us about you" : "Sign in"}</h1>
        <ol className="login-steps" aria-label="Progress">
          {(["phone", "code", "details"] as Step[]).map((s, i) => (
            <li key={s} className={s === step ? "on" : ["phone", "code", "details"].indexOf(step) > i ? "done" : ""}>
              {["Phone", "Code", "Details"][i]}
            </li>
          ))}
        </ol>

        {step === "phone" && (
          <form onSubmit={request} className="login-form">
            <p className="muted">We&apos;ll text you a 6-digit code. No password needed.</p>
            <label className="field">Mobile number
              <span className="phone-input">
                <span className="cc">+91</span>
                <input value={raw} onChange={(e) => setRaw(e.target.value.replace(/[^\d\s+-]/g, "").slice(0, 15))}
                  inputMode="tel" autoComplete="tel-national" placeholder="98765 43210" autoFocus aria-describedby="phone-hint" />
              </span>
            </label>
            {raw && !e164 && <p className="form-err" id="phone-hint">Enter a 10-digit Indian mobile number.</p>}
            <button className="clay-btn primary" disabled={!e164 || busy}>{busy ? "Sending…" : "Send code"}</button>
            {!configured && <p className="fine">Demo mode: sign-in works once Supabase keys are added.</p>}
          </form>
        )}

        {step === "code" && (
          <form onSubmit={(e) => { e.preventDefault(); confirm(code); }} className="login-form">
            <p className="muted">Enter the code sent to <strong>{pretty(phone)}</strong>.</p>
            <input ref={codeRef} className="otp-input" value={code} aria-label="6-digit code"
              onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(v); if (v.length === 6) confirm(v); }}
              inputMode="numeric" autoComplete="one-time-code" placeholder="••••••" maxLength={6} />
            <button className="clay-btn primary" disabled={code.length !== 6 || busy}>{busy ? "Checking…" : "Verify"}</button>
            <div className="login-alt">
              <button type="button" className="link" onClick={() => { setStep("phone"); setErr(null); }}>Change number</button>
              <button type="button" className="link" disabled={wait > 0 || busy} onClick={() => request()}>
                {wait > 0 ? `Resend in ${wait}s` : "Resend code"}
              </button>
            </div>
          </form>
        )}

        {step === "details" && profile && (
          <>
            <p className="muted">Signed in as <strong>{pretty(profile.phone ?? phone)}</strong>. Save your details once and checkout fills itself.</p>
            <DetailsForm profile={profile} cta="Save and continue" onSaved={async () => { await refresh(); router.replace(profile.role === "admin" && !asked ? "/admin" : next); }} />
          </>
        )}

        {err && <p className="form-err" role="alert">{err}</p>}
        {step !== "details" && <p className="fine">You can also <Link className="link" href="/shop">order without an account</Link>.</p>}
      </div>
    </main>
  );
}

function pretty(p: string) {
  const d = p.replace(/^\+91/, "");
  return d.length === 10 ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p;
}

/** Only allow same-site redirects. */
function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/account";
}
