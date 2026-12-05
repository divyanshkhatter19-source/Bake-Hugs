// Pan-India delivery from Jaipur. Uses the first digits of the 6-digit PIN code
// to locate the destination region, estimates road distance from Jaipur, and
// derives (a) minimum lead time and (b) which items can travel that far.
// All thresholds live in RULES so the owner can tune them in one place.

import type { Product } from "./menu";

const JAIPUR = { lat: 26.9124, lon: 75.7873 };

// PIN prefix → representative city. Longest matching prefix wins.
const REGIONS: { prefix: string; name: string; lat: number; lon: number }[] = [
  { prefix: "302", name: "Jaipur", lat: 26.91, lon: 75.79 },
  { prefix: "303", name: "Jaipur district", lat: 27.0, lon: 75.9 },
  { prefix: "30", name: "Rajasthan (east)", lat: 26.45, lon: 74.64 },
  { prefix: "31", name: "Rajasthan (south)", lat: 24.58, lon: 73.71 },
  { prefix: "32", name: "Rajasthan (Kota)", lat: 25.18, lon: 75.83 },
  { prefix: "33", name: "Rajasthan (north)", lat: 28.02, lon: 73.31 },
  { prefix: "34", name: "Rajasthan (west)", lat: 26.24, lon: 73.02 },
  { prefix: "11", name: "Delhi", lat: 28.61, lon: 77.21 },
  { prefix: "12", name: "Haryana", lat: 28.46, lon: 77.03 },
  { prefix: "13", name: "Haryana", lat: 29.39, lon: 76.97 },
  { prefix: "14", name: "Punjab", lat: 30.9, lon: 75.85 },
  { prefix: "15", name: "Punjab", lat: 31.63, lon: 74.87 },
  { prefix: "16", name: "Chandigarh", lat: 30.73, lon: 76.78 },
  { prefix: "17", name: "Himachal Pradesh", lat: 31.1, lon: 77.17 },
  { prefix: "18", name: "Jammu & Kashmir", lat: 32.73, lon: 74.86 },
  { prefix: "19", name: "Kashmir / Ladakh", lat: 34.08, lon: 74.8 },
  { prefix: "20", name: "Uttar Pradesh (west)", lat: 27.18, lon: 78.02 },
  { prefix: "21", name: "Uttar Pradesh (south)", lat: 25.44, lon: 81.85 },
  { prefix: "22", name: "Uttar Pradesh (central)", lat: 26.85, lon: 80.95 },
  { prefix: "23", name: "Uttar Pradesh (east)", lat: 25.32, lon: 82.97 },
  { prefix: "24", name: "Uttarakhand / UP", lat: 30.32, lon: 78.03 },
  { prefix: "25", name: "Uttar Pradesh (north)", lat: 28.98, lon: 77.71 },
  { prefix: "26", name: "Uttarakhand", lat: 29.38, lon: 79.46 },
  { prefix: "27", name: "Uttar Pradesh (Gorakhpur)", lat: 26.76, lon: 83.37 },
  { prefix: "28", name: "Uttar Pradesh (Agra/Aligarh)", lat: 27.88, lon: 78.08 },
  { prefix: "36", name: "Gujarat (Saurashtra)", lat: 22.3, lon: 70.8 },
  { prefix: "38", name: "Gujarat (Ahmedabad)", lat: 23.02, lon: 72.57 },
  { prefix: "39", name: "Gujarat (south)", lat: 21.17, lon: 72.83 },
  { prefix: "403", name: "Goa", lat: 15.49, lon: 73.83 },
  { prefix: "40", name: "Mumbai", lat: 19.08, lon: 72.88 },
  { prefix: "41", name: "Pune", lat: 18.52, lon: 73.86 },
  { prefix: "42", name: "Nashik", lat: 20.0, lon: 73.79 },
  { prefix: "43", name: "Aurangabad", lat: 19.88, lon: 75.34 },
  { prefix: "44", name: "Nagpur", lat: 21.15, lon: 79.09 },
  { prefix: "45", name: "Madhya Pradesh (Indore)", lat: 22.72, lon: 75.86 },
  { prefix: "46", name: "Madhya Pradesh (Bhopal)", lat: 23.26, lon: 77.41 },
  { prefix: "47", name: "Madhya Pradesh (Gwalior)", lat: 26.22, lon: 78.18 },
  { prefix: "48", name: "Madhya Pradesh (Jabalpur)", lat: 23.18, lon: 79.99 },
  { prefix: "49", name: "Chhattisgarh", lat: 21.25, lon: 81.63 },
  { prefix: "50", name: "Telangana", lat: 17.39, lon: 78.49 },
  { prefix: "51", name: "Andhra Pradesh", lat: 16.51, lon: 80.65 },
  { prefix: "52", name: "Andhra Pradesh", lat: 16.31, lon: 80.44 },
  { prefix: "53", name: "Andhra Pradesh (Vizag)", lat: 17.69, lon: 83.22 },
  { prefix: "56", name: "Bengaluru", lat: 12.97, lon: 77.59 },
  { prefix: "57", name: "Karnataka (Mysuru)", lat: 12.3, lon: 76.64 },
  { prefix: "58", name: "Karnataka (Hubli)", lat: 15.36, lon: 75.12 },
  { prefix: "59", name: "Karnataka (Belagavi)", lat: 15.85, lon: 74.5 },
  { prefix: "60", name: "Chennai", lat: 13.08, lon: 80.27 },
  { prefix: "61", name: "Tamil Nadu", lat: 10.79, lon: 78.7 },
  { prefix: "62", name: "Tamil Nadu (Madurai)", lat: 9.93, lon: 78.12 },
  { prefix: "63", name: "Tamil Nadu (Salem)", lat: 11.66, lon: 78.15 },
  { prefix: "64", name: "Coimbatore", lat: 11.02, lon: 76.96 },
  { prefix: "67", name: "Kerala (north)", lat: 11.26, lon: 75.78 },
  { prefix: "68", name: "Kerala (Kochi)", lat: 9.93, lon: 76.27 },
  { prefix: "69", name: "Kerala (south)", lat: 8.52, lon: 76.94 },
  { prefix: "70", name: "Kolkata", lat: 22.57, lon: 88.36 },
  { prefix: "71", name: "West Bengal", lat: 22.59, lon: 88.31 },
  { prefix: "72", name: "West Bengal", lat: 22.2, lon: 87.9 },
  { prefix: "73", name: "West Bengal (north)", lat: 26.73, lon: 88.4 },
  { prefix: "74", name: "West Bengal", lat: 23.24, lon: 87.86 },
  { prefix: "75", name: "Odisha", lat: 20.3, lon: 85.82 },
  { prefix: "76", name: "Odisha", lat: 19.31, lon: 84.79 },
  { prefix: "77", name: "Odisha (west)", lat: 21.47, lon: 83.97 },
  { prefix: "78", name: "Assam", lat: 26.14, lon: 91.74 },
  { prefix: "79", name: "North-East", lat: 25.57, lon: 91.88 },
  { prefix: "80", name: "Bihar (Patna)", lat: 25.59, lon: 85.14 },
  { prefix: "81", name: "Bihar", lat: 25.24, lon: 86.97 },
  { prefix: "82", name: "Bihar / Jharkhand", lat: 24.8, lon: 85.0 },
  { prefix: "83", name: "Jharkhand", lat: 23.34, lon: 85.31 },
  { prefix: "84", name: "Bihar (north)", lat: 26.12, lon: 85.39 },
  { prefix: "85", name: "Bihar", lat: 25.78, lon: 87.47 },
];

export const RULES = {
  roadFactor: 1.3, // straight line → approximate road distance
  // [maxKm, minimum lead days, label]
  tiers: [
    [40, 1, "Jaipur city — hand delivered"],
    [350, 2, "Nearby — courier"],
    [900, 3, "North & West India — courier"],
    [1600, 4, "Central & East India — courier"],
    [Infinity, 5, "South & North-East — courier"],
  ] as [number, number, string][],
  // Fridge items only travel this far (shelf life is short).
  fridgeMaxKm: 40,
  // Brownies are fresh-baked tins: deliver within this radius.
  brownieMaxKm: 350,
};

export type Quote = {
  ok: boolean;
  pin: string;
  region: string;
  km: number;
  leadDays: number;
  tier: string;
  earliest: Date;
  blocked: string[]; // product slugs that can't ship here
  error?: string;
};

function haversine(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const toR = (d: number) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat);
  const dLon = toR(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function canShip(p: Pick<Product, "storage" | "category">, km: number) {
  if (p.storage === "fridge" && km > RULES.fridgeMaxKm) return false;
  if (p.category === "brownies" && km > RULES.brownieMaxKm) return false;
  return true;
}

export function quote(pinRaw: string, items: Pick<Product, "slug" | "storage" | "category">[] = []): Quote {
  const pin = pinRaw.replace(/\D/g, "");
  const blank: Quote = { ok: false, pin, region: "", km: 0, leadDays: 0, tier: "", earliest: new Date(), blocked: [] };
  if (!/^[1-8]\d{5}$/.test(pin)) return { ...blank, error: "Enter a valid 6-digit PIN code" };
  const region = [...REGIONS].sort((a, b) => b.prefix.length - a.prefix.length).find((r) => pin.startsWith(r.prefix));
  if (!region) return { ...blank, error: "We couldn't place this PIN yet. We'll confirm on WhatsApp." };
  const km = pin.startsWith("302") ? 10 : Math.round(haversine(JAIPUR, region) * RULES.roadFactor);
  const [, leadDays, tier] = RULES.tiers.find(([max]) => km <= max)!;
  const earliest = new Date();
  earliest.setHours(0, 0, 0, 0);
  earliest.setDate(earliest.getDate() + leadDays);
  const blocked = items.filter((p) => !canShip(p, km)).map((p) => p.slug);
  return { ok: true, pin, region: region.name, km, leadDays, tier, earliest, blocked };
}

export const fmtDate = (d: Date) => d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
export const isoDate = (d: Date) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
