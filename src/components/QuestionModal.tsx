"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Question } from "@/data/questions";
import { useTimerSound, useCorrectSound, useWrongSound } from "@/hooks/useAudio";

type Props = {
  question: Question;
  onClose: (earned: number) => void;
};

export default function QuestionModal({ question, onClose }: Props) {
  const [timeLeft, setTimeLeft] = useState(60);
  const [selected, setSelected] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const playTimer   = useTimerSound();
  const playCorrect = useCorrectSound();
  const playWrong   = useWrongSound();
  const soundPlayed = useRef(false);

  const submit = useCallback(
    (choice: string | null) => {
      if (locked) return;
      setLocked(true);
      setRevealed(true);
      setSelected(choice);
    },
    [locked]
  );

  // Countdown
  useEffect(() => {
    if (locked) return;
    if (timeLeft <= 0) { submit(null); return; }
    const id = setTimeout(() => setTimeLeft((t) => t - 1), 1000);
    return () => clearTimeout(id);
  }, [timeLeft, locked, submit]);

  // Sounds
  useEffect(() => {
    if (!revealed || soundPlayed.current) return;
    soundPlayed.current = true;
    if (selected === null) playTimer();
    else if (selected === question.answer) playCorrect();
    else playWrong();
  }, [revealed, selected, question.answer, playTimer, playCorrect, playWrong]);

  const correct = selected === question.answer;
  const earned  = revealed ? (correct ? question.points : 0) : 0;

  const timerColor = timeLeft > 30 ? "var(--green)" : timeLeft > 15 ? "var(--gold)" : "var(--red)";

  return (
    <div className="s-overlay" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
      <div className="s-wrap" style={{ maxWidth: "34rem" }}>
        <div className="flex items-center justify-between pb-3 pt-7 font-bold">
          <span>
            {question.category} <span style={{ color: "var(--gold)" }}>· {question.points} points</span>
          </span>
          <span className="text-3xl tabular-nums" style={{ color: timerColor }}>{timeLeft}</span>
        </div>
        <div className="s-timer">
          <i style={{ width: `${(timeLeft / 60) * 100}%`, background: timerColor }} />
        </div>

        <p className="mb-5 whitespace-pre-wrap text-[17px] leading-relaxed">{question.question}</p>

        {question.choices.map((choice, i) => {
          const state = !revealed ? "" : choice === question.answer ? "ok" : choice === selected ? "no" : "";
          return (
            <button key={choice} disabled={locked} onClick={() => submit(choice)} className={`s-choice ${state}`}>
              <b>{["A", "B", "C", "D"][i]}</b>
              <span>{choice}</span>
            </button>
          );
        })}

        {revealed && (
          <>
            <div className="mt-4 border-t pt-4 text-sm leading-relaxed" style={{ borderColor: "var(--line)", color: "var(--soft)" }}>
              <p className="mb-1 font-bold" style={{ color: correct ? "var(--green)" : selected ? "var(--red)" : "var(--gold)" }}>
                {correct ? "Correct" : selected ? "Incorrect" : "Time's up"} · {correct ? `+${question.points}` : "0"} points
              </p>
              <p>{question.explanation}</p>
            </div>
            <button onClick={() => onClose(earned)} className="s-btn">Continue</button>
          </>
        )}
      </div>
    </div>
  );
}
