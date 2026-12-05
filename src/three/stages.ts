import { products } from "@/lib/menu";

// The scroll story. Each stage = one full-height section on the home page and
// one shape the 3D hero morphs into. `side` = where the object sits (x offset).
export type Stage =
  | { id: string; type: "product"; slug: string; side: number }
  | { id: string; type: "scatter"; side: number }
  | { id: string; type: "gift"; side: number };

export const stages: Stage[] = [
  { id: "hero", type: "product", slug: "vanilla-choco-chunk", side: 0 },
  { id: "promise", type: "scatter", side: 0 },
  ...products.map((p, i) => ({ id: p.slug, type: "product" as const, slug: p.slug, side: i % 2 === 0 ? 1.9 : -1.9 })),
  { id: "gift", type: "gift", side: 0 },
];

// Mutable, read every frame by the canvas, written by the scroll listener.
export const scrollState = { target: 0, current: 0 };
