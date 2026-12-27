"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getSession, AuthUser } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

type SubStatus = "active" | "trialing" | "canceled" | "inactive" | null;

export default function SubscriptionPage() {
  const [user,        setUser]        = useState<AuthUser | null>(null);
  const [status,      setStatus]      = useState<SubStatus>(null);
  const [freeAccess,  setFreeAccess]  = useState(false);
  const [endDate,     setEndDate]     = useState<string | null>(null);
  const [loading,     setLoading]     = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message,     setMessage]     = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("success"))  setMessage("🎉 Subscription activated! Welcome to SATisfied Premium.");
    if (params.get("canceled")) setMessage("Checkout canceled — you have not been charged.");

    getSession().then(async (u) => {
      setUser(u);
      if (u && supabase) {
        const { data } = await supabase
          .from("profiles")
          .select("subscription_status, subscription_end_at, free_access")
          .eq("id", u.id)
          .single();
        setStatus((data?.subscription_status ?? "inactive") as SubStatus);
        setFreeAccess(data?.free_access === true);
        if (data?.subscription_end_at) {
          setEndDate(new Date(data.subscription_end_at).toLocaleDateString());
        }
      }
      setLoading(false);
    });
  }, []);

  async function handleSubscribe() {
    if (!user) return;
    setActionLoading(true);
    try {
      const res  = await fetch("/api/stripe/checkout", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id, email: user.email, displayName: user.displayName }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else setMessage(data.error ?? "Could not start checkout.");
    } catch {
      setMessage("Network error. Please try again.");
    }
    setActionLoading(false);
  }

  async function handleManage() {
    if (!user) return;
    setActionLoading(true);
    try {
      const res  = await fetch("/api/stripe/portal", {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.id }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else setMessage(data.error ?? "Could not open portal.");
    } catch {
      setMessage("Network error. Please try again.");
    }
    setActionLoading(false);
  }

  const isActive = freeAccess || status === "active" || status === "trialing";

  const statusLabel: Record<NonNullable<SubStatus>, string> = {
    active:   "Active",
    trialing: "Free trial",
    canceled: "Canceled",
    inactive: "Inactive",
  };

  return (
    <div className="s-wrap min-h-screen">
      <div className="s-bar"><Link href="/" className="s-back">‹ Home</Link></div>
      <h1 className="s-title">Subscription</h1>
      <p className="s-sub">Manage your SATisfied Premium plan</p>

      {message && <p className="s-message">{message}</p>}

      {loading ? (
        <div className="s-spinner" />
      ) : !user ? (
        <>
          <p className="s-sub">Sign in to manage your subscription.</p>
          <Link href="/" className="s-btn">Go to App</Link>
        </>
      ) : (
        <>
          <section className="s-panel">
            <h2>{isActive ? "SATisfied Premium" : "No active plan"}</h2>
            <div>
              <dl>
                {(freeAccess || status) && (
                  <>
                    <dt>Status</dt>
                    <dd style={{ color: "var(--gold)" }}>{freeAccess ? "Admin" : statusLabel[status!]}</dd>
                  </>
                )}
                {endDate && !freeAccess && (
                  <>
                    <dt>{status === "canceled" ? "Access until" : "Renews"}</dt>
                    <dd>{endDate}</dd>
                  </>
                )}
                {!isActive && (
                  <>
                    <dt>Price</dt>
                    <dd>$1.99 per month, after a 7-day free trial. Cancel anytime.</dd>
                  </>
                )}
                <dt>Includes</dt>
                <dd>
                  PSAT and SAT daily boards<br />
                  Weekly and all-time leaderboard<br />
                  New questions every day
                </dd>
              </dl>
            </div>
          </section>

          {freeAccess ? null : isActive ? (
            <button onClick={handleManage} disabled={actionLoading} className="s-btn s-btn-line">
              {actionLoading ? "Loading…" : "Manage Billing / Cancel"}
            </button>
          ) : (
            <button onClick={handleSubscribe} disabled={actionLoading} className="s-btn s-btn-gold">
              {actionLoading ? "Loading…" : "Start 7-Day Free Trial"}
            </button>
          )}

          <p className="s-note">
            Payments processed securely by Stripe. We never store your card details.{" "}
            <Link href="/terms">Terms</Link>{" · "}<Link href="/privacy">Privacy</Link>
          </p>
        </>
      )}
    </div>
  );
}
