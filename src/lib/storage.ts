export type GameSave = {
  date: string; // YYYY-MM-DD
  mode: "PSAT" | "SAT";
  playerName: string;
  score: number;
  answered: Record<string, "correct" | "wrong">;
  completed: boolean;
  submittedToLeaderboard: boolean;
};

const key = (mode: "PSAT" | "SAT", userId?: string) =>
  `satisfied-${userId ?? "guest"}-${mode}`;

/** Moves a save stored under an older "sat-…" label to the current one, so no progress is lost. */
function moveOldSave(mode: "PSAT" | "SAT", userId?: string) {
  if (localStorage.getItem(key(mode, userId))) return;
  const suffix = `-${userId ?? "guest"}-${mode}`;
  const old = Object.keys(localStorage).find((k) => k.startsWith("sat-") && k.endsWith(suffix));
  if (!old) return;
  localStorage.setItem(key(mode, userId), localStorage.getItem(old) as string);
  localStorage.removeItem(old);
}

export function loadSave(mode: "PSAT" | "SAT", userId?: string): GameSave | null {
  if (typeof window === "undefined") return null;
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  try {
    moveOldSave(mode, userId);
    const raw = localStorage.getItem(key(mode, userId));
    if (!raw) return null;
    const save: GameSave = JSON.parse(raw);
    if (save.date !== today) {
      localStorage.removeItem(key(mode, userId));
      return null;
    }
    return save;
  } catch {
    return null;
  }
}

export function writeSave(save: GameSave, userId?: string) {
  if (typeof window === "undefined") return;
  localStorage.setItem(key(save.mode, userId), JSON.stringify(save));
}
