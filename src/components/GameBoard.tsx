"use client";

import { useState } from "react";
import { Question, POINT_VALUES } from "@/data/questions";
import QuestionModal from "./QuestionModal";

type AnswerStatus = "correct" | "wrong";

type Props = {
  mode: "PSAT" | "SAT";
  mathQuestions: Question[];
  englishQuestions: Question[];
  score: number;
  answered: Record<string, AnswerStatus>;
  onAnswer: (id: string, status: AnswerStatus, earned: number) => void;
  onAllDone: () => void;
};

export default function GameBoard({
  mode,
  mathQuestions,
  englishQuestions,
  score,
  answered,
  onAnswer,
  onAllDone,
}: Props) {
  const [active, setActive] = useState<Question | null>(null);

  const allQuestions = [...mathQuestions, ...englishQuestions];
  const totalAnswered = Object.keys(answered).length;
  const totalQuestions = allQuestions.length;

  function handleCellClick(q: Question) {
    if (answered[q.id]) return;
    setActive(q);
  }

  function handleClose(earned: number) {
    if (!active) return;
    const status: AnswerStatus = earned > 0 ? "correct" : "wrong";
    onAnswer(active.id, status, earned);
    setActive(null);
    if (totalAnswered + 1 >= totalQuestions) {
      setTimeout(onAllDone, 100);
    }
  }

  const getQuestionByPoints = (questions: Question[], pts: number) =>
    questions.find((q) => q.points === pts);

  return (
    <div className="w-full">
      <div className="s-score">
        <b>{score.toLocaleString()}</b>
        {mode} points today
      </div>

      <div className="s-board">
        <h2>Math</h2>
        <h2>English</h2>
        {POINT_VALUES.flatMap((pts) =>
          [mathQuestions, englishQuestions].map((questions, column) => {
            const q = getQuestionByPoints(questions, pts);
            if (!q) return <span key={`${column}-${pts}`} />;
            const status = answered[q.id];
            return (
              <button key={q.id} disabled={!!status} onClick={() => handleCellClick(q)} className="s-tile">
                {status === "correct" ? `+${pts}` : status === "wrong" ? "Missed" : pts}
              </button>
            );
          })
        )}
      </div>

      {active && <QuestionModal question={active} onClose={handleClose} />}
    </div>
  );
}
