import { supabase } from "./supabase/client";
import { brand, inr } from "./menu";
import type { CartLine } from "@/store/cart";

export const STATUSES = ["requested", "confirmed", "baking", "packed", "shipped", "delivered"] as const;
export type Status = (typeof STATUSES)[number] | "cancelled";
export const STATUS_LABEL: Record<Status, string> = {
  requested: "Requested on WhatsApp",
  confirmed: "Confirmed by Rashi",
  baking: "In the oven",
  packed: "Packed with love",
  shipped: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export type Customer = { name: string; phone: string; address: string; pin: string; date: string; note?: string };
export type Order = {
  code: string;
  status: Status;
  paid: boolean;
  total: number;
  items: CartLine[];
  customer: Customer;
  region: string;
  created_at: string;
  events?: { status: Status; at: string }[];
};

// ─── Orders remembered on this device (so guests can find them again) ────
const LOCAL_KEY = "bh_orders";
const readLocal = (): Order[] => {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); } catch { return []; }
};
const remember = (o: Order) => {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify([o, ...readLocal().filter((x) => x.code !== o.code)].slice(0, 30))); } catch {}
};
export const myLocalOrders = () => readLocal();

/**
 * Places an order. The database re-prices every line from its own price list and
 * issues the order code, so totals can't be edited in the browser.
 * If Supabase can't be reached, the order still goes out on WhatsApp with a local code.
 */
export async function placeOrder(input: { items: CartLine[]; customer: Customer; region: string }): Promise<{ order: Order | null; error: string | null }> {
  const now = new Date().toISOString();
  const { data, error } = await supabase().rpc("place_order", {
    p_items: input.items.map(({ slug, variant, qty, name }) => ({ slug, variant, qty, name })),
    p_customer: input.customer,
    p_region: input.region,
  });

  if (error) {
    // 22023 = our own validation message (e.g. an item left the menu): show it, don't send.
    if (error.code === "22023") return { order: null, error: error.message };
    console.error("place_order failed, falling back to a local order", error);
    const fallback: Order = {
      code: "BH-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
      status: "requested", paid: false, total: input.items.reduce((s, l) => s + l.price * l.qty, 0),
      items: input.items, customer: input.customer, region: input.region, created_at: now,
      events: [{ status: "requested", at: now }],
    };
    remember(fallback);
    return { order: fallback, error: null };
  }

  const r = data as { code: string; total: number; items: CartLine[] };
  const order: Order = {
    code: r.code, status: "requested", paid: false, total: r.total, items: r.items,
    customer: input.customer, region: input.region, created_at: now, events: [{ status: "requested", at: now }],
  };
  remember(order);
  return { order, error: null };
}

export async function getOrder(code: string): Promise<Order | null> {
  const { data } = await supabase().rpc("track_order", { p_code: code });
  if (data) return data as Order;
  return readLocal().find((o) => o.code === code) ?? null;
}

export function whatsappLink(o: Order) {
  const lines = [
    `Hi Bake Hugs! I'd like to place order *${o.code}*`,
    "",
    ...o.items.map((l) => `• ${l.name} (${l.variant}) × ${l.qty} = ${inr(l.price * l.qty)}`),
    "",
    `*Total: ${inr(o.total)}* (+ delivery, to be confirmed)`,
    "",
    `Name: ${o.customer.name}`,
    `Phone: ${o.customer.phone}`,
    `Address: ${o.customer.address}, ${o.customer.pin} (${o.region})`,
    `Deliver on/after: ${o.customer.date}`,
    o.customer.note ? `Note: ${o.customer.note}` : "",
    "",
    `Track: ${typeof window !== "undefined" ? window.location.origin : ""}/orders/${o.code}`,
  ].filter((l, i, a) => !(l === "" && a[i - 1] === ""));
  return `https://wa.me/${brand.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
}
