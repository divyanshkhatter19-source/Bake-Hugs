"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useUser, signInWithGoogle } from "@/lib/useUser";
import { supabase } from "@/lib/supabase";
import { STATUSES, STATUS_LABEL, type Order, type Status } from "@/lib/orders";
import { inr } from "@/lib/menu";

export default function Admin() {
  const { user, admin } = useUser();
  const [orders, setOrders] = useState<Order[]>([]);
  const [filter, setFilter] = useState<"open" | "all">("open");

  const load = useCallback(async () => {
    const { data } = await supabase()!.from("orders").select("*").order("created_at", { ascending: false }).limit(200);
    setOrders((data as Order[]) ?? []);
  }, []);

  useEffect(() => {
    if (!admin) return;
    load();
    const ch = supabase()!.channel("orders").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, load).subscribe();
    return () => { supabase()!.removeChannel(ch); };
  }, [admin, load]);

  if (!user) return <main className="page"><h1 className="display-md">Kitchen</h1><button className="clay-btn primary" onClick={() => signInWithGoogle("/admin")}>Sign in with Google</button></main>;
  if (!admin) return <main className="page"><h1 className="display-md">Kitchen</h1><p className="muted">This account isn't an admin. See supabase/schema.sql (last line) to grant access.</p><Link className="link" href="/">Home</Link></main>;

  const setStatus = async (code: string, s: Status) => { await supabase()!.rpc("set_order_status", { p_code: code, p_status: s }); load(); };
  const setPaid = async (code: string, paid: boolean) => { await supabase()!.from("orders").update({ paid }).eq("code", code); load(); };
  const shown = orders.filter((o) => filter === "all" || !["delivered", "cancelled"].includes(o.status));

  return (
    <main className="page">
      <div className="page-head">
        <p className="hand eyebrow-hand">today's bakes</p>
        <h1 className="display-md">Kitchen dashboard</h1>
        <div className="filters">
          <button className={"chip" + (filter === "open" ? " on" : "")} onClick={() => setFilter("open")}>Open ({orders.filter((o) => !["delivered", "cancelled"].includes(o.status)).length})</button>
          <button className={"chip" + (filter === "all" ? " on" : "")} onClick={() => setFilter("all")}>All</button>
        </div>
      </div>
      <div className="glass panel" style={{ overflowX: "auto" }}>
        <table className="table">
          <thead><tr><th>Order</th><th>Customer</th><th>Items</th><th>Total</th><th>Deliver</th><th>Status</th><th>Paid</th></tr></thead>
          <tbody>
            {shown.map((o) => (
              <tr key={o.code}>
                <td><Link className="link" href={`/orders/${o.code}`}>{o.code}</Link><div className="fine">{new Date(o.created_at).toLocaleDateString("en-IN")}</div></td>
                <td>{o.customer.name}<div className="fine">{o.customer.phone}<br />{o.customer.address}, {o.customer.pin}</div>{o.customer.note && <div className="fine">“{o.customer.note}”</div>}</td>
                <td>{o.items.map((l) => <div key={l.slug + l.variant}>{l.qty}× {l.name} <span className="fine">({l.variant})</span></div>)}</td>
                <td>{inr(o.total)}</td>
                <td>{o.customer.date}<div className="fine">{o.region}</div></td>
                <td>
                  <select value={o.status} onChange={(e) => setStatus(o.code, e.target.value as Status)}>
                    {[...STATUSES, "cancelled" as const].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </select>
                </td>
                <td><input type="checkbox" checked={o.paid} onChange={(e) => setPaid(o.code, e.target.checked)} aria-label="Paid" /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="muted">No orders here.</p>}
      </div>
    </main>
  );
}
