import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { supabaseForRoute } from "@/lib/supabase/server";
import { landing, linkError, resetLinkFresh } from "@/lib/authLinks";

/**
 * Email links built from the token hash (see README → email templates).
 * Unlike /auth/callback these work on any device, not just the browser that asked.
 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const token_hash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const next = type === "recovery" ? "/reset-password" : url.searchParams.get("next");
  if (!token_hash || !type) return NextResponse.redirect(linkError(url.origin, url.searchParams, "That link is incomplete."));

  const res = NextResponse.redirect(landing(url.origin, next));
  const sb = supabaseForRoute(req, res);
  const { data, error } = await sb.auth.verifyOtp({ token_hash, type });
  if (error) return NextResponse.redirect(linkError(url.origin, new URLSearchParams({ error_code: "otp_expired" }), ""));
  // reset links sign people in: refuse (and sign straight back out) once 30 minutes have passed
  if (landing(url.origin, next).pathname === "/reset-password" && !resetLinkFresh(data.user)) {
    const out = NextResponse.redirect(linkError(url.origin, new URLSearchParams({ error_code: "otp_expired" }), ""));
    await sb.auth.signOut({ scope: "local" }); // revoke the session it just created; its cookies are never sent
    return out;
  }
  return res;
}
