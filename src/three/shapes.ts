// Procedural 3D models: every product is built from code, so no Blender or
// downloaded models are needed. Each model is one merged BufferGeometry with
// per-vertex colours. The morph layer samples it into a point cloud.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { ShapeKind } from "@/lib/menu";

// Deterministic RNG so models look the same on every load
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const hash = (str: string) => [...str].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

type Part = THREE.BufferGeometry;

function paint(g: THREE.BufferGeometry, hex: string, r: () => number, jitter = 0.06): Part {
  const geo = g.index ? g.toNonIndexed() : g;
  geo.deleteAttribute("uv");
  const base = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const col = new Float32Array(n * 3);
  const c = new THREE.Color();
  const pos = geo.attributes.position;
  const ph = r() * 50;
  for (let i = 0; i < n; i += 3) {
    const tri = (r() - 0.5) * jitter * 0.6; // small per-facet grain
    for (let j = 0; j < 3 && i + j < n; j++) {
      const x = pos.getX(i + j), y = pos.getY(i + j), z = pos.getZ(i + j);
      // smooth mottling so surfaces look baked, not faceted
      const m = Math.sin(x * 6.1 + ph) * Math.sin(y * 9.3 + ph * 0.7) * Math.sin(z * 7.7 - ph) + Math.sin(x * 17 + z * 13 + ph) * 0.35;
      c.copy(base).multiplyScalar(1 + m * jitter * 1.6 + tri);
      col.set([c.r, c.g, c.b], (i + j) * 3);
    }
  }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}

function place(g: THREE.BufferGeometry, p: [number, number, number], rot: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...p),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
    Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)
  );
  return g.applyMatrix4(m);
}

// Wobble vertices for a hand-made (wabi-sabi) look
function lumpy(g: THREE.BufferGeometry, amt: number, r: () => number, freq = 3) {
  const pos = g.attributes.position as THREE.BufferAttribute;
  const ph = [r() * 10, r() * 10, r() * 10];
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * freq + ph[0]) * Math.cos(v.z * freq + ph[1]) + Math.sin(v.y * freq * 1.7 + ph[2]) * 0.5;
    v.multiplyScalar(1 + n * amt);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// A cookie disc: domed top, cracked surface
function cookieBody(dough: string, r: () => number): Part {
  const g = new THREE.SphereGeometry(1, 64, 32);
  g.scale(1, 0.22, 1);
  // flatten the base, keep a soft dome, add cracks
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    if (y < 0) p.setY(i, y * 0.35);
    const x = p.getX(i), z = p.getZ(i);
    const crack = Math.abs(Math.sin(x * 9 + Math.cos(z * 7) * 2)) < 0.12 && y > 0.12 ? -0.025 : 0;
    p.setY(i, p.getY(i) + crack);
  }
  lumpy(g, 0.045, r, 4);
  const geo = paint(g, dough, r, 0.08);
  // browned rim + darker underside, lighter crest
  const pos = geo.attributes.position, col = geo.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i), pos.getZ(i)), y = pos.getY(i);
    const rim = THREE.MathUtils.smoothstep(d, 0.72, 1.02);
    const k = (1 - rim * 0.32) * (y < 0 ? 0.72 : 1) * (1 + Math.max(0, y - 0.15) * 0.6);
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  return geo;
}

function surfacePoint(r: () => number, radius = 0.85): [number, number, number] {
  const a = r() * Math.PI * 2;
  const d = Math.sqrt(r()) * radius;
  const x = Math.cos(a) * d, z = Math.sin(a) * d;
  const y = 0.22 * Math.sqrt(Math.max(0, 1 - (d * d))) + 0.01;
  return [x, y, z];
}

function toppings(list: string[], r: () => number, count = 9): Part[] {
  const parts: Part[] = [];
  for (const t of list) {
    const n = t === "oats" ? 22 : t === "coconut" ? 16 : t === "chips" ? 20 : t === "nuts" ? 18 : count;
    if (t === "drizzle") {
      for (let k = 0; k < 6; k++) {
        const x0 = -0.75 + k * 0.3 + r() * 0.1;
        const pts: THREE.Vector3[] = [];
        for (let s = 0; s <= 16; s++) {
          const z = -0.9 + (s / 16) * 1.8;
          const x = x0 + Math.sin(s * 0.9 + k) * 0.05;
          const d = Math.hypot(x, z);
          if (d > 0.82) continue; // stay on the cookie
          pts.push(new THREE.Vector3(x, 0.22 * Math.sqrt(1 - d * d) + 0.025, z));
        }
        if (pts.length > 2) parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.018, 6), "#2a160d", r, 0.02));
      }
      continue;
    }
    for (let i = 0; i < n; i++) {
      const p = surfacePoint(r);
      const rot: [number, number, number] = [r() * 3, r() * 3, r() * 3];
      if (t === "chunks") parts.push(paint(place(new THREE.BoxGeometry(0.2, 0.12, 0.18), p, rot, 0.9 + r() * 0.5), "#3b1f12", r, 0.05));
      else if (t === "chips") parts.push(paint(place(new THREE.ConeGeometry(0.06, 0.08, 8), p, [0, r() * 3, 0]), "#2e180e", r, 0.05));
      else if (t === "walnut") parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.1, 2), p, rot, [1.3, 0.7, 1]), 0.25, r, 18), "#d8b072", r, 0.12));
      else if (t === "coconut") parts.push(paint(place(new THREE.BoxGeometry(0.22, 0.015, 0.09), p, [r() * 0.6, r() * 3, r() * 0.6]), "#f6efe0", r, 0.03));
      else if (t === "oats") parts.push(paint(place(new THREE.SphereGeometry(0.06, 8, 6), p, rot, [1.4, 0.35, 0.9]), "#e8cf98", r, 0.08));
      else if (t === "nuts") {
        const green = r() > 0.5;
        parts.push(paint(place(new THREE.IcosahedronGeometry(0.055, 1), p, rot, [1.4, 0.7, 1]), green ? "#8fae4a" : "#a5582d", r, 0.12));
      }
    }
  }
  return parts;
}

function cookie(s: Extract<ShapeKind, { kind: "cookie" }>, r: () => number) {
  return [cookieBody(s.dough, r), ...toppings(s.toppings, r)];
}

function brownie(s: Extract<ShapeKind, { kind: "brownie" }>, r: () => number) {
  const parts: Part[] = [];
  // aluminium tin: open cylinder with rolled rim
  const wall = new THREE.CylinderGeometry(1, 0.88, 0.45, 64, 4, true);
  parts.push(paint(wall, "#e4e7eb", r, 0.05));
  parts.push(paint(place(new THREE.TorusGeometry(1, 0.045, 8, 64), [0, 0.225, 0], [Math.PI / 2, 0, 0]), "#dfe2e6", r, 0.03));
  parts.push(paint(place(new THREE.CircleGeometry(0.88, 48), [0, -0.225, 0], [Math.PI / 2, 0, 0]), "#b9bcc1", r, 0.03));
  // fudgy top
  const top = lumpy(place(new THREE.CircleGeometry(0.97, 64, 0), [0, 0.17, 0], [-Math.PI / 2, 0, 0]), 0.03, r, 6);
  parts.push(paint(top, "#2b150b", r, 0.12));
  // ganache drizzle zig-zag
  for (let k = 0; k < 7; k++) {
    const pts: THREE.Vector3[] = [];
    for (let s2 = 0; s2 <= 10; s2++) {
      const x = -0.8 + s2 * 0.16;
      const z = -0.7 + k * 0.23 + Math.sin(s2 * 1.3 + k) * 0.06;
      if (Math.hypot(x, z) < 0.9) pts.push(new THREE.Vector3(x, 0.2, z));
    }
    if (pts.length > 2) parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.025, 6), "#1a0c06", r, 0.02));
  }
  if (s.topping === "pearls") for (let i = 0; i < 3; i++) parts.push(paint(place(new THREE.SphereGeometry(0.07, 16, 12), [-0.08 + i * 0.09, 0.26, (i % 2) * 0.08]), "#e2b33c", r, 0.05));
  if (s.topping === "walnut") for (let i = 0; i < 5; i++) parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.11, 2), [(r() - 0.5) * 0.3, 0.26, (r() - 0.5) * 0.3], [r() * 3, r() * 3, 0], [1.3, 0.6, 1]), 0.25, r, 18), "#d6ac6b", r, 0.12));
  if (s.topping === "hazelnut") for (let i = 0; i < 6; i++) parts.push(paint(place(new THREE.SphereGeometry(0.075, 12, 10), [(r() - 0.5) * 0.35, 0.25, (r() - 0.5) * 0.35]), "#c99a55", r, 0.1));
  if (s.topping === "cookie") for (let i = 0; i < 14; i++) parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.09, 1), [(r() - 0.5) * 1.4, 0.22, (r() - 0.5) * 1.4], [r() * 3, r() * 3, 0], [1.2, 0.5, 1]), 0.2, r, 10), "#b5743a", r, 0.1));
  return parts;
}

function loaf(s: Extract<ShapeKind, { kind: "loaf" }>, r: () => number) {
  const parts: Part[] = [];
  // rounded loaf: box spherified at corners, domed top
  const g = new THREE.BoxGeometry(2.2, 0.9, 1.0, 40, 14, 18);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = 0.18;
    const cx = Math.max(-1.1 + k, Math.min(1.1 - k, v.x));
    const cy = Math.max(-0.45 + k, Math.min(0.45 - k, v.y));
    const cz = Math.max(-0.5 + k, Math.min(0.5 - k, v.z));
    const d = new THREE.Vector3(v.x - cx, v.y - cy, v.z - cz).normalize().multiplyScalar(k);
    v.set(cx + d.x, cy + d.y, cz + d.z);
    if (v.y > 0) v.y += 0.18 * (1 - (v.z / 0.5) ** 2) * (1 - (v.x / 1.1) ** 4);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  lumpy(g, 0.015, r, 5);
  parts.push(paint(place(g, [-0.35, 0, 0]), s.crust, r, 0.1));
  // two leaning slices showing crumb
  for (let i = 0; i < 2; i++) {
    const sl = new THREE.BoxGeometry(0.16, 0.95, 1.0, 1, 8, 8);
    parts.push(paint(place(sl, [1.1 + i * 0.3, -0.05 - i * 0.05, 0], [0, 0, -0.25 - i * 0.25]), s.crumb, r, 0.12));
    if (s.chocolate) for (let k = 0; k < 6; k++) parts.push(paint(place(new THREE.BoxGeometry(0.17, 0.1, 0.1), [1.1 + i * 0.3, (r() - 0.5) * 0.6, (r() - 0.5) * 0.8], [0, 0, -0.25 - i * 0.25]), "#2e170c", r, 0.05));
  }
  if (s.seeds) for (let i = 0; i < 40; i++) {
    const x = -1.25 + r() * 1.8, z = (r() - 0.5) * 0.7;
    parts.push(paint(place(new THREE.SphereGeometry(0.05, 8, 6), [x, 0.6 - (z * z) * 0.6, z], [0, r() * 3, 0], [1.5, 0.4, 0.8]), "#6f8a3b", r, 0.12));
  }
  if (s.chocolate) for (let i = 0; i < 10; i++) parts.push(paint(place(new THREE.BoxGeometry(0.14, 0.08, 0.12), [-1.25 + r() * 1.8, 0.6, (r() - 0.5) * 0.5], [r(), r(), r()]), "#2e170c", r, 0.05));
  return parts;
}

function bowl(r: () => number, glass = true): Part {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    pts.push(new THREE.Vector2(0.55 + Math.sin(t * Math.PI * 0.5) * 0.85, -0.55 + t * 0.75));
  }
  return paint(new THREE.LatheGeometry(pts, 64), glass ? "#e9eef2" : "#f4efe6", r, 0.04);
}

function balls(s: Extract<ShapeKind, { kind: "balls" }>, r: () => number) {
  const parts: Part[] = [bowl(r)];
  const spots: [number, number, number][] = [[0, 0.05, 0], [-0.5, 0, 0.2], [0.5, 0, -0.1], [0.1, 0, 0.5], [-0.15, 0, -0.5], [0.4, 0, 0.45], [-0.45, 0, -0.35], [0, 0.55, 0.05], [-0.3, 0.45, 0.2], [0.3, 0.45, -0.15]];
  for (const p of spots) {
    parts.push(paint(lumpy(place(new THREE.SphereGeometry(0.32, 24, 18), p), 0.04, r, 8), s.color, r, 0.14));
    const flecks = s.coat === "coconut" ? 26 : 12;
    for (let i = 0; i < flecks; i++) {
      const dir = new THREE.Vector3(r() - 0.5, r() - 0.3, r() - 0.5).normalize().multiplyScalar(0.33);
      const fp: [number, number, number] = [p[0] + dir.x, p[1] + dir.y, p[2] + dir.z];
      if (s.coat === "coconut") parts.push(paint(place(new THREE.BoxGeometry(0.07, 0.01, 0.03), fp, [r() * 3, r() * 3, r() * 3]), "#fbf7ee", r, 0.03));
      else parts.push(paint(place(new THREE.IcosahedronGeometry(0.04, 0), fp, [r(), r(), r()]), r() > 0.5 ? "#e0c08a" : "#93b04e", r, 0.1));
    }
  }
  return parts;
}

function granola(s: Extract<ShapeKind, { kind: "granola" }>, r: () => number) {
  const parts: Part[] = [bowl(r, false)];
  parts.push(paint(lumpy(place(new THREE.CircleGeometry(1.25, 48), [0, 0.12, 0], [-Math.PI / 2, 0, 0]), 0.02, r, 9), s.base, r, 0.2));
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.15;
    const p: [number, number, number] = [Math.cos(a) * d, 0.16 + r() * 0.08, Math.sin(a) * d];
    const kind = r();
    if (kind < 0.25) parts.push(paint(place(new THREE.SphereGeometry(0.11, 12, 8), p, [0, r() * 3, 0], [1.4, 0.55, 0.9]), "#c58a52", r, 0.1)); // almond
    else if (kind < 0.45) parts.push(paint(place(new THREE.TorusGeometry(0.08, 0.04, 6, 10, Math.PI * 1.2), p, [Math.PI / 2, 0, r() * 3]), "#efd9ae", r, 0.08)); // cashew
    else if (kind < 0.6) parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.1, 2), p, [r(), r(), 0], [1.2, 0.6, 1]), 0.25, r, 16), "#c9a066", r, 0.1)); // walnut
    else if (kind < 0.72) parts.push(paint(place(new THREE.SphereGeometry(0.05, 8, 6), p, [0, r() * 3, 0], [1.4, 0.4, 0.7]), "#6f8a3b", r, 0.1)); // pumpkin seed
    else parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.08, 1), p, [r(), r(), r()]), 0.2, r, 10), s.base, r, 0.18)); // cluster
  }
  return parts;
}

// The closing "gift box": floral box with jute string and kraft tag
export function giftBox(): THREE.BufferGeometry {
  const r = rng(99);
  const parts: Part[] = [];
  parts.push(paint(new THREE.BoxGeometry(2.6, 0.7, 1.4, 20, 6, 12), "#f7f2ea", r, 0.03));
  const flowerCols = ["#e8573c", "#7d4fb5", "#f3a83b", "#3a8fc4", "#e7769a"];
  for (let i = 0; i < 40; i++) {
    const side = r() > 0.5 ? 0.71 : -0.71;
    parts.push(paint(place(new THREE.CircleGeometry(0.06 + r() * 0.05, 5), [(r() - 0.5) * 2.4, (r() - 0.5) * 0.55, side], [0, side > 0 ? 0 : Math.PI, r() * 3]), flowerCols[i % 5], r, 0.05));
  }
  parts.push(paint(place(new THREE.BoxGeometry(2.62, 0.04, 0.04), [0, 0.37, 0.2]), "#b8956a", r, 0.1));
  parts.push(paint(place(new THREE.BoxGeometry(0.04, 0.04, 1.42), [-0.5, 0.37, 0]), "#b8956a", r, 0.1));
  parts.push(paint(place(new THREE.BoxGeometry(0.42, 0.62, 0.02), [-0.85, 0.2, 0.75], [0, 0, 0.15]), "#c79a62", r, 0.06));
  parts.push(paint(place(new THREE.CircleGeometry(0.2, 32), [0.5, 0.06, 0.715]), "#fffdf8", r, 0.02));
  return mergeGeometries(parts)!;
}

const cache = new Map<string, THREE.BufferGeometry>();

/** Build (and cache) the merged geometry for a product. */
export function buildGeometry(slug: string, shape: ShapeKind): THREE.BufferGeometry {
  if (cache.has(slug)) return cache.get(slug)!;
  const r = rng(hash(slug));
  const parts =
    shape.kind === "cookie" ? cookie(shape, r)
    : shape.kind === "brownie" ? brownie(shape, r)
    : shape.kind === "loaf" ? loaf(shape, r)
    : shape.kind === "balls" ? balls(shape, r)
    : granola(shape, r);
  for (const p of parts) if (!p.attributes.normal) p.computeVertexNormals();
  const g = mergeGeometries(parts)!;
  g.computeBoundingSphere();
  // normalise size so every product fills the same space
  const s = 1.25 / (g.boundingSphere!.radius || 1);
  g.translate(-g.boundingSphere!.center.x, -g.boundingSphere!.center.y, -g.boundingSphere!.center.z);
  g.scale(s, s, s);
  cache.set(slug, g);
  return g;
}
