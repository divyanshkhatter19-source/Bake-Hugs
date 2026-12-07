// Shared form rules, so checkout, the details form and the database agree.

/** 10-digit Indian mobile (with or without +91 / 0) → "+91XXXXXXXXXX", or null. */
export function toIndianE164(raw: string) {
  const d = raw.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
  return /^[6-9]\d{9}$/.test(d) ? `+91${d}` : null;
}
/** "+919876543210" → "+91 98765 43210" for display. */
export function prettyPhone(p: string | null | undefined) {
  const d = (p ?? "").replace(/^\+91/, "");
  return /^\d{10}$/.test(d) ? `+91 ${d.slice(0, 5)} ${d.slice(5)}` : p ?? "";
}
export const isPin = (s: string) => /^[1-8]\d{5}$/.test(s);
export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
export const digits = (s: string, max: number) => s.replace(/\D/g, "").slice(0, max);
