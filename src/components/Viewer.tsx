"use client";
import dynamic from "next/dynamic";
const ProductViewer = dynamic(() => import("@/three/ProductViewer"), { ssr: false, loading: () => <div style={{ height: "100%" }} /> });
export default function Viewer({ slug }: { slug: string }) { return <ProductViewer slug={slug} />; }
