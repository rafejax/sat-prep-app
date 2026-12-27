"use client";

import { useState } from "react";
import { signIn, signUp, forgotPassword, AuthUser } from "@/lib/auth";
import Logo from "@/components/Logo";

type Tab = "signin" | "signup";
type Screen = "auth" | "forgot";

type Props = {
  onSuccess: (user: AuthUser) => void;
  onGuest: () => void;
  onClose: () => void;
};

export default function AuthModal({ onSuccess, onGuest, onClose }: Props) {
  const [screen,      setScreen]      = useState<Screen>("auth");
  const [tab,         setTab]         = useState<Tab>("signin");
  const [email,       setEmail]       = useState("");
  const [password,    setPassword]    = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState<string | null>(null);
  const [confirmMsg,  setConfirmMsg]  = useState<string | null>(null);
  const [resetSent,   setResetSent]   = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === "signup") {
        if (!displayName.trim()) { setError("Display name is required."); setLoading(false); return; }
        const data = await signUp(email.trim(), password, displayName.trim());
        if (data.user && !data.session) {
          setConfirmMsg("Check your inbox and click the confirmation link, then sign in.");
          setTab("signin");
        } else if (data.session?.user) {
          onSuccess({
            id: data.session.user.id,
            email: data.session.user.email ?? "",
            displayName: displayName.trim(),
          });
        }
      } else {
        const data = await signIn(email.trim(), password);
        const user = data.session?.user;
        if (user) {
          onSuccess({
            id: user.id,
            email: user.email ?? "",
            displayName: user.user_metadata?.display_name ?? user.email ?? "Player",
          });
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const redirectTo = `${window.location.origin}/reset-password`;
      await forgotPassword(email.trim(), redirectTo);
      setResetSent(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  if (screen === "forgot") {
    return (
      <div className="s-overlay" role="dialog" aria-modal="true">
        <div className="s-wrap">
          <div className="s-bar">
            <button onClick={() => { setScreen("auth"); setError(null); setResetSent(false); }} className="s-back">‹ Sign In</button>
          </div>
          <h1 className="s-title">Reset password</h1>
          {resetSent ? (
            <p className="s-message mt-4" style={{ borderColor: "var(--green)" }}>
              Check your inbox for a password reset link. It may take a minute to arrive.
            </p>
          ) : (
            <form onSubmit={handleForgotPassword}>
              <p className="s-sub">We&apos;ll email you a link to set a new one.</p>
              <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="s-field" required autoFocus />
              {error && <p className="s-note" style={{ color: "var(--red)" }}>{error}</p>}
              <button type="submit" disabled={loading} className="s-btn">{loading ? "Sending…" : "Send Reset Link"}</button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="s-overlay" role="dialog" aria-modal="true">
      <div className="s-wrap">
        <div className="s-bar">
          <button onClick={onClose} className="s-back">‹ Back</button>
        </div>
        <Logo />
        <div className="s-seg mt-8">
          {(["signin", "signup"] as Tab[]).map((t) => (
            <button key={t} onClick={() => { setTab(t); setError(null); setConfirmMsg(null); }} className={tab === t ? "on" : ""}>
              {t === "signin" ? "Sign In" : "Sign Up"}
            </button>
          ))}
        </div>

        {confirmMsg && <p className="s-message" style={{ borderColor: "var(--green)" }}>{confirmMsg}</p>}

        <form onSubmit={handleSubmit}>
          {tab === "signup" && (
            <input type="text" placeholder="Display name (shown on leaderboard)" maxLength={32} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="s-field" required />
          )}
          <input type="email" placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} className="s-field" required />
          <input type="password" placeholder="Password (min 8 characters)" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="s-field" required />

          {tab === "signin" && (
            <p className="text-right">
              <button type="button" onClick={() => { setScreen("forgot"); setError(null); }} className="cursor-pointer text-xs" style={{ color: "var(--sky)" }}>
                Forgot password?
              </button>
            </p>
          )}

          {error && <p className="s-note" style={{ color: "var(--red)" }}>{error}</p>}

          <button type="submit" disabled={loading} className="s-btn">
            {loading ? "Please wait…" : tab === "signin" ? "Sign In" : "Create Account"}
          </button>
        </form>

        <button onClick={onGuest} className="s-btn s-btn-line">Continue as Guest</button>

        <p className="s-note">
          By signing up you agree to our{" "}
          <a href="/terms" target="_blank">Terms</a> and{" "}
          <a href="/privacy" target="_blank">Privacy Policy</a>. Passwords are hashed and never stored in plain text.
        </p>
      </div>
    </div>
  );
}
