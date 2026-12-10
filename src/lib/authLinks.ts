import type { User } from "@supabase/supabase-js";

/** A reset link (and the sign-in it gives) is only honoured for 30 minutes after it was sent. */
export const RESET_WINDOW_MS = 30 * 60 * 1000;
export const resetLinkFresh = (u: User | null | undefined, now = Date.now()) => {
  const sent = u?.recovery_sent_at ? Date.parse(u.recovery_sent_at) : NaN;
  return Number.isFinite(sent) && now - sent < RESET_WINDOW_MS;
};

/** Where an email link (confirm / reset) should land once its session is set. */
export function landing(origin: string, next: string | null) {
  const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : null;
  // reset links go straight to the new-password page; everything else lets /login route the person
  if (safe === "/reset-password") return new URL(safe, origin);
  const back = new URL("/login", origin);
  if (safe) back.searchParams.set("next", safe);
  return back;
}

/** Turns a failed or expired link into a friendly /login message. */
export function linkError(origin: string, params: URLSearchParams, fallback: string) {
  const code = params.get("error_code");
  const expired = code === "otp_expired" || /expired|invalid/i.test(params.get("error_description") ?? "");
  const url = new URL("/login", origin);
  if (expired) {
    url.searchParams.set("mode", "forgot");
    url.searchParams.set("error", "That link has expired or was already used. Links work for 30 minutes: request a new one below.");
  } else {
    url.searchParams.set("error", params.get("error_description") || fallback);
  }
  return url;
}
