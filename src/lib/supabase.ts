"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY } from "./supabaseConfig";

let client: SupabaseClient | null | undefined;

/** Shared browser Supabase client. */
export function supabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  client = SUPABASE_URL && SUPABASE_KEY ? createBrowserClient(SUPABASE_URL, SUPABASE_KEY) : null;
  return client;
}
