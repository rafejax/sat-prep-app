"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { getSession, AuthUser } from "@/lib/auth";

export default function ProfilePage() {
  const [user,    setUser]    = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSession().then((u) => {
      setUser(u);
      setLoading(false);
    });
  }, []);

  return (
    <div className="s-wrap min-h-screen">
      <div className="s-bar"><Link href="/" className="s-back">‹ Home</Link></div>
      <h1 className="s-title">Profile</h1>
      <p className="s-sub">Your account information</p>

      {loading ? (
        <div className="s-spinner" />
      ) : !user ? (
        <>
          <p className="s-sub">Sign in to view your profile.</p>
          <Link href="/" className="s-btn">Go to App</Link>
        </>
      ) : (
        <>
          <section className="s-panel">
            <h2>Account</h2>
            <div>
              <dl>
                <dt>Display name (permanent)</dt>
                <dd>{user.displayName}</dd>
                <dt>Email (cannot be changed)</dt>
                <dd>{user.email}</dd>
              </dl>
            </div>
          </section>
          <Link href="/subscription" className="s-btn s-btn-line">Manage Subscription</Link>
          <p className="s-note">Need help? Call or text (424) 216-8055</p>
        </>
      )}
    </div>
  );
}
