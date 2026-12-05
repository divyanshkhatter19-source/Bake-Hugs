"use client";
import dynamic from "next/dynamic";
import SmoothScroll from "./SmoothScroll";
import Rail from "./Rail";

const MorphScene = dynamic(() => import("@/three/MorphScene"), { ssr: false });

export default function HomeStage() {
  return (
    <>
      <MorphScene />
      <SmoothScroll />
      <Rail />
    </>
  );
}
