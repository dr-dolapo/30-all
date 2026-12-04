import { Hono } from "hono";
import { BREAKS, liveScore, serveOrder, type BreakKind, type LiveBreak, type LiveSetup } from "../shared/live";
import { evalScore, FORMATS, lagosToday, scoreLine, type FormatKey, type SetScore, type Side } from "../shared/rules";
import { requireUser } from "./auth";
import { bad, HttpError, newId, now, str, type AppEnv, type Env, type UserRow } from "./lib";
import { notify } from "./notify";
import { PUBLIC_COLS, publicUser, type PublicUser } from "./queries";

export const live = new Hono<AppEnv>();

/** A live match nobody has touched for this long drops off the LIVE list. */
const STALE_MS = 6 * 3600_000;
/** Finished matches stay on the LIVE list this long, so spectators see the result. */
const RECENT_MS = 30 * 60_000;

export const canUmpire = (u: Pick<UserRow, "is_admin" | "is_umpire">) => !!(u.is_admin || u.is_umpire);

interface LiveRow {
  id: string; umpire_id: string; court_id: string; court_name: string | null; type: "singles" | "doubles"; format: FormatKey;
  team_a: string; team_b: string; serve_order: string; points: string; breaks: string; status: "live" | "finished" | "abandoned";
  match_date: string; started_at: number; ended_at: number | null; updated_at: number; version: number; match_id: string | null;
}

const SELECT = "SELECT l.*, c.name AS court_name FROM live_matches l LEFT JOIN courts c ON c.id = l.court_id";

async function loadPlayers(env: Env, ids: string[]): Promise<Map<string, PublicUser>> {
  const uniq = [...new Set(ids)];
  if (!uniq.length) return new Map();
  const { results } = await env.DB.prepare(`SELECT ${PUBLIC_COLS} FROM users u WHERE u.id IN (${uniq.map(() => "?").join(",")})`).bind(...uniq).all<UserRow>();
  return new Map(results.map((u) => [u.id, publicUser(u)]));
}

function shape(r: LiveRow, people: Map<string, PublicUser>) {
  const teamA: string[] = JSON.parse(r.team_a), teamB: string[] = JSON.parse(r.team_b);
  const setup: LiveSetup = { format: r.format, teamA, teamB, serveOrder: JSON.parse(r.serve_order) };
  const breaks: LiveBreak[] = JSON.parse(r.breaks);
  const who = (id: string) => people.get(id) ?? { id, pid: "", first: "Player", last: "", nationality: null, hand: null, backhand: null, shot: null, avatar: 0, photoUrl: null };
  return {
    id: r.id, type: r.type, format: r.format, status: r.status, date: r.match_date,
    court: { id: r.court_id, name: r.court_name ?? "" },
    umpire: who(r.umpire_id),
    teamA: teamA.map(who), teamB: teamB.map(who), serveOrder: setup.serveOrder,
    points: r.points, breaks, startedAt: r.started_at, endedAt: r.ended_at, updatedAt: r.updated_at,
    version: r.version, matchId: r.match_id, serverNow: now(),
    score: liveScore(setup, r.points),
  };
}
export type LiveOut = ReturnType<typeof shape>;

async function getRow(env: Env, id: string): Promise<LiveRow> {
  const r = await env.DB.prepare(`${SELECT} WHERE l.id = ?`).bind(id).first<LiveRow>();
  if (!r) throw new HttpError(404, "That match isn't live any more");
  return r;
}
async function out(env: Env, r: LiveRow) {
  const people = await loadPlayers(env, [...JSON.parse(r.team_a), ...JSON.parse(r.team_b), r.umpire_id]);
  return shape(r, people);
}

/** Matches being played now, plus ones that finished in the last half hour. Also says whether I can umpire, and my own match in progress. */
live.get("/live", requireUser(), async (c) => {
  const me = c.get("user"), t = now();
  const { results } = await c.env.DB.prepare(
    `${SELECT} WHERE (l.status = 'live' AND l.updated_at > ?) OR (l.status = 'finished' AND l.ended_at > ?) ORDER BY l.status = 'live' DESC, l.started_at DESC LIMIT 50`,
  ).bind(t - STALE_MS, t - RECENT_MS).all<LiveRow>();
  const people = await loadPlayers(c.env, results.flatMap((r) => [...JSON.parse(r.team_a), ...JSON.parse(r.team_b), r.umpire_id]));
  const matches = results.map((r) => shape(r, people));
  return c.json({ canUmpire: canUmpire(me), mine: matches.find((m) => m.status === "live" && m.umpire.id === me.id)?.id ?? null, matches });
});

live.get("/live/:id", requireUser(), async (c) => c.json(await out(c.env, await getRow(c.env, c.req.param("id")))));

/** Starts a LIVE match. Umpires and admins only. */
live.post("/live", requireUser(), async (c) => {
  const me = c.get("user");
  if (!canUmpire(me)) throw new HttpError(403, "Only umpires and admins can umpire a match");
  const b = await c.req.json().catch(() => ({}));
  const type = b.type === "doubles" ? "doubles" : b.type === "singles" ? "singles" : null;
  if (!type) throw bad("Choose singles or doubles");
  const format = b.format as FormatKey;
  if (!(format in FORMATS)) throw bad("Choose a match format");
  const courtId = str(b.courtId, 64);
  if (!(await c.env.DB.prepare("SELECT 1 FROM courts WHERE id = ? AND status = 'approved'").bind(courtId).first())) throw bad("Choose a court");

  const ids = (v: unknown) => (Array.isArray(v) ? v.map((x) => str(x, 64)).filter(Boolean) : []);
  const teamA = ids(b.teamA), teamB = ids(b.teamB);
  const per = type === "doubles" ? 2 : 1;
  if (teamA.length !== per || teamB.length !== per) throw bad(type === "doubles" ? "Choose two players on each side" : "Choose a player on each side");
  const all = [...teamA, ...teamB];
  if (new Set(all).size !== all.length) throw bad("Each player can only appear once");
  const { results: found } = await c.env.DB.prepare(`SELECT id FROM users WHERE status = 'active' AND id IN (${all.map(() => "?").join(",")})`).bind(...all).all<{ id: string }>();
  if (found.length !== all.length) throw bad("Only registered players can be added");
  const order = serveOrder(teamA, teamB, str(b.firstServer, 64), str(b.otherFirstServer, 64) || undefined);
  if (!order) throw bad("Choose who serves first");

  const busy = await c.env.DB.prepare("SELECT id FROM live_matches WHERE umpire_id = ? AND status = 'live' AND updated_at > ?").bind(me.id, now() - STALE_MS).first<{ id: string }>();
  if (busy) throw new HttpError(409, "You're already umpiring a match. Finish or end it first.");

  const id = newId(), t = now();
  await c.env.DB.prepare(
    `INSERT INTO live_matches (id,umpire_id,court_id,type,format,team_a,team_b,serve_order,match_date,started_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
  ).bind(id, me.id, courtId, type, format, JSON.stringify(teamA), JSON.stringify(teamB), JSON.stringify(order), lagosToday(), t, t).run();
  return c.json(await out(c.env, await getRow(c.env, id)));
});

/** The umpire's controls: point, undo, start/end a break, abandon, or save the result. */
live.post("/live/:id/action", requireUser(), async (c) => {
  const me = c.get("user");
  const r = await getRow(c.env, c.req.param("id"));
  if (r.umpire_id !== me.id && !me.is_admin) throw new HttpError(403, "Only this match's umpire can score it");
  if (r.status !== "live") throw bad("This match has already ended");
  const b = await c.req.json().catch(() => ({}));
  // the umpire's screen sends the version it was showing; a stale one (double tap, second phone) is refused
  if (b.version !== r.version) throw new HttpError(409, "The score changed on another screen. Showing the latest.");

  const setup: LiveSetup = { format: r.format, teamA: JSON.parse(r.team_a), teamB: JSON.parse(r.team_b), serveOrder: JSON.parse(r.serve_order) };
  const breaks: LiveBreak[] = JSON.parse(r.breaks);
  const open = breaks.find((x) => x.end === null);
  const t = now();
  let points = r.points, status: LiveRow["status"] = "live", endedAt: number | null = null, matchId: string | null = null;
  let saved: { sets: SetScore[]; winner: Side } | null = null;

  switch (b.action) {
    case "point": {
      if (b.side !== "A" && b.side !== "B") throw bad("Bad side");
      if (open) throw bad("End the break before scoring");
      if (liveScore(setup, points).winner) throw bad("The match is over. Save the result or undo the last point.");
      points += b.side;
      break;
    }
    case "undo": {
      if (open) { breaks.splice(breaks.indexOf(open), 1); break; } // undo a break started by mistake
      if (!points) throw bad("Nothing to undo");
      points = points.slice(0, -1);
      break;
    }
    case "break": {
      const kind = b.kind as BreakKind;
      if (!(kind in BREAKS)) throw bad("Choose a break");
      if (open) open.kind = kind; // switching type while on a break keeps its start time
      else breaks.push({ kind, start: t, end: null });
      break;
    }
    case "resume": {
      if (!open) throw bad("No break to end");
      open.end = t;
      break;
    }
    case "abandon": {
      if (open) open.end = t;
      status = "abandoned"; endedAt = t;
      break;
    }
    case "save": {
      const score = liveScore(setup, points);
      if (!score.winner) throw bad("The match isn't finished yet");
      const check = evalScore(r.format, score.sets);
      if (check.error || check.winner !== score.winner) throw bad(check.error || "That score doesn't add up");
      if (open) open.end = t;
      matchId = newId(); status = "finished"; endedAt = t;
      saved = { sets: score.sets, winner: score.winner };
      break;
    }
    default: throw bad("Unknown action");
  }

  // one transaction. A saved result is written first (the live match points at it), and every write is
  // guarded by the version this request read: a double tap or a second phone changes nothing.
  const stmts: D1PreparedStatement[] = [];
  if (saved && matchId) {
    const guard = "WHERE EXISTS (SELECT 1 FROM live_matches WHERE id = ? AND version = ? AND status = 'live')";
    stmts.push(
      c.env.DB.prepare(`INSERT INTO matches (id,type,match_date,court_id,format,sets_json,winner_side,status,submitted_by,submitted_at,resolved_at,resolved_by)
        SELECT ?,?,?,?,?,?,?,'confirmed',?,?,?,? ${guard}`)
        .bind(matchId, r.type, r.match_date, r.court_id, r.format, JSON.stringify(saved.sets), saved.winner, me.id, t, t, me.id, r.id, r.version),
      ...setup.teamA.map((u) => c.env.DB.prepare(`INSERT INTO match_players (match_id,user_id,side) SELECT ?,?,'A' ${guard}`).bind(matchId, u, r.id, r.version)),
      ...setup.teamB.map((u) => c.env.DB.prepare(`INSERT INTO match_players (match_id,user_id,side) SELECT ?,?,'B' ${guard}`).bind(matchId, u, r.id, r.version)),
    );
  }
  stmts.push(c.env.DB.prepare(
    "UPDATE live_matches SET points = ?, breaks = ?, status = ?, ended_at = COALESCE(?, ended_at), match_id = COALESCE(?, match_id), updated_at = ?, version = version + 1 WHERE id = ? AND version = ? AND status = 'live'",
  ).bind(points, JSON.stringify(breaks), status, endedAt, matchId, t, r.id, r.version));
  const results = await c.env.DB.batch(stmts);
  const res = results[results.length - 1];
  if (!res.meta.changes) throw new HttpError(409, "The score changed on another screen. Showing the latest.");

  if (saved && matchId) {
    const wu = (p: Promise<unknown>) => c.executionCtx.waitUntil(p);
    const people = await loadPlayers(c.env, [...setup.teamA, ...setup.teamB]);
    const names = (ids: string[]) => ids.map((id) => people.get(id)?.first ?? "").join(" & ");
    for (const side of ["A", "B"] as const) {
      const mine = side === "A" ? setup.teamA : setup.teamB, theirs = side === "A" ? setup.teamB : setup.teamA;
      await notify(c.env, wu, mine,
        `${me.first_name} ${me.last_name} umpired your match vs ${names(theirs)}: ${scoreLine(saved.sets, side)} (your side first). It's on your record now.`,
        { matchId, subject: saved.winner === side ? "Your umpired win is on the record" : "Your umpired match is on the record" });
    }
  }
  return c.json(await out(c.env, await getRow(c.env, r.id)));
});

/** Old live matches nobody finished are marked abandoned (runs with the daily cron). */
export async function abandonStale(env: Env): Promise<void> {
  await env.DB.prepare("UPDATE live_matches SET status = 'abandoned', ended_at = updated_at WHERE status = 'live' AND updated_at < ?").bind(now() - STALE_MS).run();
}

