"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { getDailyQuestions, POINT_VALUES } from "@/data/questions";
import GameBoard from "@/components/GameBoard";
import Leaderboard from "@/components/Leaderboard";
import ResultScreen from "@/components/ResultScreen";
import AuthModal from "@/components/AuthModal";
import AudioControls from "@/components/AudioControls";
import FAQ from "@/components/FAQ";
import Logo from "@/components/Logo";
import { loadSave, writeSave, GameSave } from "@/lib/storage";
import { AuthUser, getSession, signOut, onAuthChange } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

type Section  = "home" | "psat" | "sat" | "leaderboard" | "faq";
type GamePhase = "name-entry" | "playing" | "result";
type AnswerStatus = "correct" | "wrong";

const MAX_SCORE = POINT_VALUES.reduce((s, p) => s + p, 0) * 2; // 6000
const longDate = () =>
  new Date().toLocaleDateString("en-US", { timeZone: "America/New_York", weekday: "long", month: "long", day: "numeric", year: "numeric" });
const TODAY = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

// ── Name entry ─────────────────────────────────────────────────────────────────
function NameEntry({
  mode, savedName, onStart, onBack,
}: {
  mode: "PSAT" | "SAT"; savedName: string;
  onStart: (name: string) => void; onBack: () => void;
}) {
  const [name, setName] = useState(savedName);
  return (
    <div className="s-wrap text-center">
      <div className="s-bar"><button onClick={onBack} className="s-back">‹ Home</button></div>
      <h1 className="s-title">{mode} board</h1>
      <p className="s-sub">10 questions · 60 seconds each · up to 6,000 points</p>
      <form onSubmit={(e) => { e.preventDefault(); const t = name.trim(); if (t) onStart(t.slice(0, 32)); }}>
        <input autoFocus type="text" maxLength={32} placeholder="Enter your display name…" value={name} onChange={(e) => setName(e.target.value)} className="s-field text-center" />
        <button type="submit" disabled={!name.trim()} className="s-btn">{savedName ? "Resume Game" : "Start Game"}</button>
      </form>
    </div>
  );
}

// ── Home ───────────────────────────────────────────────────────────────────────
function BoardCard({ mode, color, save, onClick }: {
  mode: "PSAT" | "SAT"; color: string; save: GameSave | null; onClick: () => void;
}) {
  const done = save ? (save.completed ? 10 : Object.keys(save.answered).length) : 0;
  const status = save?.completed
    ? `Done for today · ${save.score.toLocaleString()} points`
    : done > 0
      ? `${done} of 10 answered today`
      : "10 new questions are ready";
  return (
    <button onClick={onClick} className="s-card" style={{ color }}>
      <strong>{mode}</strong>
      <small>{status}</small>
      <span className="s-track" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < done ? "on" : ""} />)}
      </span>
    </button>
  );
}

function HomeSection({
  onNavigate, user, onShowAuth, onSignOut,
}: {
  onNavigate: (s: Section) => void;
  user: AuthUser | null;
  onShowAuth: () => void;
  onSignOut: () => void;
}) {
  const [psatSave, setPsatSave] = useState<GameSave | null>(null);
  const [satSave,  setSatSave]  = useState<GameSave | null>(null);
  const [date,     setDate]     = useState("");
  const [standing, setStanding] = useState<{ rank: number | null; points: number } | null>(null);

  useEffect(() => {
    setPsatSave(loadSave("PSAT", user?.id));
    setSatSave(loadSave("SAT", user?.id));
    setDate(longDate());
  }, [user?.id]);

  useEffect(() => {
    setStanding(null);
    if (!user?.id) return;
    let current = true;
    fetch(`/api/leaderboard?period=weekly&userId=${encodeURIComponent(user.id)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => { if (current && data) setStanding(data); })
      .catch(() => {});
    return () => { current = false; };
  }, [user?.id]);

  return (
    <div className="s-wrap text-center">
      <div className="s-bar">
        <span>{user ? user.displayName : "Playing as guest"}</span>
      </div>
      <Logo />
      {standing && (
        <p className="mt-3 text-lg font-bold" style={{ color: "var(--gold)" }}>
          {standing.rank ? <>Your rank this week: <span className="text-white">#{standing.rank}</span></> : "Finish a board to get ranked"}
        </p>
      )}
      <p className="mt-1 min-h-5 text-[13px]">{date}</p>

      <BoardCard mode="SAT"  color="var(--gold)" save={satSave}  onClick={() => onNavigate("sat")} />
      <BoardCard mode="PSAT" color="var(--sky)"  save={psatSave} onClick={() => onNavigate("psat")} />
      <button onClick={() => onNavigate("leaderboard")} className="s-card" style={{ color: "var(--lav)" }}>
        <strong>Leaderboard</strong>
        <small>{standing?.rank ? `${standing.points.toLocaleString()} points this week` : "Weekly and all-time rankings"}</small>
      </button>

      {user ? (
        <p className="s-note">
          <a href="/profile">Profile</a> · <a href="/subscription">Manage plan</a> · <button onClick={onSignOut}>Sign out</button>
        </p>
      ) : (
        <button onClick={onShowAuth} className="s-btn mt-4">Sign in / Sign up</button>
      )}
    </div>
  );
}

// ── Game section ───────────────────────────────────────────────────────────────
function GameSection({ mode, user, subscribed, trialUsed, paymentDue, onBack, onGoLeaderboard, onShowAuth }: {
  mode: "PSAT" | "SAT";
  user: AuthUser | null;
  subscribed: boolean;
  trialUsed: boolean;
  paymentDue: boolean;
  onBack: () => void;
  onGoLeaderboard: () => void;
  onShowAuth: () => void;
}) {
  // Include TODAY so questions refresh automatically if the date changes while the app is open
  const { math, english } = useMemo(() => getDailyQuestions(mode), [mode, TODAY]);

  const [playerName, setPlayerName]   = useState("");
  const [score, setScore]             = useState(0);
  const [answered, setAnswered]       = useState<Record<string, AnswerStatus>>({});
  const [submitted, setSubmitted]     = useState(false);
  const [phase, setPhase]             = useState<GamePhase>("name-entry");
  const [mounted, setMounted]         = useState(false);

  useEffect(() => {
    // Reset state when user switches accounts
    setPlayerName("");
    setScore(0);
    setAnswered({});
    setSubmitted(false);
    setPhase("name-entry");

    const save = loadSave(mode, user?.id);
    if (save) {
      setPlayerName(save.playerName);
      setScore(save.score);
      setAnswered(save.answered);
      setSubmitted(save.submittedToLeaderboard);
      if (save.completed) setPhase("result");
      else setPhase("playing");
    } else if (user) {
      // Logged-in users skip name entry — always play under their display name
      const name = user.displayName;
      setPlayerName(name);
      setPhase("playing");
      writeSave({ date: TODAY, mode, playerName: name, score: 0, answered: {}, completed: false, submittedToLeaderboard: false }, user.id);
    }
    setMounted(true);
  }, [mode, user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const persist = useCallback(
    (overrides: Partial<Omit<GameSave, "date" | "mode">>) => {
      writeSave({
        date: TODAY, mode,
        playerName: overrides.playerName ?? playerName,
        score: overrides.score ?? score,
        answered: overrides.answered ?? answered,
        completed: overrides.completed ?? (phase === "result"),
        submittedToLeaderboard: overrides.submittedToLeaderboard ?? submitted,
      }, user?.id);
    },
    [mode, playerName, score, answered, phase, submitted, user?.id]
  );

  const firstPersist = useRef(true);
  useEffect(() => {
    if (!mounted) return;
    if (firstPersist.current) { firstPersist.current = false; return; }
    if (!playerName) return;
    persist({});
  }, [mounted, playerName, score, answered, phase, submitted]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleStart(name: string) {
    setPlayerName(name);
    setPhase("playing");
    persist({ playerName: name });
  }

  function handleAnswer(id: string, status: AnswerStatus, earned: number) {
    const newAnswered = { ...answered, [id]: status };
    const newScore    = score + earned;
    setAnswered(newAnswered);
    setScore(newScore);
    persist({ answered: newAnswered, score: newScore });
  }

  function handleAllDone() {
    setPhase("result");
    persist({ completed: true });
  }

  function handleSubmitted() {
    setSubmitted(true);
    persist({ submittedToLeaderboard: true });
  }

  function handleReplay() {
    setAnswered({});
    setScore(0);
    setPhase("playing");
    persist({ answered: {}, score: 0, completed: false, submittedToLeaderboard: true });
  }

  if (!mounted) {
    return <div className="s-spinner" />;
  }

  if (!subscribed && paymentDue) {
    return (
      <div className="s-wrap text-center">
        <div className="s-bar"><button onClick={onBack} className="s-back">‹ Home</button></div>
        <h1 className="s-title">{mode} board</h1>
        <p className="s-sub">Your subscription is not paid up. Fix your payment to keep playing.</p>
        <a href="/subscription" className="s-btn s-btn-gold">Update payment method</a>
      </div>
    );
  }

  if (!subscribed) {
    return (
      <div className="s-wrap text-center">
        <div className="s-bar"><button onClick={onBack} className="s-back">‹ Home</button></div>
        <h1 className="s-title">{mode} board</h1>
        <p className="s-sub">Practice boards need an active SATisfied subscription.</p>
        <div className="s-card cursor-default py-7 text-center" style={{ color: "var(--gold)" }}>
          <strong style={{ fontSize: 52 }}>$1.99</strong>
          <small>per month</small>
        </div>
        <p className="s-sub mt-4">{trialUsed ? "Cancel anytime" : "7-day free trial · Cancel anytime"}</p>
        <button onClick={() => user ? window.location.assign("/subscription") : onShowAuth()} className="s-btn s-btn-gold">
          {!user ? "Sign In to Subscribe" : trialUsed ? "Subscribe" : "Start Free Trial"}
        </button>
      </div>
    );
  }

  if (phase === "name-entry") {
    return <NameEntry mode={mode} savedName={playerName} onStart={handleStart} onBack={onBack} />;
  }

  if (phase === "result") {
    return (
      <ResultScreen
        playerName={playerName} score={score} maxScore={MAX_SCORE}
        correctCount={Object.values(answered).filter((a) => a === "correct").length}
        date={longDate()}
        mode={mode} alreadySubmitted={submitted}
        onSubmitted={handleSubmitted}
        onViewLeaderboard={onGoLeaderboard}
        onReplay={handleReplay}
      />
    );
  }

  return (
    <div className="s-wrap">
      <div className="s-bar">
        <button onClick={onBack} className="s-back">‹ Home</button>
        <span className="text-white">{longDate()}</span>
      </div>
      <GameBoard
        mode={mode}
        mathQuestions={math} englishQuestions={english}
        score={score} answered={answered}
        onAnswer={handleAnswer} onAllDone={handleAllDone}
      />
    </div>
  );
}

// ── Nav items ──────────────────────────────────────────────────────────────────
const NAV_ITEMS: { id: Section; label: string; icon: string }[] = [
  { id: "home",        label: "Home",  icon: "M3 11 12 3l9 8M5 10v11h5v-6h4v6h5V10" },
  // open book
  { id: "psat",        label: "PSAT",  icon: "M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14" },
  // book stack
  { id: "sat",         label: "SAT",   icon: "M4 4h13v4H4zM7 10h14v4H7zM3 16h15v4H3z" },
  // trophy
  { id: "leaderboard", label: "Ranks", icon: "M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v1a4 4 0 0 0 4 4M17 5h4v1a4 4 0 0 1-4 4M12 14v4M8 21h8M9 21v-3h6v3" },
  { id: "faq",         label: "FAQ",   icon: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" },
];

// ── Root ───────────────────────────────────────────────────────────────────────
export default function App() {
  const [section,    setSection]    = useState<Section>("home");
  const [user,       setUser]       = useState<AuthUser | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [showAuth,   setShowAuth]   = useState(false);
  const [trialUsed,  setTrialUsed]  = useState(false);
  const [paymentDue, setPaymentDue] = useState(false);

  async function checkAccess(u: AuthUser) {
    if (!supabase) { setSubscribed(true); return; }
    const { data } = await supabase
      .from("profiles")
      .select("subscription_status, free_access")
      .eq("id", u.id)
      .single();
    const st = data?.subscription_status;
    // Any status other than "inactive" means this account has had a subscription before
    setTrialUsed(!!st && st !== "inactive");
    setPaymentDue(data?.free_access !== true && (st === "past_due" || st === "unpaid" || st === "paused"));
    setSubscribed(data?.free_access === true || st === "active" || st === "trialing");
  }

  // Load auth session and subscription status on mount
  useEffect(() => {
    async function loadAuth() {
      const u = await getSession();
      setUser(u);
      if (u) await checkAccess(u);
      else if (!supabase) setSubscribed(true);
    }
    loadAuth();
    return onAuthChange(async (u) => {
      setUser(u);
      if (!u) { setSubscribed(false); setTrialUsed(false); setPaymentDue(false); return; }
      await checkAccess(u);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative flex min-h-screen flex-col">
      <AudioControls />

      {/* Auth modal */}
      {showAuth && (
        <AuthModal
          onSuccess={(u) => { setUser(u); setShowAuth(false); }}
          onGuest={() => setShowAuth(false)}
          onClose={() => setShowAuth(false)}
        />
      )}

      {/* Content */}
      <main className="flex-1">
        {section === "home" && (
          <HomeSection
            onNavigate={setSection} user={user}
            onShowAuth={() => setShowAuth(true)}
            onSignOut={() => { signOut(); setUser(null); }}
          />
        )}
        {section === "psat" && (
          <GameSection key="psat" mode="PSAT" user={user} subscribed={subscribed} trialUsed={trialUsed} paymentDue={paymentDue}
            onBack={() => setSection("home")} onGoLeaderboard={() => setSection("leaderboard")}
            onShowAuth={() => setShowAuth(true)} />
        )}
        {section === "sat" && (
          <GameSection key="sat" mode="SAT" user={user} subscribed={subscribed} trialUsed={trialUsed} paymentDue={paymentDue}
            onBack={() => setSection("home")} onGoLeaderboard={() => setSection("leaderboard")}
            onShowAuth={() => setShowAuth(true)} />
        )}
        {section === "leaderboard" && <Leaderboard />}
        {section === "faq" && <FAQ />}
      </main>

      {/* Bottom nav */}
      <nav className="s-tabs">
        <div>
          {NAV_ITEMS.map((item) => (
            <button key={item.id} onClick={() => setSection(item.id)} className={section === item.id ? "on" : ""}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={item.icon} /></svg>
              {item.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
