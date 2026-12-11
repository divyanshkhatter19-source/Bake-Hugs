"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser, updatePassword, resetStillValid, signOut } from "@/lib/auth";
import PasswordInput from "@/components/PasswordInput";

const MIN_PASSWORD = 8;

/** Reached from the emailed reset link, which has already signed the person in. */
export default function ResetPassword() {
  const router = useRouter();
  const { user, ready } = useUser();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // re-check the 30-minute window while the page is open
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 15_000); return () => clearInterval(t); }, []);
  const valid = resetStillValid(user, now);
  const expired = ready && !done && (!user || !valid);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    if (!resetStillValid(user)) return setErr("This reset link has expired. Request a new one.");
    if (pw.length < MIN_PASSWORD) return setErr(`Use at least ${MIN_PASSWORD} characters.`);
    if (pw !== pw2) return setErr("The two passwords don't match.");
    setBusy(true);
    const { error } = await updatePassword(pw);
    setBusy(false);
    if (error) return setErr(error);
    setDone(true);
    setTimeout(() => router.replace("/account"), 1600);
  }

  return (
    <main className="page login-page">
      <div className="glass panel login-card">
        <p className="hand eyebrow-hand">{done ? "All set" : expired ? "Sorry" : "Almost done"}</p>
        <h1 className="display-md">{done ? "Password changed" : expired ? "Link expired" : "Choose a new password"}</h1>

        {!ready ? (
          <p className="muted">Checking your link…</p>
        ) : done ? (
          <p className="muted">You&apos;re signed in with your new password. Taking you to your account…</p>
        ) : !user || !valid ? (
          <>
            <p className="muted">
              {user ? "This reset link was sent more than 30 minutes ago, so it no longer works." : "This reset link is invalid or has expired. Links work for 30 minutes and only once."}
            </p>
            <Link className="clay-btn primary block" href="/login?mode=forgot" onClick={() => user && signOut()}>Send a new link</Link>
          </>
        ) : (
          <form className="login-form" onSubmit={submit} noValidate>
            <p className="muted">Signed in as <strong>{user.email}</strong>.</p>
            <div className="field">
              <label htmlFor="pw-new">New password</label>
              <PasswordInput id="pw-new" value={pw} onChange={setPw} autoComplete="new-password" />
              <span className="fine">At least {MIN_PASSWORD} characters.</span>
            </div>
            <div className="field">
              <label htmlFor="pw-again">Type it again</label>
              <PasswordInput id="pw-again" value={pw2} onChange={setPw2} autoComplete="new-password" />
            </div>
            <button className={"clay-btn primary block" + (busy ? " is-busy" : "")} disabled={busy} aria-busy={busy}>{busy ? <><span className="spinner sm" aria-hidden /> Saving…</> : "Save new password"}</button>
          </form>
        )}
        {err && <p className="form-err" role="alert">{err}</p>}
      </div>
    </main>
  );
}
