"use client";
import Image from "next/image";
import { useEffect } from "react";
import { useCart } from "@/store/cart";
import { productImage } from "@/lib/menu";

const SHOW_MS = 4000;

/**
 * "Added to your box" confirmation, so adding doesn't yank the cart open mid-browse.
 * The thin bar shows the time left; hovering or focusing the toast pauses it.
 */
export default function Toast() {
  const added = useCart((s) => s.added);
  const dismiss = useCart((s) => s.dismissAdded);
  const setOpen = useCart((s) => s.setOpen);

  // with reduced motion the bar doesn't animate, so fall back to a plain timer
  useEffect(() => {
    if (!added || !window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setTimeout(dismiss, SHOW_MS);
    return () => clearTimeout(t);
  }, [added, dismiss]);

  return (
    <div className="toast-wrap" aria-live="polite">
      {added && (
        <div key={added.at} className="toast" role="status">
          <Image src={productImage(added.line.slug)} alt="" width={44} height={44} className="toast-img" />
          <div className="toast-text">
            <strong>Added to your box</strong>
            <span>{added.line.qty} × {added.line.name}, {added.line.variant}</span>
          </div>
          <button className="clay-btn primary" onClick={() => setOpen(true)}>View box</button>
          <button className="toast-x" onClick={dismiss} aria-label="Dismiss">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden><path d="M2 2l8 8M10 2l-8 8" /></svg>
          </button>
          <span className="toast-bar" style={{ "--toast-ms": `${SHOW_MS}ms` } as React.CSSProperties} onAnimationEnd={dismiss} aria-hidden />
        </div>
      )}
    </div>
  );
}
