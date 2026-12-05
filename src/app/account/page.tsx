"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useUser, signInWithGoogle, signOut } from "@/lib/useUser";
import { supabase } from "@/lib/supabase";
import { STATUS_LABEL, type Order } from "@/lib/orders";
import { inr } from "@/lib/menu";

export default function Account() {
  const { user, admin, configured } = useUser();
  const [orders, setOrders] = useState<Order[]>([]);
  useEffect(() => {
    if (!user) return;
    supabase()?.from("orders").select("*").order("created_at", { ascending: false }).then(({ data }) => setOrders((data as Order[]) ?? []));
  }, [user]);

  if (!user) return (
    <main className="page">
      <div className="glass panel" style={{ maxWidth: 480, margin: "0 auto", textAlign: "center", display: "grid", gap: 14 }}>
        <p className="hand eyebrow-hand">welcome back</p>
        <h1 className="display-md">Sign in</h1>
        <p className="muted">Save your address, see past orders and reorder in one tap.</p>
        <button className="clay-btn primary" onClick={() => signInWithGoogle()}>Continue with Google</button>
        {!configured && <p className="fine">Demo mode: sign-in starts working once Supabase keys are added.</p>}
        <p className="fine">You can also order without an account.</p>
      </div>
    </main>
  );

  return (
    <main className="page">
      <div className="page-head">
        <p className="hand eyebrow-hand">hello</p>
        <h1 className="display-md">{user.user_metadata?.full_name ?? user.email}</h1>
        <div className="hero-cta">
          {admin && <Link className="clay-btn primary" href="/admin">Kitchen dashboard</Link>}
          <button className="clay-btn" onClick={() => signOut()}>Sign out</button>
        </div>
      </div>
      <p className="eyebrow">Your orders</p>
      {orders.length === 0 ? <p className="muted">No orders yet.</p> : (
        <div className="grid">
          {orders.map((o) => (
            <Link key={o.code} href={`/orders/${o.code}`} className="glass panel">
              <strong>{o.code}</strong>
              <p className="muted">{new Date(o.created_at).toLocaleDateString("en-IN")} · {inr(o.total)}</p>
              <p className="link">{STATUS_LABEL[o.status]} →</p>
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
