"use client";
import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { bySlug } from "@/lib/menu";
import { buildGeometry, bakeMaterial } from "./shapes";
import Studio from "./Studio";

function Model({ slug }: { slug: string }) {
  const p = bySlug(slug)!;
  const geo = useMemo(() => buildGeometry(slug, p.shape), [slug, p.shape]);
  const mat = useMemo(() => bakeMaterial(), []);
  const ref = useRef<THREE.Mesh>(null!);
  useFrame((_, dt) => (ref.current.rotation.y += dt * 0.35));
  return (
    <mesh ref={ref} geometry={geo} material={mat} rotation={[0.45, 0, 0]} castShadow />
  );
}

export default function ProductViewer({ slug }: { slug: string }) {
  return (
    <Canvas camera={{ position: [0, 1.2, 4.2], fov: 40 }} dpr={[1, 2]} shadows>
      <Studio />
      <ambientLight intensity={0.5} />
      <directionalLight position={[-3, 5, 4]} intensity={1.6} castShadow />
      <directionalLight position={[4, 2, -3]} intensity={0.5} color="#ffd9b0" />
      <Model slug={slug} />
      <ContactShadows position={[0, -1.1, 0]} opacity={0.35} blur={2.6} scale={6} color="#7A3E26" />
      <OrbitControls enablePan={false} enableZoom={false} />
    </Canvas>
  );
}
