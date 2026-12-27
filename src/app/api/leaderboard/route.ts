import { NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { getRequestUser } from "@/lib/server-auth";

const memoryStore: {
  id: number; player_name: string; score: number; mode: string; date: string; user_id?: string | null;
}[] = [];

/** Returns the most recent Monday in Eastern Time as a YYYY-MM-DD string. */
function getMondayDate(): string {
  const etDateStr = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [year, month, day] = etDateStr.split("-").map(Number);
  const d = new Date(year, month - 1, day);
  const daysBack = d.getDay() === 0 ? 6 : d.getDay() - 1;
  d.setDate(d.getDate() - daysBack);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period") ?? "alltime";
  const mode   = searchParams.get("mode");
  // When given, the response is that player's own rank and points instead of the list
  const userId = searchParams.get("userId");

  if (supabase) {
    let query = supabase
      .from("leaderboard")
      .select("*")
      .order("score", { ascending: false })
      .limit(2000);

    if (period === "weekly") query = query.gte("date", getMondayDate());
    if (mode)               query = query.eq("mode", mode);

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    // Aggregate by user_id (logged-in) or player_name (guest).
    // player_name is permanent — it's locked in at the time the score is submitted.
    const byKey = new Map<string, { player_name: string; score: number; mode: string; date: string }>();
    for (const entry of data ?? []) {
      const key = entry.user_id ?? `guest:${entry.player_name}`;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, { player_name: entry.player_name, score: entry.score, mode: entry.mode, date: entry.date });
      } else {
        existing.score += entry.score;
      }
    }

    const sorted = [...byKey.entries()].sort((a, b) => b[1].score - a[1].score);
    if (userId) {
      const i = sorted.findIndex(([key]) => key === userId);
      return NextResponse.json(i < 0 ? { rank: null, points: 0 } : { rank: i + 1, points: sorted[i][1].score });
    }
    return NextResponse.json(sorted.slice(0, 50).map(([, entry]) => entry));
  }

  // In-memory fallback (dev/no-Supabase)
  if (userId) return NextResponse.json({ rank: null, points: 0 });
  let entries = [...memoryStore];
  if (mode)             entries = entries.filter((e) => e.mode === mode);
  if (period === "weekly") {
    const cutoff = getMondayDate();
    entries = entries.filter((e) => e.date >= cutoff);
  }
  entries.sort((a, b) => b.score - a.score);
  return NextResponse.json(entries.slice(0, 50));
}

const MAX_SCORE = 6000; // two boards of 200 + 400 + 600 + 800 + 1000

export async function POST(req: NextRequest) {
  const body  = await req.json().catch(() => null);
  const score = body?.score;
  const mode  = body?.mode;
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE || score % 200 !== 0 || (mode !== "PSAT" && mode !== "SAT")) {
    return NextResponse.json({ error: "Invalid score" }, { status: 400 });
  }
  const date = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });

  if (!supabase) {
    // Local development without a database
    const saved = { id: memoryStore.length + 1, player_name: String(body.player_name).slice(0, 32), score, mode, date, user_id: null };
    memoryStore.push(saved);
    return NextResponse.json(saved);
  }

  // Who the player is comes from their sign-in, never from the request body
  const auth = await getRequestUser(req);
  if (!auth) return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  const { user, db } = auth;

  const { data: profile } = await db
    .from("profiles")
    .select("display_name, subscription_status, free_access")
    .eq("id", user.id)
    .single();
  const status = profile?.subscription_status;
  if (!profile || !(profile.free_access === true || status === "active" || status === "trialing")) {
    return NextResponse.json({ error: "Subscription required" }, { status: 403 });
  }

  const alreadySubmitted = NextResponse.json({ error: "Already submitted today" }, { status: 409 });
  const { data: existing, error: lookupError } = await db
    .from("leaderboard")
    .select("id")
    .eq("user_id", user.id)
    .eq("mode", mode)
    .eq("date", date)
    .limit(1);
  if (lookupError) return NextResponse.json({ error: "Could not save score" }, { status: 500 });
  if (existing?.length) return alreadySubmitted;

  const name = String(profile.display_name || user.user_metadata?.display_name || "Player").slice(0, 32);
  const { error } = await db.from("leaderboard").insert({ player_name: name, score, mode, date, user_id: user.id });
  // 23505: the database's one-score-per-day rule caught a simultaneous request
  if (error?.code === "23505") return alreadySubmitted;
  if (error) return NextResponse.json({ error: "Could not save score" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
