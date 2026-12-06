"use client";
import { useEffect } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { scrollState, stages } from "@/three/stages";

gsap.registerPlugin(ScrollTrigger);

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Smooth scroll + maps scroll position to the 3D stage index + GSAP reveals. */
export default function SmoothScroll() {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lenis = reduced ? null : new Lenis({ lerp: 0.09 });
    (window as unknown as { __lenis?: Lenis | null }).__lenis = lenis;
    lenis?.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => lenis?.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const map = () => {
      const secs = [...document.querySelectorAll<HTMLElement>("[data-stage]")];
      if (!secs.length) return;
      const center = window.innerHeight / 2;
      let target = 0;
      for (const el of secs) {
        const r = el.getBoundingClientRect();
        const k = Number(el.dataset.stage);
        if (r.top <= center) target = k + Math.min(1, (center - r.top) / r.height) - 0.5;
      }
      // Hold each model formed for a stretch of scrolling: the morph to stage k
      // finishes when section k's top is ~38% down the screen (not exactly at 0),
      // and only starts breaking up again once it has scrolled ~10% past the top.
      const base = Math.floor(target);
      const f = target - base;
      const held = base + smoothstep(0.1, 0.62, f);
      scrollState.target = Math.max(0, Math.min(stages.length - 1, held));
      window.dispatchEvent(new CustomEvent("bh:stage", { detail: Math.round(scrollState.target) }));
    };
    window.addEventListener("scroll", map, { passive: true });
    map();

    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
        gsap.from(el.children, {
          y: 40, opacity: 0, filter: "blur(6px)", duration: 0.9, stagger: 0.08, ease: "power3.out",
          scrollTrigger: { trigger: el, start: "top 78%", toggleActions: "play none none reverse" },
        });
      });
    });

    return () => {
      window.removeEventListener("scroll", map);
      gsap.ticker.remove(tick);
      ctx.revert();
      lenis?.destroy();
    };
  }, []);
  return null;
}

export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const lenis = (window as unknown as { __lenis?: Lenis | null }).__lenis;
  if (lenis) lenis.scrollTo(el, { duration: 1.6 });
  else el.scrollIntoView({ behavior: "smooth" });
}
