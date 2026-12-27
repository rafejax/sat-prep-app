"use client";

import { useEffect, useRef, useState } from "react";
import { authHeader } from "@/lib/auth";

type Props = {
  playerName: string;
  score: number;
  maxScore: number;
  correctCount: number;
  date: string;
  mode: "PSAT" | "SAT";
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
  alreadySubmitted,
  onSubmitted,
  onViewLeaderboard,
  onReplay,
}: Props) {
  const [submitStatus, setSubmitStatus] = useState<"pending" | "done" | "duplicate" | "error">(
    alreadySubmitted ? "done" : "pending"
  );
  const submitted = useRef(false);
  // Remember how the screen was opened: the prop turns true as soon as this visit saves the score
  const [wasSubmitted] = useState(alreadySubmitted);

  useEffect(() => {
    if (alreadySubmitted || submitted.current) return;
    submitted.current = true;

    async function save() {
      const res = await fetch("/api/leaderboard", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(await authHeader()) },
        body: JSON.stringify({ player_name: playerName, score, mode }),
      });
      // 409 means today's score for this board is already on the leaderboard
      if (!res.ok && res.status !== 409) throw new Error("Save failed");
      setSubmitStatus(res.status === 409 ? "duplicate" : "done");
      onSubmitted();
    }
    // A failed save is not marked as submitted, so it is tried again on the next visit
    save().catch(() => setSubmitStatus("error"));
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
        {(submitStatus === "duplicate" || (submitStatus === "done" && wasSubmitted)) && "Score already submitted for today."}
        {submitStatus === "error" && "Could not save your score. Open this board again to retry."}
      </p>
      <div className="mt-6">
        <button onClick={onViewLeaderboard} className="s-btn">View Leaderboard</button>
        <button onClick={onReplay} className="s-btn s-btn-line">Replay Board</button>
      </div>
    </div>
  );
}
