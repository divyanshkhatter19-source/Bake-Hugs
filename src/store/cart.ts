"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = { slug: string; name: string; variant: string; price: number; qty: number };

type Cart = {
  lines: CartLine[];
  open: boolean;
  /** last thing added, for the "Added to your box" toast (not persisted) */
  added: { line: CartLine; at: number } | null;
  add: (l: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (slug: string, variant: string, qty: number) => void;
  remove: (slug: string, variant: string) => void;
  clear: () => void;
  setOpen: (o: boolean) => void;
  dismissAdded: () => void;
};

const same = (a: { slug: string; variant: string }, slug: string, variant: string) => a.slug === slug && a.variant === variant;

export const useCart = create<Cart>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      added: null,
      add: (l, qty = 1) =>
        set((s) => {
          const i = s.lines.findIndex((x) => same(x, l.slug, l.variant));
          const lines = [...s.lines];
          if (i >= 0) lines[i] = { ...lines[i], qty: Math.min(50, lines[i].qty + qty) };
          else lines.push({ ...l, qty });
          return { lines, added: { line: { ...l, qty }, at: Date.now() } };
        }),
      setQty: (slug, variant, qty) =>
        set((s) => ({
          lines: s.lines.map((x) => (same(x, slug, variant) ? { ...x, qty: Math.min(50, qty) } : x)).filter((x) => x.qty > 0),
        })),
      remove: (slug, variant) => set((s) => ({ lines: s.lines.filter((x) => !same(x, slug, variant)) })),
      clear: () => set({ lines: [] }),
      setOpen: (open) => set(open ? { open, added: null } : { open }),
      dismissAdded: () => set({ added: null }),
    }),
    { name: "bh_cart", version: 1, migrate: (old) => ({ lines: (old as { lines?: CartLine[] })?.lines ?? [] }) as Cart, partialize: (s) => ({ lines: s.lines }) }
  )
);

export const cartTotal = (l: CartLine[]) => l.reduce((a, x) => a + x.price * x.qty, 0);
export const cartCount = (l: CartLine[]) => l.reduce((a, x) => a + x.qty, 0);
