"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SUPABASE_URL, SUPABASE_KEY } from "./config";

let client: SupabaseClient | undefined;

/** The one browser Supabase client (session lives in cookies, shared with the server routes). */
export function supabase(): SupabaseClient {
  return (client ??= createBrowserClient(SUPABASE_URL, SUPABASE_KEY));
}
