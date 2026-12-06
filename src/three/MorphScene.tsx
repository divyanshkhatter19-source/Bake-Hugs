"use client";
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { bySlug } from "@/lib/menu";
import { buildGeometry, giftBox, bakeMaterial } from "./shapes";
import Studio from "./Studio";
import { stages, scrollState } from "./stages";

type Cloud = { pos: Float32Array; col: Float32Array; nrm: Float32Array };

function sample(geo: THREE.BufferGeometry, n: number): Cloud {
  const mesh = new THREE.Mesh(geo);
  const s = new MeshSurfaceSampler(mesh).setWeightAttribute(null).build();
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  const p = new THREE.Vector3(), nv = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    s.sample(p, nv, c);
    pos.set([p.x, p.y, p.z], i * 3);
    col.set([c.r, c.g, c.b], i * 3);
    nrm.set([nv.x, nv.y, nv.z], i * 3);
  }
  return { pos, col, nrm };
}

// "Ingredients" cloud: wheat, oats, dates and jaggery floating loose
function scatterCloud(n: number): Cloud {
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), nrm = new Float32Array(n * 3);
  // warm, light ingredient palette: oats, wheat, jaggery, dates, cream
  const pal = ["#e8cf98", "#f2e3c4", "#d9a865", "#c98a4b", "#b07a3a", "#7a3e26", "#f6efe0"].map((h) => new THREE.Color(h));
  let s = 12345;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2;
    // two soft bands so it reads as an orbit, thicker at the back
    const band = r() < 0.7 ? 3.1 : 4.0;
    const rad = band + (r() - 0.5) * 0.7 + Math.sin(a * 3) * 0.15;
    const y = (r() - 0.5) * 0.35 + Math.sin(a * 2 + band) * 0.25;
    pos.set([Math.cos(a) * rad * 1.25, y, Math.sin(a) * rad], i * 3);
    const c = pal[Math.floor(r() * pal.length)];
    col.set([c.r, c.g, c.b], i * 3);
    nrm.set([0, 1, 0], i * 3);
  }
  return { pos, col, nrm };
}

const vert = /* glsl */ `
  attribute vec3 aTo; attribute vec3 cFrom; attribute vec3 cTo; attribute vec3 nFrom; attribute vec3 nTo; attribute float aRand;
  uniform float uMix; uniform float uTime; uniform float uSize;
  varying vec3 vCol; varying float vFade;
  void main() {
    float d = aRand * 0.45;
    float t = smoothstep(d, d + 0.55, uMix);
    vec3 p = mix(position, aTo, t);
    // disintegration: particles burst outward and swirl mid-morph
    float burst = sin(t * 3.14159);
    vec3 dir = normalize(vec3(sin(aRand * 91.0), cos(aRand * 47.0), sin(aRand * 13.0)) + 0.0001);
    p += dir * burst * (0.9 + aRand * 1.2);
    float ang = burst * 1.4 * (aRand - 0.5);
    p.xz = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * p.xz;
    p.y += sin(uTime * 1.3 + aRand * 20.0) * 0.012;
    // light each particle by its surface normal so the cloud keeps its 3D form
    vec3 n = normalize(normalMatrix * normalize(mix(nFrom, nTo, t) + 0.0001));
    float lam = clamp(dot(n, normalize(vec3(-0.5, 0.8, 0.6))), 0.0, 1.0);
    float light = mix(0.55 + 0.65 * lam, 1.0, burst);
    vCol = mix(cFrom, cTo, t) * light;
    vFade = 1.0 - burst * 0.2;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.75 + aRand * 0.5) * (1.0 - burst * 0.3) / -mv.z;
  }
`;
const frag = /* glsl */ `
  uniform float uAlpha;
  varying vec3 vCol; varying float vFade;
  void main() {
    vec2 uv = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(uv, uv);
    if (r2 > 1.0 || uAlpha < 0.01) discard;
    vec3 n = vec3(uv.x, -uv.y, sqrt(1.0 - r2));
    float l = clamp(dot(n, normalize(vec3(-0.4, 0.6, 0.7))), 0.0, 1.0);
    vec3 c = vCol * (0.75 + 0.35 * l);
    gl_FragColor = vec4(c, vFade * uAlpha);
  }
`;

// soft contact shadow texture, drawn once
function shadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(90,40,20,0.55)");
  grd.addColorStop(0.5, "rgba(90,40,20,0.22)");
  grd.addColorStop(1, "rgba(90,40,20,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

const TOOLBAR_PX = 84; // bottom edge of the floating toolbar on phones
const HALF_FOV = Math.tan(THREE.MathUtils.degToRad(19)); // camera fov 38

/** Largest strip of screen (px) not covered by a copy card, between toolbar and rail. */
function freeBand(vh: number) {
  const top0 = TOOLBAR_PX, bot0 = vh - 80; // rail sits along the bottom on phones
  const cards = [...document.querySelectorAll<HTMLElement>("[data-zone]")]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.bottom > top0 && r.top < bot0)
    .map((r) => [Math.max(top0, r.top - 10), Math.min(bot0, r.bottom + 10)] as const)
    .sort((p, q) => p[0] - q[0]);
  let best = { top: top0, bottom: top0 }, cursor = top0;
  for (const [t, b] of [...cards, [bot0, bot0] as const]) {
    if (t - cursor > best.bottom - best.top) best = { top: cursor, bottom: t };
    cursor = Math.max(cursor, b);
  }
  return best;
}

/** World-space y and scale that fit the model in the visible free band. */
function phoneZone(camZ: number, vh: number, baseScale: number) {
  const visHalf = camZ * HALF_FOV;
  const pxToWorld = (2 * visHalf) / vh;
  const band = freeBand(vh);
  const h = Math.max(band.bottom - band.top, vh * 0.16);
  const center = (band.top + band.bottom) / 2;
  // model radius is about 1.25·k; leave some air above and below
  return { y: visHalf - center * pxToWorld, k: Math.min(baseScale, (h * pxToWorld) / 2 / 1.2) };
}

const smooth = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);

function Morph({ count }: { count: number }) {
  const group = useRef<THREE.Group>(null!);
  const solid = useRef<THREE.Mesh>(null!);
  const shadow = useRef<THREE.Mesh>(null!);
  const seg = useRef(-1);
  const phone = useRef({ y: 0.9, k: 0.5 });
  const shown = useRef(-1);
  const { camera, size } = useThree();
  const baseScale = size.width < 700 ? 0.62 : size.width < 900 ? 0.75 : 1;

  // one solid geometry per stage (scatter stage has none)
  const solids = useMemo(
    () => stages.map((s) => (s.type === "scatter" ? null : s.type === "gift" ? giftBox() : buildGeometry(s.slug, bySlug(s.slug)!.shape))),
    []
  );
  const clouds = useMemo<Cloud[]>(
    () => stages.map((s, i) => (s.type === "scatter" ? scatterCloud(count) : sample(solids[i]!, count))),
    [count, solids]
  );

  const { geometry, material, solidMat, shadowMat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(clouds[0].pos.slice(), 3));
    g.setAttribute("aTo", new THREE.BufferAttribute(clouds[1].pos.slice(), 3));
    g.setAttribute("cFrom", new THREE.BufferAttribute(clouds[0].col.slice(), 3));
    g.setAttribute("cTo", new THREE.BufferAttribute(clouds[1].col.slice(), 3));
    g.setAttribute("nFrom", new THREE.BufferAttribute(clouds[0].nrm.slice(), 3));
    g.setAttribute("nTo", new THREE.BufferAttribute(clouds[1].nrm.slice(), 3));
    const rand = new Float32Array(count);
    for (let i = 0; i < count; i++) rand[i] = Math.random();
    g.setAttribute("aRand", new THREE.BufferAttribute(rand, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 10);
    const m = new THREE.ShaderMaterial({
      vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false,
      uniforms: { uMix: { value: 0 }, uTime: { value: 0 }, uSize: { value: 26 }, uAlpha: { value: 0 } },
    });
    // alphaHash = dithered dissolve: the solid model "crumbles" into the particles
    const sm = bakeMaterial({ alphaHash: true });
    const sh = new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false });
    return { geometry: g, material: m, solidMat: sm, shadowMat: sh };
  }, [clouds, count]);

  useEffect(() => () => { geometry.dispose(); material.dispose(); solidMat.dispose(); shadowMat.dispose(); }, [geometry, material, solidMat, shadowMat]);

  useFrame((state, dt) => {
    const st = scrollState;
    st.current += (st.target - st.current) * Math.min(1, dt * 4);
    const max = stages.length - 1;
    const cur = Math.max(0, Math.min(max, st.current));
    const i = Math.min(max - 1, Math.floor(cur));
    const t = cur - i;
    if (i !== seg.current) {
      seg.current = i;
      const a = clouds[i], b = clouds[i + 1];
      (geometry.attributes.position as THREE.BufferAttribute).set(a.pos);
      (geometry.attributes.aTo as THREE.BufferAttribute).set(b.pos);
      (geometry.attributes.cFrom as THREE.BufferAttribute).set(a.col);
      (geometry.attributes.cTo as THREE.BufferAttribute).set(b.col);
      (geometry.attributes.nFrom as THREE.BufferAttribute).set(a.nrm);
      (geometry.attributes.nTo as THREE.BufferAttribute).set(b.nrm);
      ["position", "aTo", "cFrom", "cTo", "nFrom", "nTo"].forEach((k) => (geometry.attributes[k].needsUpdate = true));
    }

    // solid model at rest; crumbles into particles as the morph starts, re-forms at the end
    const near = t < 0.5 ? i : i + 1;
    const solidAmt = t < 0.5 ? 1 - smooth(0.02, 0.16, t) : smooth(0.84, 0.98, t);
    const geo = solids[near];
    if (shown.current !== near) {
      shown.current = near;
      if (geo) solid.current.geometry = geo;
    }
    solid.current.visible = !!geo && solidAmt > 0.01;
    solidMat.opacity = solidAmt;
    material.uniforms.uAlpha.value = geo ? Math.min(1, (1 - solidAmt) * 1.6) : 1;

    material.uniforms.uMix.value = t;
    material.uniforms.uTime.value = state.clock.elapsedTime;
    material.uniforms.uSize.value = 30 * Math.min(2, state.viewport.dpr) * (size.width < 700 ? 0.8 : 1);

    // move + rotate through the page
    const narrow = size.width < 900;
    const A = stages[i], B = stages[i + 1];
    const sideA = narrow ? 0 : A.side, sideB = narrow ? 0 : B.side;
    const ease = t * t * (3 - 2 * t);
    const x = THREE.MathUtils.lerp(sideA, sideB, ease);
    let y: number, k: number;
    if (narrow) {
      // Phones: park the model in the free band between the toolbar and the
      // copy card of each stage, sized to fit it, so the card never covers it.
      // the promise halo wraps its centred card instead of hunting for a gap
      const z = stages[near].type === "scatter" ? { y: 0, k: baseScale } : phoneZone(camera.position.z, size.height, baseScale);
      const damp = Math.min(1, dt * 6); // glide when the free band jumps
      phone.current.y += (z.y - phone.current.y) * damp;
      phone.current.k += (z.k - phone.current.k) * damp;
      y = phone.current.y;
      k = phone.current.k;
    } else {
      y = THREE.MathUtils.lerp(A.lift ?? 0, B.lift ?? 0, ease);
      k = THREE.MathUtils.lerp(A.size ?? 1, B.size ?? 1, ease) * baseScale;
    }
    group.current.scale.setScalar(k);
    group.current.position.set(x, y + Math.sin(state.clock.elapsedTime * 0.8) * 0.05, 0);
    group.current.rotation.y = cur * Math.PI * 0.9 + state.clock.elapsedTime * 0.18;
    group.current.rotation.x = 0.55 + Math.sin(cur * 1.3) * 0.15;
    group.current.rotation.z = Math.sin(cur * 0.7) * 0.12;
    shadow.current.position.set(x, y - 1.35 * k, 0);
    shadow.current.scale.set(3.6 * k, 2.2 * k, 1);
    shadowMat.opacity = geo ? 0.35 + solidAmt * 0.65 : 0;
    camera.position.z = 6.2 + Math.sin(cur * 0.5) * 0.4;
    camera.position.y = Math.cos(cur * 0.4) * 0.3;
    camera.lookAt(0, 0, 0);
  });

  const s = baseScale;
  return (
    <>
      <Studio />
      <hemisphereLight args={["#fff4e6", "#d9b08c", 1.1]} />
      <directionalLight position={[-3, 5, 4]} intensity={2.1} color="#ffe8cc" />
      <directionalLight position={[4, -1, -3]} intensity={0.7} color="#a9c1ff" />
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} scale={[3.6 * s, 2.2 * s, 1]} material={shadowMat}>
        <planeGeometry />
      </mesh>
      <group ref={group}>
        <mesh ref={solid} material={solidMat} />
        <points geometry={geometry} material={material} />
      </group>
    </>
  );
}

export default function MorphScene() {
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const count = typeof window !== "undefined" && (window.innerWidth < 700 || (navigator.hardwareConcurrency ?? 8) <= 4) ? 10000 : 20000;
  return (
    <div className="morph-canvas" aria-hidden>
      <Canvas camera={{ position: [0, 0, 6.2], fov: 38 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }} frameloop={reduced ? "demand" : "always"}>
        <Morph count={count} />
      </Canvas>
    </div>
  );
}
