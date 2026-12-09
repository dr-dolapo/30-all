// Live scoring: works out the whole score from the umpire's list of points.
// Used by the Worker (the source of truth), the web app and the phone app.
// A match is stored as its setup plus a string of points ("ABBA…": who won each point), so
// undo is just dropping the last letter and every screen can rebuild the same score.
import { FORMATS, type FormatKey, type SetScore, type Side } from "./rules";

export type BreakKind = "changeover" | "set" | "medical" | "other";

/** Break types the umpire can start. `seconds` is the countdown; null = open-ended. */
export const BREAKS: Record<BreakKind, { label: string; seconds: number | null }> = {
  changeover: { label: "Changeover", seconds: 90 },
  set: { label: "Set break", seconds: 120 },
  medical: { label: "Medical timeout", seconds: 180 },
  other: { label: "Toilet / other", seconds: null },
};

export interface LiveBreak { kind: BreakKind; start: number; end: number | null }

export interface LiveSetup {
  format: FormatKey;
  teamA: string[];
  teamB: string[];
  /** Who serves, in turn: [first server, first server of the other side, (doubles) their partners…]. */
  serveOrder: string[];
}

export interface Callout { kind: "match" | "set" | "break"; side: Side }

export interface LiveScore {
  /** Finished sets, side A first. Tie-break sets read 7-6 (5-4 in sets to 4); a super tie-break is its points. */
  sets: SetScore[];
  /** Games in the set being played. */
  games: [number, number];
  /** Points in the current game or tie-break. */
  points: [number, number];
  /** What the current game is: a normal game, a 7-point tie-break or the 10-point super tie-break. */
  game: "game" | "tb" | "stb";
  setsWon: [number, number];
  winner: Side | null;
  /** Player id of whoever serves the next point, and their side. */
  server: string;
  serverSide: Side;
  /** How to show the points: "0", "15", "30", "40", "AD", or tie-break numbers. */
  labels: [string, string];
  deuce: boolean;
  played: number;
  /** What the last point finished. */
  after: null | "game" | "set" | "match";
  /** Players change ends now (after the last point). */
  changeEnds: boolean;
  /** The break the rules give at this moment, if any. */
  suggestedBreak: BreakKind | null;
  /** Big moments the next point could decide. */
  callouts: Callout[];
}

const other = (i: 0 | 1): 0 | 1 => (i === 0 ? 1 : 0);
const SIDES: Side[] = ["A", "B"];
const LABEL = ["0", "15", "30", "40"];

interface Raw {
  sets: SetScore[]; games: [number, number]; points: [number, number]; game: "game" | "tb" | "stb";
  setsWon: [number, number]; winner: Side | null; gameIndex: number; played: number;
  after: LiveScore["after"]; changeEnds: boolean; suggestedBreak: BreakKind | null;
}

function start(format: FormatKey): Raw {
  return {
    sets: [], games: [0, 0], points: [0, 0], game: FORMATS[format].kind === "stb" ? "stb" : "game",
    setsWon: [0, 0], winner: null, gameIndex: 0, played: 0, after: null, changeEnds: false, suggestedBreak: null,
  };
}

/** Plays one point. Returns a new state; a point after the match is over changes nothing. */
function step(format: FormatKey, s: Raw, side: Side): Raw {
  if (s.winner) return s;
  const F = FORMATS[format];
  const setsToWin = F.sets === 3 ? 2 : 1;
  const i = side === "A" ? 0 : 1, j = other(i);
  const n: Raw = { ...s, sets: [...s.sets], games: [...s.games] as [number, number], points: [...s.points] as [number, number],
    setsWon: [...s.setsWon] as [number, number], played: s.played + 1, after: null, changeEnds: false, suggestedBreak: null };
  n.points[i]++;

  const winSet = (score: SetScore) => {
    n.sets.push(score);
    n.setsWon[i]++;
    n.games = [0, 0];
    n.points = [0, 0];
    n.gameIndex++;
    n.game = "game";
    if (n.setsWon[i] >= setsToWin) { n.winner = side; n.after = "match"; return; }
    n.after = "set";
    n.changeEnds = (score[0] + score[1]) % 2 === 1;
    n.suggestedBreak = "set";
  };

  if (n.game !== "game") {
    const to = n.game === "stb" ? 10 : 7;
    if (n.points[i] >= to && n.points[i] - n.points[j] >= 2) {
      if (n.game === "stb") winSet([n.points[0], n.points[1]]);
      else { n.games[i]++; winSet([n.games[0], n.games[1]]); n.changeEnds = true; }
    } else if ((n.points[0] + n.points[1]) % 6 === 0) n.changeEnds = true; // ends change every 6 tie-break points
    return n;
  }

  if (n.points[i] >= 4 && n.points[i] - n.points[j] >= 2) {
    n.games[i]++;
    n.points = [0, 0];
    const g = n.games, target = F.target;
    if (g[i] >= target && g[i] - g[j] >= 2) { winSet([g[0], g[1]]); return n; } // winSet counts the game
    n.gameIndex++;
    n.after = "game";
    if (g[0] === target && g[1] === target) n.game = "tb";
    const inSet = g[0] + g[1];
    n.changeEnds = inSet % 2 === 1;
    n.suggestedBreak = n.changeEnds && inSet > 1 ? "changeover" : null; // no rest after the first game of a set
  }
  return n;
}

function serverOf(setup: LiveSetup, s: Raw): string {
  const order = setup.serveOrder;
  // in a tie-break the first point is served by whoever's turn it is, then each player serves two
  const idx = s.game === "game" ? s.gameIndex : s.gameIndex + Math.floor((s.points[0] + s.points[1] + 1) / 2);
  return order[idx % order.length];
}

function labels(s: Raw): { labels: [string, string]; deuce: boolean } {
  const [a, b] = s.points;
  if (s.game !== "game") return { labels: [String(a), String(b)], deuce: false };
  if (a >= 3 && b >= 3) {
    if (a === b) return { labels: ["40", "40"], deuce: true };
    return { labels: a > b ? ["AD", "40"] : ["40", "AD"], deuce: false };
  }
  return { labels: [LABEL[a], LABEL[b]], deuce: false };
}

function finish(setup: LiveSetup, s: Raw): LiveScore {
  const server = serverOf(setup, s);
  const callouts: Callout[] = [];
  if (!s.winner) {
    const serverSide: Side = setup.teamA.includes(server) ? "A" : "B";
    for (const side of SIDES) {
      const next = step(setup.format, s, side);
      const i = side === "A" ? 0 : 1;
      if (next.winner === side) callouts.push({ kind: "match", side });
      else if (next.setsWon[i] > s.setsWon[i]) callouts.push({ kind: "set", side });
      else if (s.game === "game" && next.gameIndex > s.gameIndex && side !== serverSide) callouts.push({ kind: "break", side });
    }
  }
  const { gameIndex: _g, ...rest } = s;
  return { ...rest, ...labels(s), server, serverSide: setup.teamA.includes(server) ? "A" : "B", callouts };
}

/** The score after a list of points ("A"/"B" per point). Extra points after the match is won are ignored. */
export function liveScore(setup: LiveSetup, points: string): LiveScore {
  let s = start(setup.format);
  for (const p of points) if (p === "A" || p === "B") s = step(setup.format, s, p);
  return finish(setup, s);
}

/** The serving order from the umpire's choices: who serves first, and (doubles) who serves first for the other side. */
export function serveOrder(teamA: string[], teamB: string[], firstServer: string, otherFirst?: string): string[] | null {
  const mine = teamA.includes(firstServer) ? teamA : teamB.includes(firstServer) ? teamB : null;
  if (!mine) return null;
  const theirs = mine === teamA ? teamB : teamA;
  if (mine.length === 1 && theirs.length === 1) return [firstServer, theirs[0]];
  if (mine.length !== 2 || theirs.length !== 2) return null;
  const o = otherFirst && theirs.includes(otherFirst) ? otherFirst : theirs[0];
  return [firstServer, o, mine.find((x) => x !== firstServer)!, theirs.find((x) => x !== o)!];
}

/** Which half of their baseline the next serve comes from: the deuce (right-hand) court after an even
 *  number of points in the game or tie-break, the advantage (left-hand) court after an odd number. */
export function serveCourt(score: Pick<LiveScore, "points">): "deuce" | "ad" {
  return (score.points[0] + score.points[1]) % 2 === 0 ? "deuce" : "ad";
}

/** Playing time in ms: from the start until now (or the end), leaving out breaks. */
export function playingMs(startedAt: number, breaks: LiveBreak[], endedAt: number | null, now: number): number {
  const end = endedAt ?? now;
  const paused = breaks.reduce((t, b) => t + Math.max(0, Math.min(b.end ?? end, end) - b.start), 0);
  return Math.max(0, end - startedAt - paused);
}

/** "1:12:34" or "12:34". */
export function clock(ms: number): string {
  const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), sec = t % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}
