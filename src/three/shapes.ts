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
  // surface = (roughness, metalness, crumb-bump strength), read by bakeMaterial()
  const [ro, me, bu] = surfaceFor(hex);
  const sf = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) sf.set([ro, me, bu], i * 3);
  geo.setAttribute("surface", new THREE.BufferAttribute(sf, 3));
  return geo;
}

// Ingredient → how its surface behaves. Chocolate is glossy, foil is metallic,
// baked dough is matte and crumbly, nuts are wrinkly.
type Surf = [rough: number, metal: number, bump: number];
const SURF: Record<string, Surf> = {
  choc: [0.32, 0, 0.25],
  ganache: [0.22, 0, 0.1],
  foil: [0.3, 0.9, 0.35],
  glass: [0.06, 0.05, 0],
  nut: [0.62, 0, 2.2],
  flake: [0.85, 0, 0.6],
  paper: [0.9, 0, 0.4],
  brownie: [0.5, 0, 1.4],
  dough: [0.86, 0, 1],
  crumb: [0.95, 0, 2.6],
};
const BY_HEX: Record<string, keyof typeof SURF> = {
  "#3b1f12": "choc", "#2e180e": "choc", "#2e170c": "choc",
  "#2a160d": "ganache", "#1a0c06": "ganache",
  "#e4e7eb": "foil", "#dfe2e6": "foil", "#b9bcc1": "foil",
  "#e9eef2": "glass",
  "#d8b072": "nut", "#d6ac6b": "nut", "#c9a066": "nut", "#c99a55": "nut", "#c58a52": "nut", "#efd9ae": "nut", "#e0c08a": "nut", "#93b04e": "nut", "#8fae4a": "nut", "#a5582d": "nut", "#6f8a3b": "nut",
  "#f6efe0": "flake", "#fbf7ee": "flake", "#e8cf98": "flake",
  "#f7f2ea": "paper", "#f4efe6": "paper", "#c79a62": "paper", "#b8956a": "paper", "#fffdf8": "paper",
  "#2b150b": "brownie",
  "#c99a5e": "crumb", "#d2b383": "crumb", "#6b4a3d": "crumb",
};
function surfaceFor(hex: string): Surf {
  return SURF[BY_HEX[hex.toLowerCase()] ?? "dough"];
}

/** Standard PBR material that reads per-vertex roughness/metalness and adds
 *  procedural crumb bumps + crevice shading, all in the shader (no textures). */
export function bakeMaterial(opts: THREE.MeshStandardMaterialParameters = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide, ...opts });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 surface;\nvarying vec3 vSurf;\nvarying vec3 vObj;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurf = surface;\nvObj = position;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vSurf; varying vec3 vObj;
        float h3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
        float vnoise(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float crumb(vec3 p){ return vnoise(p*22.0)*0.55 + vnoise(p*55.0)*0.3 + vnoise(p*120.0)*0.15; }`
      )
      .replace("#include <color_fragment>", "#include <color_fragment>\nfloat cH = crumb(vObj);\ndiffuseColor.rgb *= mix(1.0, 0.78 + 0.38 * cH, clamp(vSurf.z * 0.45, 0.0, 1.0));")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(vSurf.x + (cH - 0.5) * 0.15, 0.04, 1.0);")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vSurf.y;")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          float hh = cH * vSurf.z * 0.018;
          vec2 dH = vec2(dFdx(hh), dFdy(hh));
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 g = sign(det) * (dH.x * r1 + dH.y * r2);
          normal = normalize(abs(det) * normal - g);
        }`
      );
  };
  return m;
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
  g.computeBoundingBox();
  const c = g.boundingBox!.getCenter(new THREE.Vector3());
  const size = g.boundingBox!.getSize(new THREE.Vector3()).length() || 1;
  const f = freq / Math.max(0.25, size); // noise scale relative to the piece, not the scene
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).sub(c);
    const n = Math.sin(v.x * f * 2 + ph[0]) * Math.cos(v.z * f * 2 + ph[1]) + Math.sin(v.y * f * 3.4 + ph[2]) * 0.5;
    v.multiplyScalar(1 + n * amt).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// Cookie height profile: flat-ish plateau that falls off at the spread edge
const COOKIE_H = 0.15;
const topY = (d: number) => COOKIE_H * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, d), 5)), 0.4);

// A cookie disc: plateau top, spread edge, irregular outline, surface cracks
function cookieBody(dough: string, r: () => number): Part {
  const g = new THREE.SphereGeometry(1, 96, 40);
  const p = g.attributes.position as THREE.BufferAttribute;
  const ph = r() * 10;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = Math.hypot(x, z), a = Math.atan2(z, x);
    let ny = y >= 0 ? topY(d) : -0.045 * Math.pow(Math.max(0, 1 - Math.pow(d, 6)), 0.3);
    // cracks across the plateau
    if (y > 0 && d < 0.8 && Math.abs(Math.sin(x * 9 + Math.cos(z * 7 + ph) * 2)) < 0.1) ny -= 0.02;
    // uneven, hand-shaped outline
    const k = 1 + Math.sin(a * 5 + ph) * 0.035 + Math.sin(a * 11 + ph * 2) * 0.018;
    p.setXYZ(i, x * k, ny, z * k);
  }
  g.computeVertexNormals();
  lumpy(g, 0.03, r, 4);
  const geo = paint(g, dough, r, 0.08);
  // browned rim + darker underside, lighter crest
  const pos = geo.attributes.position, col = geo.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const d = Math.hypot(pos.getX(i), pos.getZ(i)), y = pos.getY(i);
    const rim = THREE.MathUtils.smoothstep(d, 0.72, 1.02);
    const k = (1 - rim * 0.38) * (y < 0 ? 0.7 : 1) * (1 + Math.max(0, y - COOKIE_H * 0.6) * 1.2);
    col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
  }
  return geo;
}

function surfacePoint(r: () => number, radius = 0.85): [number, number, number] {
  const a = r() * Math.PI * 2;
  const d = Math.sqrt(r()) * radius;
  const x = Math.cos(a) * d, z = Math.sin(a) * d;
  const y = topY(d) + 0.01;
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
          pts.push(new THREE.Vector3(x, topY(d) + 0.012, z));
        }
        if (pts.length > 2) parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.024, 8), "#2a160d", r, 0.02));
      }
      continue;
    }
    for (let i = 0; i < n; i++) {
      const p = surfacePoint(r);
      const rot: [number, number, number] = [r() * 3, r() * 3, r() * 3];
      if (t === "chunks") parts.push(paint(lumpy(place(new THREE.BoxGeometry(0.2, 0.12, 0.18, 5, 4, 5), [p[0], p[1] - 0.025, p[2]], [r() * 0.5, r() * 3, r() * 0.5], 0.9 + r() * 0.5), 0.2, r, 1.6), "#3b1f12", r, 0.05));
      else if (t === "chips") parts.push(paint(place(new THREE.ConeGeometry(0.06, 0.08, 8), p, [0, r() * 3, 0]), "#2e180e", r, 0.05));
      else if (t === "walnut") parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.1, 2), p, rot, [1.3, 0.7, 1]), 0.22, r, 2.2), "#d8b072", r, 0.12));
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
  const wall = new THREE.CylinderGeometry(1, 0.88, 0.45, 192, 6, true);
  {
    const wp = wall.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < wp.count; i++) {
      const x = wp.getX(i), z = wp.getZ(i), a = Math.atan2(z, x);
      const k = 1 + Math.sin(a * 56) * 0.012; // crimped foil pleats
      wp.setX(i, x * k); wp.setZ(i, z * k);
    }
    wall.computeVertexNormals();
  }
  parts.push(paint(wall, "#e4e7eb", r, 0.05));
  parts.push(paint(place(new THREE.TorusGeometry(1, 0.045, 10, 128), [0, 0.225, 0], [Math.PI / 2, 0, 0]), "#dfe2e6", r, 0.03));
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
  if (s.topping === "walnut") for (let i = 0; i < 5; i++) parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.11, 2), [(r() - 0.5) * 0.3, 0.26, (r() - 0.5) * 0.3], [r() * 3, r() * 3, 0], [1.3, 0.6, 1]), 0.22, r, 2.2), "#d6ac6b", r, 0.12));
  if (s.topping === "hazelnut") for (let i = 0; i < 6; i++) parts.push(paint(place(new THREE.SphereGeometry(0.075, 12, 10), [(r() - 0.5) * 0.35, 0.25, (r() - 0.5) * 0.35]), "#c99a55", r, 0.1));
  if (s.topping === "cookie") {
    // half of the tin is a baked cookie-dough layer swirled over the brownie
    const half = new THREE.RingGeometry(0.001, 0.95, 64, 10, 0, Math.PI * 1.05);
    const hp = half.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < hp.count; i++) {
      const x = hp.getX(i), y = hp.getY(i), d = Math.hypot(x, y);
      hp.setZ(i, 0.06 * Math.pow(Math.max(0, 1 - d * d), 0.5) + Math.sin(x * 8) * Math.cos(y * 7) * 0.012);
    }
    half.computeVertexNormals();
    parts.push(paint(place(half, [0, 0.19, 0], [-Math.PI / 2, 0, 0]), "#b9803f", r, 0.1));
    for (let i = 0; i < 12; i++) {
      const a = 0.15 + r() * (Math.PI - 0.3), d = 0.15 + r() * 0.65;
      parts.push(paint(place(new THREE.ConeGeometry(0.055, 0.07, 8), [Math.cos(a + 0.1) * d, 0.27, -Math.sin(a + 0.1) * d], [0, r() * 3, 0]), "#2e180e", r, 0.05));
    }
  }
  return parts;
}

function loaf(s: Extract<ShapeKind, { kind: "loaf" }>, r: () => number) {
  const parts: Part[] = [];
  // rounded loaf: box spherified at corners, domed top
  const g = new THREE.BoxGeometry(2.2, 0.9, 1.0, 96, 14, 40);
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
    if (v.y > 0) {
      v.y += 0.18 * (1 - (v.z / 0.5) ** 2) * (1 - (v.x / 1.1) ** 4);
      // three diagonal baker's slashes
      const u = (v.x + v.z * 0.6) * 2.6;
      const slash = Math.max(0, 1 - Math.abs(u - Math.round(u)) * 9);
      if (v.y > 0.35 && Math.abs(v.x) < 0.85) v.y -= slash * 0.05;
    }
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
  if (s.chocolate) {
    for (let i = 0; i < 12; i++) {
      const x = -1.3 + r() * 1.9, z = (r() - 0.5) * 0.55;
      parts.push(paint(lumpy(place(new THREE.BoxGeometry(0.13, 0.08, 0.11, 4, 3, 4), [x, 0.6 - z * z * 0.6 - 0.02, z], [r() * 0.4, r() * 3, r() * 0.4]), 0.2, r, 1.6), "#2e170c", r, 0.05));
    }
    for (let i = 0; i < 9; i++) {
      const x = -1.3 + r() * 1.9, z = (r() - 0.5) * 0.5;
      parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.09, 2), [x, 0.61 - z * z * 0.6, z], [r(), r() * 3, 0], [1.3, 0.6, 1]), 0.22, r, 2.2), "#d6ac6b", r, 0.12));
    }
  }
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
    parts.push(paint(lumpy(place(new THREE.SphereGeometry(0.32, 24, 18), p), 0.04, r, 4), s.color, r, 0.14));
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
  const mound = (d: number) => 0.08 + 0.42 * Math.sqrt(Math.max(0, 1 - (d / 1.28) ** 2));
  const cap = new THREE.SphereGeometry(1.28, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  cap.scale(1, 0.42 / 1.28, 1);
  cap.translate(0, 0.08, 0);
  parts.push(paint(lumpy(cap, 0.04, r, 7), s.base, r, 0.22));
  for (let i = 0; i < 90; i++) {
    // rolled oat flakes
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.2;
    parts.push(paint(place(new THREE.SphereGeometry(0.07, 8, 6), [Math.cos(a) * d, mound(d) + 0.01, Math.sin(a) * d], [r() * 0.8, r() * 3, r() * 0.8], [1.3, 0.25, 0.9]), s.base === "#5a3424" ? "#4a2a1c" : "#e8cf98", r, 0.12));
  }
  for (let i = 0; i < 95; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 1.15;
    const p: [number, number, number] = [Math.cos(a) * d, mound(d) + 0.03 + r() * 0.04, Math.sin(a) * d];
    const kind = r();
    if (kind < 0.25) parts.push(paint(place(new THREE.SphereGeometry(0.11, 12, 8), p, [0, r() * 3, 0], [1.4, 0.55, 0.9]), "#c58a52", r, 0.1)); // almond
    else if (kind < 0.45) parts.push(paint(place(new THREE.TorusGeometry(0.08, 0.04, 6, 10, Math.PI * 1.2), p, [Math.PI / 2, 0, r() * 3]), "#efd9ae", r, 0.08)); // cashew
    else if (kind < 0.6) parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.1, 2), p, [r(), r(), 0], [1.2, 0.6, 1]), 0.22, r, 2.2), "#c9a066", r, 0.1)); // walnut
    else if (kind < 0.72) parts.push(paint(place(new THREE.SphereGeometry(0.05, 8, 6), p, [0, r() * 3, 0], [1.4, 0.4, 0.7]), "#6f8a3b", r, 0.1)); // pumpkin seed
    else parts.push(paint(lumpy(place(new THREE.IcosahedronGeometry(0.08, 1), p, [r(), r(), r()]), 0.18, r, 1.8), s.base, r, 0.18)); // cluster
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
