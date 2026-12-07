import { NextResponse, type NextRequest } from "next/server";
import { supabaseForRoute } from "@/lib/supabase/server";

/** Google sends people back here; swap the one-time code for a session, then let /login route them. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const next = url.searchParams.get("next");
  const back = new URL("/login", url.origin);
  if (next && next.startsWith("/") && !next.startsWith("//")) back.searchParams.set("next", next);

  const oauthError = url.searchParams.get("error_description") || url.searchParams.get("error");
  if (oauthError || !code) {
    back.searchParams.set("error", oauthError || "Google sign-in was cancelled.");
    return NextResponse.redirect(back);
  }

  const res = NextResponse.redirect(back);
  const { error } = await supabaseForRoute(req, res).auth.exchangeCodeForSession(code);
  if (error) {
    back.searchParams.set("error", "Couldn't finish signing in. Please try again.");
    return NextResponse.redirect(back);
  }
  return res;
}
