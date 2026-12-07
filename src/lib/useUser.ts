"use client";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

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

const NOT_SET_UP = "Login isn't connected yet. Add the Supabase keys to .env.local (see README).";

/** Signed-in user + their saved profile. `ready` turns true once the session has been checked. */
export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);

  const loadProfile = useCallback(async (u: User | null) => {
    const sb = supabase();
    if (!sb || !u) return setProfile(null);
    const { data } = await sb.from("profiles").select("*").eq("id", u.id).maybeSingle();
    setProfile((data as Profile) ?? null);
  }, []);

  useEffect(() => {
    const sb = supabase();
    if (!sb) return setReady(true);
    const apply = async (u: User | null) => {
      setUser(u);
      await loadProfile(u);
      setReady(true);
    };
    sb.auth.getUser().then(({ data }) => apply(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => apply(s?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, [loadProfile]);

  return {
    user,
    profile,
    ready,
    admin: profile?.role === "admin",
    configured: !!supabase(),
    refresh: () => loadProfile(user),
  };
}

/** 10-digit Indian mobile (with or without +91 / 0) → "+91XXXXXXXXXX", or null. */
export function toIndianE164(raw: string) {
  const d = raw.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}

/** Sends the visitor to Google; they come back through /auth/callback. */
export async function signInWithGoogle(next?: string | null) {
  const sb = supabase();
  if (!sb) return { error: NOT_SET_UP };
  const cb = new URL("/auth/callback", location.origin);
  if (next) cb.searchParams.set("next", next);
  const { data, error } = await sb.auth.signInWithOAuth({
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

export async function saveProfile(id: string, p: ProfileInput) {
  const sb = supabase();
  if (!sb) return { error: NOT_SET_UP };
  const clean = (v: string | null) => (v && v.trim() ? v.trim() : null);
  const { error } = await sb
    .from("profiles")
    .update({ full_name: clean(p.full_name), phone: p.phone ? toIndianE164(p.phone) ?? clean(p.phone) : null, email: clean(p.email), address: clean(p.address), city: clean(p.city), pin: clean(p.pin) })
    .eq("id", id);
  return { error: error?.message ?? null };
}

export async function signOut() { await supabase()?.auth.signOut(); }

function friendly(msg: string) {
  const m = msg.toLowerCase();
  if (m.includes("provider is not enabled") || m.includes("unsupported provider"))
    return "Google sign-in isn't switched on yet. Please order on WhatsApp for now.";
  return msg;
}
