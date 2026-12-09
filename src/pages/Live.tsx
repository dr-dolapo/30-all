// LIVE on the web: watch matches an umpire is scoring in the phone app (designs S5 / LIVE tab).
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BREAKS, clock, playingMs, serveCourt, type LiveBreak, type LiveScore } from "../../shared/live";
import { FORMATS, scoreLine, type FormatKey, type Side } from "../../shared/rules";
import { api, type PublicUser } from "../api";
import { ClipboardText, Eye, Lock } from "../icons";
import { BottomNav, Loading, TopBar, useSession } from "../ui";

export interface LiveMatch {
  id: string; type: "singles" | "doubles"; format: FormatKey; status: "live" | "finished" | "abandoned"; date: string;
  court: { id: string; name: string }; umpire: PublicUser; teamA: PublicUser[]; teamB: PublicUser[]; serveOrder: string[];
  points: string; breaks: LiveBreak[]; startedAt: number; endedAt: number | null; updatedAt: number;
  version: number; matchId: string | null; serverNow: number; score: LiveScore;
}
interface LiveList { canUmpire: boolean; mine: string | null; matches: LiveMatch[] }

const openBreak = (m: LiveMatch) => m.breaks.find((b) => b.end === null) ?? null;
const team = (m: LiveMatch, side: Side) => (side === "A" ? m.teamA : m.teamB);
const sideFirst = (m: LiveMatch, side: Side) => team(m, side).map((p) => p.first).join(" & ");
const sideLast = (m: LiveMatch, side: Side) => team(m, side).map((p) => (p.last || p.first).toUpperCase()).join(" / ");

function nowLine(m: LiveMatch): string {
  const s = m.score;
  if (m.status === "abandoned") return "Match ended without a result";
  if (s.winner) return `${sideFirst(m, s.winner)} ${team(m, s.winner).length > 1 ? "win" : "wins"}`;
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

/** Keeps the screen on while `on` is true (Screen Wake Lock API). Browsers that don't support it just
 *  behave as before. The browser drops the lock when the tab is hidden, so it's asked for again on return. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request(type: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock;
    if (!on || !wl) return;
    let lock: { release(): Promise<void> } | null = null, gone = false;
    const get = () => { if (document.visibilityState === "visible") wl.request("screen").then((l) => { if (gone) l.release(); else lock = l; }).catch(() => {}); };
    get();
    document.addEventListener("visibilitychange", get);
    return () => { gone = true; document.removeEventListener("visibilitychange", get); lock?.release().catch(() => {}); };
  }, [on]);
}

/** Ticks every second, on the server's clock. */
function useServerNow(m: LiveMatch | null) {
  const offset = useRef(0);
  useEffect(() => { if (m) offset.current = m.serverNow - Date.now(); }, [m?.serverNow]);
  const [t, setT] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setT(Date.now()), 1000); return () => clearInterval(id); }, []);
  return t + offset.current;
}

function Ball({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" role="img" aria-label="Serving" className="lv-ball">
      <circle cx="12" cy="12" r="11" fill="#B9DD3A" />
      <path d="M3.2 6.8c3.6 2.2 3.6 8.2 0 10.4M20.8 6.8c-3.6 2.2-3.6 8.2 0 10.4" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function Board({ m, small }: { m: LiveMatch; small?: boolean }) {
  const s = m.score, done = !!s.winner || m.status !== "live";
  const cols = m.format === "stb" ? [] : [
    ...s.sets.map((x, i) => ({ label: `S${i + 1}`, a: x[0], b: x[1], current: false })),
    ...(!done ? [{ label: `S${s.sets.length + 1}`, a: s.games[0], b: s.games[1], current: true }] : []),
  ];
  const pts = (side: Side) => {
    const i = side === "A" ? 0 : 1;
    if (m.format === "stb") return String(s.sets[0] ? s.sets[0][i] : s.points[i]);
    if (done) return s.winner === side ? "WIN" : "";
    return s.labels[i];
  };
  const row = (side: Side) => {
    const i = side === "A" ? 0 : 1, p = pts(side);
    return (
      <div className="lv-row" key={side}>
        <div className="lv-names">
          <span className="lv-first">{sideFirst(m, side).toUpperCase()}</span>
          <span className={"lv-last" + (done && s.winner !== side ? " lost" : "")}>{sideLast(m, side)}{!done && s.serverSide === side && <Ball size={small ? 20 : 26} />}</span>
        </div>
        {cols.map((c, k) => {
          const v = i === 0 ? c.a : c.b, o = i === 0 ? c.b : c.a;
          return <span key={k} className={"lv-cell" + (c.current ? " cur" : "") + (!c.current && v < o ? " dim" : "")}>{v}</span>;
        })}
        <span className={"lv-pts " + (p === "" ? "none" : side === "A" ? "a" : "b") + (p === "WIN" ? " win" : "")} aria-label={`${sideFirst(m, side)} points ${p || "none"}`}>{p}</span>
      </div>
    );
  };
  return (
    <div className={"lv-board" + (small ? " compact" : "")}>
      <div className="lv-head">
        <span style={{ flex: 1, paddingLeft: 16 }}>PLAYER</span>
        {cols.map((c, k) => <span key={k} className="lv-cell">{c.label}</span>)}
        <span className="lv-pts">{m.format === "stb" ? "POINTS" : done ? "" : s.game === "game" ? "POINTS" : "TIE-BRK"}</span>
      </div>
      {row("A")}{row("B")}
    </div>
  );
}

export function LiveListPage() {
  const { me } = useSession();
  const nav = useNavigate();
  const [data, setData] = useState<LiveList | null>(null);
  useEffect(() => {
    const load = () => api.get<LiveList>("/live").then(setData).catch(() => {});
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, []);
  const live = data?.matches.filter((m) => m.status === "live") ?? [];
  const recent = data?.matches.filter((m) => m.status !== "live") ?? [];
  const card = (m: LiveMatch) => (
    <Link key={m.id} to={`/live/${m.id}`} className="lv-card" aria-label={`Watch ${sideFirst(m, "A")} against ${sideFirst(m, "B")}`}>
      <div className="lv-meta"><span>{m.court.name} · {FORMATS[m.format].label}{m.type === "doubles" ? " · Doubles" : ""}</span>
        <b className={m.status === "live" ? "on" : ""}>{m.status === "live" ? (openBreak(m) ? "On a break" : "● LIVE") : m.status === "finished" ? "Final" : "Ended"}</b></div>
      <Board m={m} small />
    </Link>
  );
  return (
    <div className="lv">
      <TopBar title="LIVE" dark />
      <main>
        <p className="lv-sub">Follow a match point by point. Scores update every couple of seconds.</p>
        <div className="lv-choices">
          <button className="lv-choice watch" onClick={() => (live.length === 1 ? nav(`/live/${live[0].id}`) : document.getElementById("lv-now")?.scrollIntoView({ behavior: "smooth" }))}>
            <Eye size={36} /><span><b>Watch a match</b><small>{live.length ? `${live.length} live now` : "Live scores, big and clear"}</small></span>
          </button>
          <div className="lv-choice">
            {me?.isUmpire ? <ClipboardText size={36} className="lv-o" /> : <Lock size={36} />}
            <span><b>Umpire a match</b><small>{me?.isUmpire ? "Umpiring is done in the 30-All phone app (LIVE tab)." : "Umpires and admins only, in the phone app."}</small></span>
          </div>
        </div>
        <h2 className="lv-h2" id="lv-now">Live now · {live.length}</h2>
        {data === null ? <Loading /> : live.length ? <div className="lv-list">{live.map(card)}</div> : <p className="lv-empty">No matches are being played right now.</p>}
        {recent.length > 0 && <><h2 className="lv-h2">Just finished</h2><div className="lv-list">{recent.map(card)}</div></>}
      </main>
      <BottomNav />
    </div>
  );
}

/** S3: the court from above. Side 1 (orange) at the top, the green ball where the next serve comes from,
 *  and the points (or a break countdown, or the result) on the net. */
function Court({ m, now }: { m: LiveMatch; now: number }) {
  const s = m.score;
  const live = m.status === "live" && !s.winner;
  const br = live ? openBreak(m) : null;
  const court = serveCourt(s);
  // side 1 faces down the screen, so its right-hand (deuce) court is on the screen's left
  const onLeft = (s.serverSide === "A") === (court === "deuce");
  let overlay;
  if (br) {
    const plan = BREAKS[br.kind].seconds, elapsed = Math.max(0, now - br.start), left = plan ? plan * 1000 - elapsed : null;
    overlay = <div className="lv-pill card"><small>{BREAKS[br.kind].label.toUpperCase()}</small><b className="cd">{left === null ? clock(elapsed) : left > 0 ? clock(left + 999) : "0:00"}</b></div>;
  } else if (!live) {
    overlay = (
      <div className="lv-pill card"><small>{s.winner ? "FINAL" : "MATCH ENDED"}</small>
        {s.winner && <b>{sideFirst(m, s.winner)} {team(m, s.winner).length > 1 ? "win" : "wins"}</b>}
        {s.winner && <span>{scoreLine(s.sets, s.winner)}</span>}</div>
    );
  } else {
    overlay = (
      <div className="lv-pill" aria-label={`Points: ${sideFirst(m, "A")} ${s.labels[0]}, ${sideFirst(m, "B")} ${s.labels[1]}`}>
        <span className="pa">{s.labels[0]}</span><span className="pb">{s.labels[1]}</span>
      </div>
    );
  }
  const tag = (side: Side) => (
    <div className={"lv-tag " + (side === "A" ? "a" : "b")}>
      <span>{sideFirst(m, side)}</span>{live && s.serverSide === side && <Ball size={20} />}
    </div>
  );
  return (
    <div className="lv-grass">
      <div className="lv-court">
        <i className="half" /><i className="sl l" /><i className="sl r" /><i className="svc t" /><i className="svc b" /><i className="ctr" /><i className="net" />
        {tag("A")}{tag("B")}
        {live && !br && (
          <span className={"lv-serve " + (s.serverSide === "A" ? "top" : "bot") + (onLeft ? " left" : " right")}
            role="img" aria-label={`${sideFirst(m, s.serverSide)} serving from the ${court} court`}><Ball size={24} /></span>
        )}
        <div className="lv-ov">{overlay}</div>
      </div>
    </div>
  );
}

function GamesTable({ m }: { m: LiveMatch }) {
  const s = m.score, done = !!s.winner || m.status !== "live";
  const cols = m.format === "stb"
    ? [{ label: "POINTS", a: s.sets[0]?.[0] ?? s.points[0], b: s.sets[0]?.[1] ?? s.points[1], current: !done }]
    : [...s.sets.map((x, i) => ({ label: `SET ${i + 1}`, a: x[0], b: x[1], current: false })),
       ...(!done ? [{ label: `SET ${s.sets.length + 1}`, a: s.games[0], b: s.games[1], current: true }] : [])];
  const row = (side: Side) => {
    const i = side === "A" ? 0 : 1;
    return (
      <div className="lv-trow" key={side}>
        <i className={"bar " + (side === "A" ? "a" : "b")} />
        <span className={"nm" + (s.winner && s.winner !== side ? " lost" : "")}>{team(m, side).map((p) => `${p.first} ${p.last}`).join(" & ")}</span>
        {cols.map((c, k) => {
          const v = i === 0 ? c.a : c.b, o = i === 0 ? c.b : c.a;
          return <span key={k} className={"c" + (c.current ? " cur" : v < o ? " dim" : "") + (c.label === "POINTS" ? " wide" : "")}>{v}</span>;
        })}
      </div>
    );
  };
  return (
    <div className="lv-table">
      <div className="lv-trow head"><span className="nm">{m.format === "stb" ? "" : "GAMES"}</span>{cols.map((c, k) => <span key={k} className={"c" + (c.label === "POINTS" ? " wide" : "")}>{c.label}</span>)}</div>
      {row("A")}{row("B")}
    </div>
  );
}

export function LiveWatchPage() {
  const { id } = useParams();
  const [m, setM] = useState<LiveMatch | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    let done = false;
    const load = () => api.get<LiveMatch>(`/live/${id}`).then((x) => { done = x.status !== "live"; setM(x); setErr(""); }).catch((e) => setErr(e.message));
    load();
    const t = setInterval(() => { if (!done) load(); }, 2000); // each point shows within about 2 seconds
    return () => clearInterval(t);
  }, [id]);
  const now = useServerNow(m);
  useWakeLock(m?.status === "live"); // the screen stays on while the match is live
  if (!m) return <div className="lv"><TopBar title="LIVE" back="/live" dark /><main>{err ? <p className="lv-empty">{err}</p> : <Loading />}</main></div>;

  const s = m.score, done = !!s.winner || m.status !== "live";
  const stage = m.format === "stb" ? "Super tie-breaker" : done ? FORMATS[m.format].label : s.game === "tb" ? `Set ${s.sets.length + 1} · tie-break` : `Set ${s.sets.length + 1}`;
  return (
    <div className="lv">
      <TopBar title={`${sideFirst(m, "A")} v ${sideFirst(m, "B")}`} back="/live" dark
        right={m.status === "live"
          ? <span className="lv-clock">● {clock(playingMs(m.startedAt, m.breaks, m.endedAt, now))}</span>
          : <span className="lv-final">{m.status === "finished" ? "FINAL" : "ENDED"}</span>} />
      <main className="lv-watch">
        <p className="lv-sub">{m.court.name} · {stage}{m.type === "doubles" ? " · Doubles" : ""}</p>
        <Court m={m} now={now} />
        <GamesTable m={m} />
        <p className="lv-nowline" aria-live="polite">{nowLine(m)}</p>
        <p className="lv-sub center">Umpire: <b>{m.umpire.first} {m.umpire.last}</b>{m.status === "finished" ? " · on the players' records" : ""}</p>
      </main>
    </div>
  );
}
