"use client";
import { supabase } from "./supabase";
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

const LOCAL_KEY = "bh_orders";
const readLocal = (): Order[] => {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "[]"); } catch { return []; }
};
const writeLocal = (o: Order[]) => { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(o)); } catch {} };

export const newCode = () => "BH-" + Math.random().toString(36).slice(2, 7).toUpperCase();

export async function createOrder(o: Order): Promise<Order> {
  const sb = supabase();
  if (sb) {
    const { data: u } = await sb.auth.getUser();
    const { error } = await sb.rpc("place_order", {
      p_code: o.code, p_total: o.total, p_items: o.items, p_customer: o.customer, p_region: o.region, p_user: u.user?.id ?? null,
    });
    if (error) console.error(error);
  }
  writeLocal([o, ...readLocal().filter((x) => x.code !== o.code)]);
  return o;
}

export async function getOrder(code: string): Promise<Order | null> {
  const sb = supabase();
  if (sb) {
    const { data } = await sb.rpc("track_order", { p_code: code });
    if (data) return data as Order;
  }
  return readLocal().find((o) => o.code === code) ?? null;
}

export function myLocalOrders() { return readLocal(); }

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
