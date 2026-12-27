"use client";

import { useEffect, useState } from "react";
import { LeaderboardEntry } from "@/lib/supabase";

function Board({
  title,
  period,
  mode,
}: {
  title: string;
  period: "weekly" | "alltime";
  mode: "PSAT" | "SAT";
}) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/leaderboard?period=${period}&mode=${mode}`)
      .then((r) => r.json())
      .then((data) => {
        setEntries(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [period, mode]);

  return (
    <section className="s-panel">
      <h2>{title}</h2>
      {loading ? (
        <p className="s-empty">Loading…</p>
      ) : entries.length === 0 ? (
        <p className="s-empty">No scores yet</p>
      ) : (
        <ol>
          {entries.slice(0, 10).map((entry, i) => (
            <li key={entry.id ?? i}>
              <i>{i + 1}</i>
              <span>{entry.player_name}</span>
              <b>{entry.score.toLocaleString()}</b>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function Leaderboard() {
  const [activeMode, setActiveMode] = useState<"PSAT" | "SAT">("PSAT");

  return (
    <div className="s-wrap-wide">
      <h1 className="s-title" style={{ paddingTop: 48, paddingBottom: 20 }}>Leaderboard</h1>
      <div className="s-seg mx-auto max-w-sm">
        {(["PSAT", "SAT"] as const).map((m) => (
          <button key={m} onClick={() => setActiveMode(m)} className={activeMode === m ? "on" : ""}>
            {m}
          </button>
        ))}
      </div>
      <div className="s-ranks">
        <Board title="This Week" period="weekly" mode={activeMode} />
        <Board title="All Time" period="alltime" mode={activeMode} />
      </div>
      <p className="s-note">Weekly totals reset Monday at midnight ET.</p>
    </div>
  );
}
