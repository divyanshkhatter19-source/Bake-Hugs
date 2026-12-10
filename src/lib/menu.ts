// Bake Hugs menu — single source of truth (mirrors the printed menu).
// `shape` tells the 3D layer which procedural model to build.

export type Storage = "shelf" | "fridge";

export type Variant = { label: string; price: number };

export type ShapeKind =
  | { kind: "cookie"; dough: string; toppings: ("chunks" | "walnut" | "coconut" | "oats" | "nuts" | "drizzle" | "chips")[] }
  | { kind: "brownie"; topping: "pearls" | "walnut" | "hazelnut" | "cookie" }
  | { kind: "loaf"; crust: string; crumb: string; seeds?: boolean; chocolate?: boolean }
  | { kind: "balls"; color: string; coat: "nuts" | "coconut" }
  | { kind: "granola"; base: string };

export type Product = {
  slug: string;
  name: string;
  category: CategorySlug;
  blurb: string;
  variants: Variant[];
  shelfLife: string;
  storage: Storage;
  tags: string[];
  shape: ShapeKind;
};

export type CategorySlug = "cookies" | "gluten-free" | "brownies" | "breads" | "punch" | "granola";

export const categories: { slug: CategorySlug; name: string; tagline: string }[] = [
  { slug: "cookies", name: "Cookies", tagline: "Whole wheat, oats and jaggery. Baked in small batches." },
  { slug: "gluten-free", name: "Gluten-free", tagline: "All of the crunch, none of the gluten." },
  { slug: "brownies", name: "Brownies", tagline: "Fudgy tins, finished with a dark chocolate drizzle." },
  { slug: "breads", name: "Breads", tagline: "Millet loaves and a banana bread worth slicing thick." },
  { slug: "punch", name: "Punch", tagline: "Bite-size energy balls sweetened with dates." },
  { slug: "granola", name: "Granola", tagline: "Toasted oats and whole nuts for breakfast." },
];

const kg = (a: number, b: number, c: number): Variant[] => [
  { label: "400 g", price: a },
  { label: "800 g", price: b },
  { label: "1 kg", price: c },
];
const thirty = "Up to 30 days in an airtight container";

export const products: Product[] = [
  // Cookies
  { slug: "oats-wheat-delight", name: "Oats Wheat Delight", category: "cookies", blurb: "Rolled oats and whole wheat, baked golden.", variants: kg(649, 949, 1149), shelfLife: thirty, storage: "shelf", tags: ["eggless", "whole wheat"], shape: { kind: "cookie", dough: "#c98a4b", toppings: ["oats"] } },
  { slug: "coffee-walnut-delight", name: "Coffee Walnut Delight", category: "cookies", blurb: "Coffee-laced dough with toasted walnuts.", variants: kg(599, 899, 1199), shelfLife: thirty, storage: "shelf", tags: ["eggless", "jaggery"], shape: { kind: "cookie", dough: "#a8703f", toppings: ["walnut"] } },
  { slug: "vanilla-choco-chunk", name: "Vanilla Choco-Chunk", category: "cookies", blurb: "Vanilla dough loaded with dark chocolate chunks and a drizzle.", variants: kg(599, 899, 1199), shelfLife: thirty, storage: "shelf", tags: ["eggless", "bestseller"], shape: { kind: "cookie", dough: "#c58e55", toppings: ["chunks", "drizzle"] } },
  { slug: "coconut-delight", name: "Coconut Delight", category: "cookies", blurb: "Buttery coconut cookie with toasted flakes.", variants: kg(549, 849, 1049), shelfLife: thirty, storage: "shelf", tags: ["eggless"], shape: { kind: "cookie", dough: "#e0b06a", toppings: ["coconut"] } },
  // Gluten-free
  { slug: "gf-chocolate-cookies", name: "Chocolate Cookies", category: "gluten-free", blurb: "Oat-based cookies with chocolate chips.", variants: kg(549, 949, 1249), shelfLife: thirty, storage: "shelf", tags: ["gluten-free", "eggless"], shape: { kind: "cookie", dough: "#9b6a3c", toppings: ["oats", "chips"] } },
  { slug: "gf-nuts-cookies", name: "Nuts Cookies", category: "gluten-free", blurb: "Pistachio, almond and oats.", variants: kg(549, 949, 1249), shelfLife: thirty, storage: "shelf", tags: ["gluten-free", "eggless"], shape: { kind: "cookie", dough: "#a77a45", toppings: ["oats", "nuts"] } },
  // Brownies (sold per tin)
  { slug: "classic-brownie", name: "Classic Brownie", category: "brownies", blurb: "A fudgy tin finished with a ganache drizzle.", variants: [{ label: "1 tin", price: 109 }], shelfLife: "Best within 3 days", storage: "shelf", tags: ["eggless"], shape: { kind: "brownie", topping: "pearls" } },
  { slug: "walnut-brownie", name: "Walnut Brownie", category: "brownies", blurb: "Fudgy brownie topped with crunchy walnuts.", variants: [{ label: "1 tin", price: 119 }], shelfLife: "Best within 3 days", storage: "shelf", tags: ["eggless"], shape: { kind: "brownie", topping: "walnut" } },
  { slug: "hazelnut-brownie", name: "Hazelnut Brownie", category: "brownies", blurb: "Roasted hazelnuts over dark chocolate.", variants: [{ label: "1 tin", price: 129 }], shelfLife: "Best within 3 days", storage: "shelf", tags: ["eggless"], shape: { kind: "brownie", topping: "hazelnut" } },
  { slug: "brookie", name: "Brookie", category: "brownies", blurb: "Half brownie, half cookie.", variants: [{ label: "1 tin", price: 139 }], shelfLife: "Best within 3 days", storage: "shelf", tags: ["eggless"], shape: { kind: "brownie", topping: "cookie" } },
  // Breads
  { slug: "banana-walnut-chocolate-bread", name: "Banana Walnut Chocolate Bread", category: "breads", blurb: "Ripe banana loaf with walnuts and chocolate.", variants: [{ label: "450 g (Small)", price: 499 }, { label: "900 g (Large)", price: 899 }], shelfLife: "7–10 days in the refrigerator", storage: "fridge", tags: ["eggless"], shape: { kind: "loaf", crust: "#7a4a24", crumb: "#c99a5e", chocolate: true } },
  { slug: "jowar-bread", name: "Jowar Bread", category: "breads", blurb: "Sorghum loaf with a pumpkin-seed crust.", variants: [{ label: "Small", price: 299 }], shelfLife: "Refrigerate, 2–4 days in an airtight container", storage: "fridge", tags: ["millet"], shape: { kind: "loaf", crust: "#b98a55", crumb: "#d2b383", seeds: true } },
  { slug: "ragi-bread", name: "Ragi Bread", category: "breads", blurb: "Finger-millet loaf, dark and nutty.", variants: [{ label: "Small", price: 299 }], shelfLife: "Refrigerate, 2–4 days in an airtight container", storage: "fridge", tags: ["millet"], shape: { kind: "loaf", crust: "#4a3128", crumb: "#6b4a3d", seeds: true } },
  // Punch
  { slug: "dates-dry-fruit-punch", name: "Dates Dry-fruit Punch", category: "punch", blurb: "Dates, almonds and pistachios rolled by hand.", variants: [{ label: "500 g", price: 699 }, { label: "1 kg", price: 1299 }], shelfLife: "15–20 days in an airtight container", storage: "shelf", tags: ["no added sugar"], shape: { kind: "balls", color: "#6b3a1f", coat: "nuts" } },
  { slug: "paan-coconut-punch", name: "Paan Coconut Punch", category: "punch", blurb: "Paan and gulkand rolled in fresh coconut.", variants: [{ label: "500 g", price: 549 }, { label: "1 kg", price: 999 }], shelfLife: "7–10 days in the refrigerator", storage: "fridge", tags: ["eggless"], shape: { kind: "balls", color: "#4f6b2c", coat: "coconut" } },
  // Granola
  { slug: "granola", name: "Granola", category: "granola", blurb: "Toasted oats with almonds, cashews and walnuts.", variants: [{ label: "100 g", price: 349 }, { label: "250 g", price: 649 }, { label: "500 g", price: 949 }], shelfLife: thirty, storage: "shelf", tags: ["breakfast"], shape: { kind: "granola", base: "#d9b47a" } },
  { slug: "chocolate-granola", name: "Chocolate Granola", category: "granola", blurb: "Cocoa-roasted oats with whole nuts.", variants: [{ label: "100 g", price: 349 }, { label: "250 g", price: 649 }, { label: "500 g", price: 949 }], shelfLife: thirty, storage: "shelf", tags: ["breakfast"], shape: { kind: "granola", base: "#5a3424" } },
];

export const promises = [
  "No refined flour",
  "No refined sugar",
  "No egg",
  "Sweetened with jaggery, dates, raw sugar or sugar-free",
  "Whole wheat, oats, millets and nuts",
  "No artificial additives",
  "Small batches, always fresh",
];

export const brand = {
  name: "Bake Hugs",
  curator: "Rashi Khattar",
  instagram: "bakehugs_rashi",
  /** public contact address; also the admin account (see admin_emails in Supabase) */
  email: "bakehugsrashi@gmail.com",
  whatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER || "919460974055",
  city: "Jaipur",
};

export const bySlug = (slug: string) => products.find((p) => p.slug === slug);
export const byCategory = (c: CategorySlug) => products.filter((p) => p.category === c);
/** Product photo (from the printed menu), served from /public/products. */
export const productImage = (slug: string) => `/products/${slug}.jpg`;

export const inr = (n: number) => "₹" + n.toLocaleString("en-IN");
