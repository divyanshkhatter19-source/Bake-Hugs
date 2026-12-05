"use client";
import { scrollToId } from "./SmoothScroll";
export default function ScrollCue({ to, children, className }: { to: string; children: React.ReactNode; className?: string }) {
  return <button className={className} onClick={() => scrollToId(to)}>{children}</button>;
}
