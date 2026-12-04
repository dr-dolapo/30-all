import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { BREAKS, clock, playingMs, type LiveBreak, type LiveScore } from "@shared/live";
import type { FormatKey, Side } from "@shared/rules";
import { api, type PublicUser } from "./api";

export interface LiveMatch {
  id: string; type: "singles" | "doubles"; format: FormatKey; status: "live" | "finished" | "abandoned"; date: string;
  court: { id: string; name: string }; umpire: PublicUser; teamA: PublicUser[]; teamB: PublicUser[]; serveOrder: string[];
  points: string; breaks: LiveBreak[]; startedAt: number; endedAt: number | null; updatedAt: number;
  version: number; matchId: string | null; serverNow: number; score: LiveScore;
}
export interface LiveList { canUmpire: boolean; mine: string | null; matches: LiveMatch[] }

/** The open break, if the players are on one. */
export const openBreak = (m: LiveMatch) => m.breaks.find((b) => b.end === null) ?? null;

/** "Dolapo" or "Tolu & Amaka". */
export const sideFirst = (m: LiveMatch, side: Side) => (side === "A" ? m.teamA : m.teamB).map((p) => p.first).join(" & ");
/** "AMUSAN" or "BAKARE / EZE" for the big scoreboard. */
export const sideLast = (m: LiveMatch, side: Side) => (side === "A" ? m.teamA : m.teamB).map((p) => (p.last || p.first).toUpperCase()).join(" / ");

/** A one-line description of what's happening: set point, deuce, a break… */
export function nowLine(m: LiveMatch): string {
  const s = m.score;
  if (m.status === "abandoned") return "Match ended without a result";
  if (s.winner) return `${sideFirst(m, s.winner)} ${(s.winner === "A" ? m.teamA : m.teamB).length > 1 ? "win" : "wins"}`;
  const br = openBreak(m);
  if (br) return BREAKS[br.kind].label;
  const c = s.callouts[0];
  if (c) return `${c.kind === "match" ? "Match" : c.kind === "set" ? "Set" : "Break"} point ${sideFirst(m, c.side)}`;
  if (s.changeEnds && s.played) return "Change ends";
  if (s.deuce) return "Deuce";
  if (s.game === "tb") return "Tie-break";
  if (s.game === "stb") return "Super tie-break";
  return s.played ? `${sideFirst(m, s.serverSide)} serving` : "First point coming up";
}

/** Server time, worked out from the last response, so clocks agree with the umpire's phone. */
export function useServerNow(m: LiveMatch | null, tickMs = 1000) {
  const offset = useRef(0);
  useEffect(() => { if (m) offset.current = m.serverNow - Date.now(); }, [m?.serverNow]); // eslint-disable-line react-hooks/exhaustive-deps
  const [t, setT] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setT(Date.now()), tickMs); return () => clearInterval(id); }, [tickMs]);
  return t + offset.current;
}

export const playing = (m: LiveMatch, now: number) => playingMs(m.startedAt, m.breaks, m.endedAt, now);
/** Playing time as of the last refresh, e.g. "1:12:34" (for lists that don't tick every second). */
export const clockOf = (m: LiveMatch) => clock(playing(m, m.serverNow));

/** Loads a live match and refreshes it every `pollMs` while the screen is open (spectators). */
export function useLiveMatch(id: string, pollMs: number | null) {
  const [m, setM] = useState<LiveMatch | null>(null);
  const [err, setErr] = useState("");
  const done = useRef(false);
  const load = useCallback(() => api.get<LiveMatch>(`/live/${id}`).then((x) => { done.current = x.status !== "live"; setM(x); setErr(""); }).catch((e) => setErr(e.message)), [id]);
  useFocusEffect(useCallback(() => {
    load();
    if (!pollMs) return;
    const t = setInterval(() => { if (!done.current) load(); }, pollMs); // a finished match doesn't change
    return () => clearInterval(t);
  }, [load, pollMs]));
  return { m, setM, err, reload: load };
}
