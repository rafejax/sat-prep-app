"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Logo from "@/components/Logo";
import { supabase } from "@/lib/supabase";

type Stage = "waiting" | "ready" | "done" | "error";

export default function ResetPasswordPage() {
  const [stage,    setStage]    = useState<Stage>("waiting");
  const [password, setPassword] = useState("");
  const [confirm,  setConfirm]  = useState("");
  const [saving,   setSaving]   = useState(false);
  const [error,    setError]    = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) { setStage("error"); return; }
    // Supabase parses the hash from the reset email link automatically
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setStage("ready");
    });
    return () => subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    if (password !== confirm) { setError("Passwords do not match."); return; }
    if (password.length < 8)  { setError("Password must be at least 8 characters."); return; }
    setSaving(true);
    setError(null);
    const { error: err } = await supabase.auth.updateUser({ password });
    if (err) {
      setError(err.message);
      setSaving(false);
    } else {
      setStage("done");
    }
  }

  return (
    <div className="s-wrap min-h-screen">
      <div className="pt-12"><Logo /></div>

      {stage === "waiting" && (
        <>
          <div className="s-spinner" />
          <p className="s-sub">Verifying your reset link…</p>
        </>
      )}

      {stage === "ready" && (
        <>
          <h1 className="s-title">New password</h1>
          <p className="s-sub">Choose a new password for your account.</p>
          <form onSubmit={handleSubmit}>
            <input type="password" placeholder="New password (min 8 characters)" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="s-field" required autoFocus />
            <input type="password" placeholder="Confirm new password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="s-field" required />
            {error && <p className="s-note" style={{ color: "var(--red)" }}>{error}</p>}
            <button type="submit" disabled={saving} className="s-btn">{saving ? "Saving…" : "Update Password"}</button>
          </form>
        </>
      )}

      {stage === "done" && (
        <>
          <h1 className="s-title">Password updated</h1>
          <p className="s-sub">You can now sign in with your new password.</p>
          <Link href="/" className="s-btn">Go to App</Link>
        </>
      )}

      {stage === "error" && (
        <>
          <p className="s-sub mt-8">This reset link is invalid or has expired.</p>
          <Link href="/" className="s-btn">Back to SATisfied</Link>
        </>
      )}
    </div>
  );
}
