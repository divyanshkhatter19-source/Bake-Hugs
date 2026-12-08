"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { myLocalOrders, STATUS_LABEL, type Order } from "@/lib/orders";
import { inr } from "@/lib/menu";

export default function Track() {
  const [code, setCode] = useState("");
  const [mine, setMine] = useState<Order[]>([]);
  const router = useRouter();
  useEffect(() => setMine(myLocalOrders()), []);
  return (
    <main className="page">
      <div className="page-head"><p className="hand eyebrow-hand">Where&apos;s my box?</p><h1 className="display-md">Track your order</h1></div>
      <form className="glass panel form" style={{ maxWidth: 520 }} onSubmit={(e) => { e.preventDefault(); if (code.trim()) router.push(`/orders/${code.trim().toUpperCase()}`); }}>
        <label className="field">Order code<input value={code} onChange={(e) => setCode(e.target.value)} placeholder="BH-XXXXX" /></label>
        <button className="clay-btn primary">Track</button>
      </form>
      {mine.length > 0 && (
        <section style={{ marginTop: 30 }}>
          <p className="eyebrow">Orders from this device</p>
          <div className="grid">
            {mine.map((o) => (
              <Link key={o.code} href={`/orders/${o.code}`} className="glass panel">
                <strong>{o.code}</strong>
                <p className="muted">{new Date(o.created_at).toLocaleDateString("en-IN")} · {inr(o.total)}</p>
                <p className="link">{STATUS_LABEL[o.status]}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
