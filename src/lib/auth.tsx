"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase/client";
import { toIndianE164 } from "./validate";
import { resetLinkFresh } from "./authLinks";

export type Profile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  pin: string | null;
  role: "customer" | "admin";
};
export type ProfileInput = Pick<Profile, "full_name" | "phone" | "email" | "address" | "city" | "pin">;

type Auth = {
  user: User | null;
  profile: Profile | null;
  /** true once the session has been checked (and the profile loaded, if signed in) */
  ready: boolean;
  admin: boolean;
  refresh: () => Promise<void>;
};

const Ctx = createContext<Auth | null>(null);

/** One auth subscription and one profile fetch for the whole app. Mounted in the root layout. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  const loadProfile = useCallback(async (u: User | null) => {
    if (!u) return setProfile(null);
    const { data } = await supabase().from("profiles").select("*").eq("id", u.id).maybeSingle();
    setProfile((data as Profile) ?? null);
  }, []);

  useEffect(() => {
    let alive = true;
    // onAuthStateChange fires INITIAL_SESSION straight away, so it covers the first load too.
    const { data: sub } = supabase().auth.onAuthStateChange((_e, session) => {
      const u = session?.user ?? null;
      setUser(u);
      // don't await inside the callback (supabase-js deadlocks); load the profile after it returns
      setTimeout(() => loadProfile(u).finally(() => alive && setReady(true)), 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadProfile]);

  const value = useMemo<Auth>(
    () => ({ user, profile, ready, admin: profile?.role === "admin" && !!user?.email_confirmed_at, refresh: () => loadProfile(user) }),
    [user, profile, ready, loadProfile]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUser() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useUser must be used inside <AuthProvider>");
  return v;
}

const callbackUrl = (next?: string | null) => {
  const cb = new URL("/auth/callback", location.origin);
  if (next) cb.searchParams.set("next", next);
  return cb.toString();
};

export async function signUpWithEmail(input: { name: string; email: string; password: string; next?: string | null }) {
  const { data, error } = await supabase().auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: { data: { full_name: input.name.trim() }, emailRedirectTo: callbackUrl(input.next) },
  });
  if (error) return { error: friendly(error.message), confirm: false };
  // With email confirmation on, an address that already has an account comes back with no identities.
  if (data.user && data.user.identities?.length === 0)
    return { error: "There's already an account with this email. Sign in instead, or reset your password.", confirm: false };
  return { error: null, confirm: !data.session };
}

export async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
  return { error: error ? friendly(error.message) : null };
}

/** Emails a one-time link that signs the person in and opens /reset-password. */
export async function sendPasswordReset(email: string) {
  const { error } = await supabase().auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: callbackUrl("/reset-password") });
  return { error: error ? friendly(error.message) : null };
}

export async function resendConfirmation(email: string) {
  const { error } = await supabase().auth.resend({ type: "signup", email: email.trim().toLowerCase(), options: { emailRedirectTo: callbackUrl() } });
  return { error: error ? friendly(error.message) : null };
}

export async function updatePassword(password: string) {
  const { error } = await supabase().auth.updateUser({ password });
  return { error: error ? friendly(error.message) : null };
}

/** True while the session came from a reset link sent in the last 30 minutes. */
export const resetStillValid = resetLinkFresh;

export async function saveProfile(id: string, p: Partial<ProfileInput>) {
  const clean = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);
  const patch: Record<string, string | null> = {};
  for (const k of Object.keys(p) as (keyof ProfileInput)[]) {
    patch[k] = k === "phone" ? (p.phone ? toIndianE164(p.phone) ?? clean(p.phone) : null) : clean(p[k]);
  }
  const { error } = await supabase().from("profiles").update(patch).eq("id", id);
  return { error: error?.message ?? null };
}

export async function signOut() { await supabase().auth.signOut(); }

function friendly(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("invalid login credentials")) return "That email and password don't match. Try again or reset your password.";
  if (m.includes("email not confirmed")) return "Confirm your email first: open the link we sent to your inbox.";
  if (m.includes("rate limit") || m.includes("too many")) return "Too many attempts. Wait a few minutes and try again.";
  if (m.includes("should be different")) return "Choose a password you haven't used here before.";
  if (m.includes("password should be") || m.includes("weak password")) return "Choose a stronger password: at least 8 characters, mixing letters and numbers.";
  if (m.includes("signups not allowed") || m.includes("email logins are disabled")) return "New accounts are paused right now. Please order on WhatsApp.";
  if (m.includes("error sending")) return "We couldn't send the email just now. Please try again in a minute.";
  return msg;
}
