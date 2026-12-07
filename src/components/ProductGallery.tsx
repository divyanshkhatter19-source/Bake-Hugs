"use client";
import Image from "next/image";
import dynamic from "next/dynamic";
import { useState } from "react";
import { productImage } from "@/lib/menu";

const ProductViewer = dynamic(() => import("@/three/ProductViewer"), {
  ssr: false,
  loading: () => <div className="pd-loading" role="status"><span className="spinner" aria-hidden /> Shaping it in 3D…</div>,
});

/** Real photo first (instant), the 3D model on request (loads three.js only then). */
export default function ProductGallery({ slug, name }: { slug: string; name: string }) {
  const [view, setView] = useState<"photo" | "3d">("photo");
  return (
    <div className="pd-gallery">
      <div className="pd-view clay">
        {view === "photo" ? (
          <Image src={productImage(slug)} alt={name} fill priority sizes="(max-width: 900px) 100vw, 55vw" className="pd-photo" />
        ) : (
          <ProductViewer slug={slug} />
        )}
        {view === "3d" && <p className="pd-hint">Drag to turn · pinch to zoom</p>}
      </div>
      <div className="pd-switch" role="tablist" aria-label="View">
        <button role="tab" aria-selected={view === "photo"} className={"chip" + (view === "photo" ? " on" : " ghost")} onClick={() => setView("photo")}>Photo</button>
        <button role="tab" aria-selected={view === "3d"} className={"chip" + (view === "3d" ? " on" : " ghost")} onClick={() => setView("3d")}>Turn it in 3D</button>
      </div>
    </div>
  );
}
