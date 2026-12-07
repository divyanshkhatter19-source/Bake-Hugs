"use client";
import Image from "next/image";
import { useEffect } from "react";
import { useCart } from "@/store/cart";
import { productImage } from "@/lib/menu";

/** "Added to your box" confirmation, so adding doesn't yank the cart open mid-browse. */
export default function Toast() {
  const added = useCart((s) => s.added);
  const dismiss = useCart((s) => s.dismissAdded);
  const setOpen = useCart((s) => s.setOpen);

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(dismiss, 3800);
    return () => clearTimeout(t);
  }, [added, dismiss]);

  return (
    <div className="toast-wrap" aria-live="polite">
      {added && (
        <div key={added.at} className="toast glass" role="status">
          <Image src={productImage(added.line.slug)} alt="" width={44} height={44} className="toast-img" />
          <div className="toast-text">
            <strong>Added to your box</strong>
            <span>{added.line.qty} × {added.line.name} · {added.line.variant}</span>
          </div>
          <button className="clay-btn primary" onClick={() => setOpen(true)}>View box</button>
        </div>
      )}
    </div>
  );
}
