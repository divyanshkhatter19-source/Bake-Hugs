"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

// Project "bake-hugs". The publishable key is meant to ship to browsers (data is
// protected by row level security), so it lives here as the default; env vars override it.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://kezgwheefzohefjipfhl.supabase.co";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_pURuxJD1tuQF68gV-F-FYA_eQS-UbeX";

/** Shared browser Supabase client. */
export function supabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  client = SUPABASE_URL && SUPABASE_KEY ? createBrowserClient(SUPABASE_URL, SUPABASE_KEY) : null;
  return client;
}
