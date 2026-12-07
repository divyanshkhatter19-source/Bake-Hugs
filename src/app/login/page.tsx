"use client";
import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useUser, signInWithGoogle } from "@/lib/useUser";
import DetailsForm from "@/components/DetailsForm";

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
  const { user, profile, ready, refresh } = useUser();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(params.get("error"));

  const needsDetails = !!profile && (!profile.full_name || !profile.phone);
  const dest = profile?.role === "admin" && !asked ? "/admin" : next;

  // Back from Google: finish details once, then go on (admins land in the kitchen).
  useEffect(() => {
    if (ready && user && profile && !needsDetails) router.replace(dest);
  }, [ready, user, profile, needsDetails, dest, router]);

  const google = async () => {
    setBusy(true); setErr(null);
    const { error } = await signInWithGoogle(asked);
    if (error) { setErr(error); setBusy(false); }
  };

  const details = !!user && needsDetails;

  return (
    <main className="page login-page">
      <div className="glass panel login-card">
        <p className="hand eyebrow-hand">{details ? "almost there" : "welcome"}</p>
        <h1 className="display-md">{details ? "Tell us about you" : "Sign in"}</h1>

        {!ready || (user && !profile) ? (
          <p className="muted">Checking…</p>
        ) : details && profile ? (
          <>
            <p className="muted">Signed in as <strong>{profile.email ?? user?.email}</strong>. Add your number and address once and checkout fills itself.</p>
            <DetailsForm profile={profile} cta="Save and continue" onSaved={async () => { await refresh(); }} />
          </>
        ) : (
          <div className="login-form">
            <p className="muted">Save your address, see past orders and track deliveries.</p>
            <button className="google-btn" onClick={google} disabled={busy}>
              <GoogleMark />
              <span>{busy ? "Opening Google…" : "Continue with Google"}</span>
            </button>
          </div>
        )}

        {err && <p className="form-err" role="alert">{err}</p>}
        {!details && <p className="fine">You can also <Link className="link" href="/shop">order without an account</Link>.</p>}
      </div>
    </main>
  );
}

function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/** Only allow same-site redirects. */
function safeNext(n: string | null) {
  return n && n.startsWith("/") && !n.startsWith("//") ? n : "/account";
}
