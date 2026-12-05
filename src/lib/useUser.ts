"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export function useUser() {
  const [user, setUser] = useState<User | null>(null);
  const [admin, setAdmin] = useState(false);
  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    const load = async (u: User | null) => {
      setUser(u);
      if (!u) return setAdmin(false);
      const { data } = await sb.from("profiles").select("role").eq("id", u.id).maybeSingle();
      setAdmin(data?.role === "admin");
    };
    sb.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = sb.auth.onAuthStateChange((_e, s) => load(s?.user ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);
  return { user, admin, configured: !!supabase() };
}

export async function signInWithGoogle(next = "/account") {
  const sb = supabase();
  if (!sb) return alert("Login isn't set up yet. Add the Supabase keys to .env.local (see README).");
  await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
}
export async function signOut() { await supabase()?.auth.signOut(); }
