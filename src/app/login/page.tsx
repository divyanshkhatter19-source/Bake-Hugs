"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser, signInWithEmail, signUpWithEmail, sendPasswordReset, resendConfirmation } from "@/lib/auth";
import { isEmail } from "@/lib/validate";
import DetailsForm from "@/components/DetailsForm";
import PasswordInput from "@/components/PasswordInput";

type Mode = "signin" | "signup" | "forgot" | "reset-sent" | "confirm-sent";
const MIN_PASSWORD = 8;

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
  const { user, profile, ready, refresh, admin } = useUser();

  const [mode, setMode] = useState<Mode>(params.get("mode") === "forgot" ? "forgot" : params.get("mode") === "signup" ? "signup" : "signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(params.get("error"));
  const [note, setNote] = useState<string | null>(null);

  // admins go straight to the kitchen; customers save their number and address once
  const needsDetails = !!profile && !admin && (!profile.full_name || !profile.phone);
  const dest = admin && !asked ? "/admin" : next;

  // Signed in: finish details once, then go on (admins land in the kitchen).
  useEffect(() => {
    if (ready && user && profile && !needsDetails) router.replace(dest);
  }, [ready, user, profile, needsDetails, dest, router]);

  const go = (m: Mode) => { setMode(m); setErr(null); setNote(null); };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null); setNote(null);
    if (!isEmail(email)) return setErr("Enter a valid email address.");
    if (mode === "signup" && name.trim().length < 2) return setErr("Add your name.");
    if ((mode === "signin" || mode === "signup") && !password) return setErr("Enter your password.");
    if (mode === "signup" && password.length < MIN_PASSWORD) return setErr(`Use at least ${MIN_PASSWORD} characters for your password.`);

    setBusy(true);
    if (mode === "signin") {
      const { error } = await signInWithEmail(email, password);
      if (error) setErr(error);
    } else if (mode === "signup") {
      const { error, confirm } = await signUpWithEmail({ name, email, password, next: asked });
      if (error) setErr(error);
      else if (confirm) setMode("confirm-sent");
    } else if (mode === "forgot") {
      const { error } = await sendPasswordReset(email);
      if (error) setErr(error); else setMode("reset-sent");
    }
    setBusy(false);
  }

  async function resend() {
    setBusy(true); setErr(null);
    const { error } = mode === "reset-sent" ? await sendPasswordReset(email) : await resendConfirmation(email);
    setBusy(false);
    if (error) setErr(error); else setNote("Sent again. It can take a minute to arrive.");
  }

  const details = !!user && needsDetails;
  const head: Record<Mode, [string, string]> = {
    signin: ["Welcome back", "Sign in"],
    signup: ["Welcome", "Create an account"],
    forgot: ["It happens", "Reset your password"],
    "reset-sent": ["Check your inbox", "Email sent"],
    "confirm-sent": ["One more step", "Confirm your email"],
  };
  const [kicker, title] = details ? ["Almost there", "Tell us about you"] : head[mode];

  return (
    <main className="page login-page">
      <div className="glass panel login-card">
        <p className="hand eyebrow-hand">{kicker}</p>
        <h1 className="display-md">{title}</h1>

        {!ready || (user && !profile) ? (
          <p className="muted">Checking…</p>
        ) : details && profile ? (
          <>
            <p className="muted">Signed in as <strong>{profile.email ?? user?.email}</strong>. Add your number and address once and checkout fills itself.</p>
            <DetailsForm profile={profile} cta="Save and continue" onSaved={async () => { await refresh(); }} />
          </>
        ) : mode === "reset-sent" || mode === "confirm-sent" ? (
          <div className="login-form">
            <p className="muted">
              {mode === "reset-sent"
                ? <>If an account exists for <strong>{email}</strong>, we&apos;ve sent it a link that signs you in and lets you choose a new password. The link works for 30 minutes.</>
                : <>We&apos;ve sent a link to <strong>{email}</strong>. Open it to confirm your email and you&apos;ll be signed in.</>}
            </p>
            <p className="fine">Nothing there? Check spam, or send it again.</p>
            <div className="login-actions">
              <button type="button" className="clay-btn" onClick={resend} disabled={busy}>{busy ? "Sending…" : "Send it again"}</button>
              <button type="button" className="link" onClick={() => go("signin")}>Back to sign in</button>
            </div>
          </div>
        ) : (
          <form className="login-form" onSubmit={submit} noValidate>
            {mode !== "forgot" && (
              <div className="login-tabs" role="tablist" aria-label="Account">
                <button type="button" role="tab" aria-selected={mode === "signin"} className={mode === "signin" ? "on" : ""} onClick={() => go("signin")}>Sign in</button>
                <button type="button" role="tab" aria-selected={mode === "signup"} className={mode === "signup" ? "on" : ""} onClick={() => go("signup")}>Create account</button>
              </div>
            )}
            {mode === "forgot" && <p className="muted">Enter the email you signed up with. We&apos;ll send a link that signs you in and lets you set a new password. It works for 30 minutes.</p>}

            {mode === "signup" && (
              <label className="field">Your name
                <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </label>
            )}
            <label className="field">Email
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" inputMode="email" placeholder="you@example.com" />
            </label>
            {mode !== "forgot" && (
              <div className="field">
                <span className="field-row">
                  <label htmlFor="pw">Password</label>
                  {mode === "signin" && <button type="button" className="link small" onClick={() => go("forgot")}>Forgot password?</button>}
                </span>
                <PasswordInput id="pw" value={password} onChange={setPassword} autoComplete={mode === "signup" ? "new-password" : "current-password"} />
                {mode === "signup" && <span className="fine">At least {MIN_PASSWORD} characters.</span>}
              </div>
            )}

            <button className={"clay-btn primary block" + (busy ? " is-busy" : "")} disabled={busy} aria-busy={busy}>
              {busy ? <><span className="spinner sm" aria-hidden /> One moment…</> : mode === "signin" ? "Sign in" : mode === "signup" ? "Create account" : "Send reset link"}
            </button>
            {mode === "forgot" && <button type="button" className="link center" onClick={() => go("signin")}>Back to sign in</button>}
          </form>
        )}

        {err && <p className="form-err" role="alert">{err}</p>}
        {note && <p className="fine" role="status">{note}</p>}
        {!details && <p className="fine">You can also <Link className="link" href="/shop">order without an account</Link>.</p>}
      </div>
    </main>
  );
}

/** Only allow same-site redirects. */
function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/account";
}
