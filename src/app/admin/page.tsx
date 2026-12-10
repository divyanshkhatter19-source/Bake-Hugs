"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { brand } from "@/lib/menu";
import { useRouter } from "next/navigation";
import { useUser, signOut } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";
import { STATUSES, STATUS_LABEL, type Order, type Status } from "@/lib/orders";
import { inr } from "@/lib/menu";

type Tab = "pending" | "past" | "all";
const DONE: Status[] = ["delivered", "cancelled"];
const isPending = (o: Order) => !DONE.includes(o.status);
const NEXT: Partial<Record<Status, Status>> = { requested: "confirmed", confirmed: "baking", baking: "packed", packed: "shipped", shipped: "delivered" };
const NEXT_LABEL: Partial<Record<Status, string>> = { requested: "Confirm", confirmed: "Start baking", baking: "Mark packed", packed: "Out for delivery", shipped: "Mark delivered" };

const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const dayDiff = (iso: string) => Math.round((new Date(iso + "T00:00:00").getTime() - today().getTime()) / 86400000);
const whenLabel = (iso: string) => {
  if (!iso) return "No date";
  const n = dayDiff(iso);
  if (n < 0) return `Overdue · ${fmt(iso)}`;
  if (n === 0) return "Today";
  if (n === 1) return "Tomorrow";
  return fmt(iso);
};
const fmt = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });

export default function Admin() {
  const router = useRouter();
  const { user, admin, ready, profile } = useUser();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [tab, setTab] = useState<Tab>("pending");
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { if (ready && !user) router.replace("/login?next=/admin"); }, [ready, user, router]);

  const load = useCallback(async () => {
    const { data, error } = await supabase()!.from("orders").select("*").order("created_at", { ascending: false }).limit(500);
    if (error) setErr(error.message);
    setOrders((data as Order[]) ?? []);
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (!admin) return;
    load();
    const sb = supabase()!;
    const ch = sb.channel("admin-orders").on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () => load()).subscribe();
    return () => { sb.removeChannel(ch); };
  }, [admin, load]);

  const pending = useMemo(
    () => orders.filter(isPending).sort((a, b) => (a.customer.date || "9").localeCompare(b.customer.date || "9") || a.created_at.localeCompare(b.created_at)),
    [orders]
  );
  const past = useMemo(() => orders.filter((o) => !isPending(o)), [orders]);

  const shown = useMemo(() => {
    const list = tab === "pending" ? pending : tab === "past" ? past : orders;
    const s = q.trim().toLowerCase();
    if (!s) return list;
    return list.filter((o) => [o.code, o.customer.name, o.customer.phone, o.customer.pin, o.region].some((v) => v?.toLowerCase().includes(s)));
  }, [tab, pending, past, orders, q]);

  const stats = useMemo(() => {
    const due = pending.filter((o) => o.customer.date && dayDiff(o.customer.date) <= 1).length;
    const newOnes = pending.filter((o) => o.status === "requested").length;
    const unpaid = orders.filter((o) => o.status !== "cancelled" && !o.paid).reduce((s, o) => s + o.total, 0);
    const m = new Date(); const monthKey = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, "0")}`;
    const month = orders.filter((o) => o.status !== "cancelled" && o.created_at.startsWith(monthKey)).reduce((s, o) => s + o.total, 0);
    return { due, newOnes, unpaid, month };
  }, [pending, orders]);

  const act = async (code: string, fn: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(code); setErr(null);
    const { error } = await fn();
    if (error) setErr(error.message);
    await load();
    setBusy(null);
  };
  const setStatus = (code: string, s: Status) => act(code, () => supabase()!.rpc("set_order_status", { p_code: code, p_status: s }));
  const setPaid = (code: string, paid: boolean) => act(code, () => supabase()!.from("orders").update({ paid }).eq("code", code));

  if (!ready || !user) return <main className="page"><p className="muted">Loading…</p></main>;
  if (!admin) return (
    <main className="page">
      <h1 className="display-md">Kitchen</h1>
      <p className="muted">This account ({profile?.email ?? user.email}) isn&apos;t an admin, so the kitchen is hidden. Sign in with {brand.email} to see orders.</p>
      <Link className="link" href="/account">Go to your account</Link>
    </main>
  );

  return (
    <main className="page admin">
      <div className="page-head">
        <p className="hand eyebrow-hand">Hello {profile?.full_name?.split(" ")[0] || "Rashi"}</p>
        <h1 className="display-md">Kitchen</h1>
        <div className="hero-cta">
          <Link className="clay-btn" href="/account">Your details</Link>
          <button className="clay-btn" onClick={async () => { await signOut(); router.replace("/"); }}>Sign out</button>
        </div>
      </div>

      <div className="admin-stats">
        <div className="glass stat"><span>{pending.length}</span>Pending orders</div>
        <div className="glass stat"><span>{stats.newOnes}</span>New, to confirm</div>
        <div className="glass stat"><span>{stats.due}</span>Due today or tomorrow</div>
        <div className="glass stat"><span>{inr(stats.month)}</span>Ordered this month</div>
        <div className="glass stat"><span>{inr(stats.unpaid)}</span>Not yet paid</div>
      </div>

      <div className="admin-bar">
        <div className="filters" role="tablist">
          {([["pending", `Pending (${pending.length})`], ["past", `Past (${past.length})`], ["all", `All (${orders.length})`]] as [Tab, string][]).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={"chip" + (tab === k ? " on" : " ghost")} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        <input className="admin-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, phone, order code, PIN" aria-label="Search orders" />
      </div>

      {err && <p className="form-err" role="alert">{err}</p>}
      {!loaded ? <p className="muted">Loading orders…</p> : shown.length === 0 ? (
        <div className="glass panel"><p className="muted">{q ? "No orders match that search." : tab === "pending" ? "No pending orders. Time for a cup of chai." : "No orders here yet."}</p></div>
      ) : (
        <div className="order-list">
          {shown.map((o) => {
            const tel = o.customer.phone?.replace(/[^\d+]/g, "");
            const wa = tel?.replace(/^\+/, "").replace(/^(?=\d{10}$)/, "91");
            const nxt = NEXT[o.status];
            const due = o.customer.date ? dayDiff(o.customer.date) : 99;
            return (
              <article key={o.code} className={`glass order-card st-${o.status}`} aria-busy={busy === o.code}>
                <header>
                  <div>
                    <strong className="oc-code">{o.code}</strong>
                    <span className="fine"> · placed {new Date(o.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                  </div>
                  <span className={`pill st-${o.status}`}>{STATUS_LABEL[o.status]}</span>
                </header>

                <div className={"oc-when" + (isPending(o) && due <= 0 ? " urgent" : isPending(o) && due === 1 ? " soon" : "")}>
                  Deliver: <strong>{whenLabel(o.customer.date)}</strong> <span className="fine">· {o.region}</span>
                </div>

                <div className="oc-who">
                  <div><strong>{o.customer.name}</strong></div>
                  {tel && <div className="oc-contact"><a className="link" href={`tel:${tel}`}>{o.customer.phone}</a>{wa && <a className="link" href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">WhatsApp</a>}</div>}
                  <div className="fine">{o.customer.address}, {o.customer.pin}</div>
                  {o.customer.note && <div className="oc-note">“{o.customer.note}”</div>}
                </div>

                <ul className="oc-items">
                  {o.items.map((l) => <li key={l.slug + l.variant}><span>{l.qty}× {l.name} <span className="fine">({l.variant})</span></span><span>{inr(l.price * l.qty)}</span></li>)}
                  <li className="oc-total"><span>Total</span><span>{inr(o.total)}</span></li>
                </ul>

                <footer>
                  <label className="oc-paid"><input type="checkbox" checked={o.paid} disabled={busy === o.code} onChange={(e) => setPaid(o.code, e.target.checked)} /> Paid</label>
                  <select value={o.status} disabled={busy === o.code} onChange={(e) => setStatus(o.code, e.target.value as Status)} aria-label="Status">
                    {[...STATUSES, "cancelled" as const].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                  </select>
                  {nxt && <button className="clay-btn primary" disabled={busy === o.code} onClick={() => setStatus(o.code, nxt)}>{NEXT_LABEL[o.status]}</button>}
                </footer>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
