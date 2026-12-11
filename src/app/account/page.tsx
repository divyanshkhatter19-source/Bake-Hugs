"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser, signOut } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";
import { STATUS_LABEL, type Order } from "@/lib/orders";
import { inr } from "@/lib/menu";
import DetailsForm from "@/components/DetailsForm";

export default function Account() {
  const router = useRouter();
  const { user, profile, admin, ready, refresh } = useUser();
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (ready && !user) router.replace("/login?next=/account");
  }, [ready, user, router]);

  useEffect(() => {
    if (!user) return;
    supabase()?.from("orders").select("*").eq("user_id", user.id).order("created_at", { ascending: false })
      .then(({ data }) => setOrders((data as Order[]) ?? []));
  }, [user]);

  if (!ready || !user) return <main className="page"><p className="muted">Loading…</p></main>;

  return (
    <main className="page">
      <div className="page-head">
        <p className="hand eyebrow-hand">Hello</p>
        <h1 className="display-md">{profile?.full_name || "Your account"}</h1>
        <p className="muted">{[profile?.email ?? user.email, profile?.phone].filter(Boolean).join(", ")}</p>
        <div className="hero-cta">
          {admin && <Link className="clay-btn primary" href="/admin">Kitchen dashboard</Link>}
          <button className="clay-btn" onClick={async () => { await signOut(); router.replace("/"); }}>Sign out</button>
        </div>
      </div>

      <div className="account-grid">
        <section className="glass panel">
          <p className="eyebrow">Your details</p>
          {profile ? <DetailsForm key={profile.id} profile={profile} onSaved={refresh} /> : <p className="muted">Loading…</p>}
        </section>

        <section>
          <p className="eyebrow">Your orders</p>
          {orders.length === 0 ? <p className="muted">No orders yet. <Link className="link" href="/shop">Fill a box</Link></p> : (
            <div className="order-links">
              {orders.map((o) => (
                <Link key={o.code} href={`/orders/${o.code}`} className="order-link">
                  <strong>{o.code}</strong>
                  <span className="muted">{new Date(o.created_at).toLocaleDateString("en-IN", { dateStyle: "medium" })}, {inr(o.total)}</span>
                  <span className="status">{STATUS_LABEL[o.status]}</span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
