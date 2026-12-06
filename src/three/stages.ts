import { products } from "@/lib/menu";

// The scroll story. Each stage = one full-height section on the home page and
// one shape the 3D hero morphs into. Desktop layout per stage:
// `side` = x offset, `lift` = y offset, `size` = scale (all eased between stages).
type Layout = { side: number; lift?: number; size?: number };
export type Stage =
  | ({ id: string; type: "product"; slug: string } & Layout)
  | ({ id: string; type: "scatter" } & Layout)
  | ({ id: string; type: "gift" } & Layout);

export const stages: Stage[] = [
  { id: "hero", type: "product", slug: "vanilla-choco-chunk", side: 1.85, lift: 0.1, size: 1.1 },
  { id: "promise", type: "scatter", side: 0, size: 1 },
  ...products.map((p, i) => ({ id: p.slug, type: "product" as const, slug: p.slug, side: i % 2 === 0 ? 1.9 : -1.9 })),
  { id: "gift", type: "gift", side: 0, lift: 1.15, size: 0.6 },
];

// Mutable, read every frame by the canvas, written by the scroll listener.
export const scrollState = { target: 0, current: 0 };
