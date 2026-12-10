import { NextResponse, type NextRequest } from "next/server";
import { supabaseForRoute } from "@/lib/supabase/server";
import { landing, linkError, resetLinkFresh } from "@/lib/authLinks";

/** Email links (confirm sign-up, reset password) arrive here with a one-time code from the same browser. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (url.searchParams.get("error") || !code) return NextResponse.redirect(linkError(url.origin, url.searchParams, "That link didn't work. Please try again."));

  const res = NextResponse.redirect(landing(url.origin, url.searchParams.get("next")));
  const sb = supabaseForRoute(req, res);
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error) {
    // usually: opened in a different browser from the one that asked for it, or already used
    const p = new URLSearchParams({ error_code: error.code ?? "", error_description: "" });
    if (error.code !== "otp_expired") p.set("error_description", "Open the link in the same browser you used on our site, or request a new one.");
    return NextResponse.redirect(linkError(url.origin, p, "That link didn't work."));
  }
  // reset links sign people in: refuse (and sign straight back out) once 30 minutes have passed
  if (landing(url.origin, url.searchParams.get("next")).pathname === "/reset-password" && !resetLinkFresh(data.session?.user)) {
    const out = NextResponse.redirect(linkError(url.origin, new URLSearchParams({ error_code: "otp_expired" }), ""));
    await sb.auth.signOut({ scope: "local" }); // revoke the session it just created; its cookies are never sent
    return out;
  }
  return res;
}
