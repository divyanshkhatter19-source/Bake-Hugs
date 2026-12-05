"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";

export type CartLine = { slug: string; name: string; variant: string; price: number; qty: number };

type Cart = {
  lines: CartLine[];
  open: boolean;
  add: (l: Omit<CartLine, "qty">, qty?: number) => void;
  setQty: (slug: string, variant: string, qty: number) => void;
  clear: () => void;
  setOpen: (o: boolean) => void;
};

export const useCart = create<Cart>()(
  persist(
    (set) => ({
      lines: [],
      open: false,
      add: (l, qty = 1) =>
        set((s) => {
          const i = s.lines.findIndex((x) => x.slug === l.slug && x.variant === l.variant);
          const lines = [...s.lines];
          if (i >= 0) lines[i] = { ...lines[i], qty: lines[i].qty + qty };
          else lines.push({ ...l, qty });
          return { lines, open: true };
        }),
      setQty: (slug, variant, qty) =>
        set((s) => ({
          lines: s.lines
            .map((x) => (x.slug === slug && x.variant === variant ? { ...x, qty } : x))
            .filter((x) => x.qty > 0),
        })),
      clear: () => set({ lines: [] }),
      setOpen: (open) => set({ open }),
    }),
    { name: "bh_cart", partialize: (s) => ({ lines: s.lines }) }
  )
);

export const cartTotal = (l: CartLine[]) => l.reduce((a, x) => a + x.price * x.qty, 0);
export const cartCount = (l: CartLine[]) => l.reduce((a, x) => a + x.qty, 0);
