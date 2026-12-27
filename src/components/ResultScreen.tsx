"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  playerName: string;
  score: number;
  maxScore: number;
  correctCount: number;
  date: string;
  mode: "PSAT" | "SAT";
  userId?: string;
  alreadySubmitted: boolean;
  onSubmitted: () => void;
  onViewLeaderboard: () => void;
  onReplay: () => void;
};

export default function ResultScreen({
  playerName,
  score,
  maxScore,
  correctCount,
  date,
  mode,
  userId,
  alreadySubmitted,
  onSubmitted,
  onViewLeaderboard,
  onReplay,
}: Props) {
  const [submitStatus, setSubmitStatus] = useState<"pending" | "done" | "error">(
    alreadySubmitted ? "done" : "pending"
  );
  const submitted = useRef(false);
  // Remember how the screen was opened: the prop turns true as soon as this visit saves the score
  const [wasSubmitted] = useState(alreadySubmitted);

  useEffect(() => {
    if (alreadySubmitted || submitted.current) return;
    submitted.current = true;

    fetch("/api/leaderboard", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ player_name: playerName, score, mode, user_id: userId ?? null }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Save failed");
        setSubmitStatus("done");
        onSubmitted();
      })
      .catch(() => {
        setSubmitStatus("error");
        onSubmitted();
      });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="s-wrap text-center">
      <h1 className="s-title" style={{ paddingTop: 56 }}>Board complete</h1>
      <p className="s-sub">{mode} · {date}</p>
      <p className="text-7xl font-bold leading-tight tracking-tighter" style={{ color: "var(--gold)" }}>
        {score.toLocaleString()}
      </p>
      <p className="s-sub">out of {maxScore.toLocaleString()} points</p>
      <div className="s-track" style={{ color: "var(--gold)" }} aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <i key={i} className={i < correctCount ? "on" : ""} />)}
      </div>
      <p className="s-note">{correctCount} of 10 correct</p>
      <p className="s-note">
        {submitStatus === "pending" && "Saving score…"}
        {submitStatus === "done" && !wasSubmitted && "Score added to your leaderboard total."}
        {submitStatus === "done" && wasSubmitted && "Score already submitted for today."}
        {submitStatus === "error" && "Could not save score (check connection)."}
      </p>
      <div className="mt-6">
        <button onClick={onViewLeaderboard} className="s-btn">View Leaderboard</button>
        <button onClick={onReplay} className="s-btn s-btn-line">Replay Board</button>
      </div>
    </div>
  );
}
