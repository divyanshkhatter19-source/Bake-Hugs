"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase/client";
import { toIndianE164 } from "./validate";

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
    () => ({ user, profile, ready, admin: profile?.role === "admin", refresh: () => loadProfile(user) }),
    [user, profile, ready, loadProfile]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUser() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useUser must be used inside <AuthProvider>");
  return v;
}

/** Sends the visitor to Google; they come back through /auth/callback. */
export async function signInWithGoogle(next?: string | null): Promise<{ error: string | null }> {
  const cb = new URL("/auth/callback", location.origin);
  if (next) cb.searchParams.set("next", next);
  const { data, error } = await supabase().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: cb.toString(), queryParams: { prompt: "select_account" }, skipBrowserRedirect: true },
  });
  if (error || !data.url) return { error: friendly(error?.message ?? "Couldn't start Google sign-in.") };
  // If Google isn't switched on, Supabase answers with an error instead of a redirect:
  // show that here rather than sending the visitor to a raw error page.
  try {
    const res = await fetch(data.url, { redirect: "manual" });
    if (res.type !== "opaqueredirect" && !(res.status >= 300 && res.status < 400)) {
      const body = await res.json().catch(() => ({}));
      return { error: friendly(body.msg || body.error_description || `Sign-in failed (${res.status}).`) };
    }
  } catch { /* network hiccup: let the redirect try anyway */ }
  location.assign(data.url);
  return { error: null };
}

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
  if (m.includes("provider is not enabled") || m.includes("unsupported provider"))
    return "Google sign-in isn't switched on yet. Please order on WhatsApp for now.";
  return msg;
}
