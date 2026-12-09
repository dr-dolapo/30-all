import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { BREAKS, clock, serveCourt } from "@shared/live";
import { scoreLine, type Side } from "@shared/rules";
import { sideFirst, sideLast, type LiveMatch } from "@/lib/live";
import { C, F } from "@/lib/theme";
import { T } from "./ui";

/** The LIVE screens' dark palette (from the approved designs). */
export const D = {
  bg: "#0E0F11", card: "#16171A", card2: "#1C1D21", board: "#1A1B1F", line: "#2A2B30", cell: "#26272C",
  text: "#F4F2EF", mute: "#A8A6A3", mute2: "#8D8B88", charcoal: "#2A2B30", light: "#F4F2EF", ball: "#B9DD3A",
};

/** Green tennis ball: marks who is serving. */
export function TennisBall({ size = 28, outline, label = "Serving" }: { size?: number; outline?: boolean; label?: string | null }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel={label ?? undefined} accessible={!!label}>
      <Circle cx={12} cy={12} r={11} fill={D.ball} stroke={outline ? "#141414" : "none"} strokeWidth={1} />
      <Path d="M3.2 6.8c3.6 2.2 3.6 8.2 0 10.4M20.8 6.8c-3.6 2.2-3.6 8.2 0 10.4" fill="none" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

/** Columns for the board: one per finished set plus the set in play. A super tie-break has none (it's all points). */
export function setColumns(m: LiveMatch): Array<{ label: string; a: number; b: number; current: boolean }> {
  if (m.format === "stb") return [];
  const s = m.score;
  const cols = s.sets.map((x, i) => ({ label: `S${i + 1}`, a: x[0], b: x[1], current: false }));
  if (!s.winner && m.status === "live") cols.push({ label: `S${cols.length + 1}`, a: s.games[0], b: s.games[1], current: true });
  return cols;
}

/** The S5 scoreboard: surnames, set columns and a big points box per side. */
export function LiveBoard({ m, big = true }: { m: LiveMatch; big?: boolean }) {
  const s = m.score, cols = setColumns(m);
  const done = !!s.winner || m.status !== "live";
  const pointsFor = (side: Side) => {
    if (m.format === "stb") { const fin = s.sets[0]; return String(fin ? fin[side === "A" ? 0 : 1] : s.points[side === "A" ? 0 : 1]); }
    if (done) return s.winner === side ? "WIN" : "";
    return s.labels[side === "A" ? 0 : 1];
  };
  const rowH = big ? 104 : 72;
  const row = (side: Side) => {
    const i = side === "A" ? 0 : 1;
    const serving = !done && s.serverSide === side;
    const pts = pointsFor(side);
    const won = s.winner === side;
    return (
      <View key={side} style={[st.row, { height: rowH }, side === "A" && st.rowLine]}>
        <View style={st.names}>
          <T style={[st.first, { fontSize: big ? 12 : 11 }]} numberOfLines={1}>{sideFirst(m, side).toUpperCase()}</T>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <T style={[st.last, { fontSize: big ? 22 : 17 }, done && !won && { color: D.mute }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{sideLast(m, side)}</T>
            {serving && <TennisBall size={big ? 26 : 20} />}
          </View>
        </View>
        {cols.map((c, k) => {
          const v = i === 0 ? c.a : c.b, o = i === 0 ? c.b : c.a;
          return (
            <View key={k} style={[st.cell, { width: big ? 46 : 36 }, c.current && { backgroundColor: D.cell }]}>
              <T style={[st.cellT, { fontSize: big ? 28 : 21 }, !c.current && v < o && { color: D.mute2, fontFamily: F.bold }]}>{v}</T>
            </View>
          );
        })}
        <View style={[st.pts, { width: big ? 92 : 66 }, { backgroundColor: side === "A" ? C.o : D.light }, pts === "" && { backgroundColor: D.cell }]}>
          <T style={[st.ptsT, { fontSize: pts === "WIN" ? (big ? 24 : 17) : big ? 50 : 34 }]} accessibilityLabel={`${sideFirst(m, side)} points ${pts || "none"}`}>{pts}</T>
        </View>
      </View>
    );
  };
  return (
    <View style={st.board}>
      <View style={[st.head, { paddingRight: 0 }]}>
        <T style={[st.headT, { flex: 1, paddingLeft: 16 }]}>PLAYER</T>
        {cols.map((c, k) => <T key={k} style={[st.headT, { width: big ? 46 : 36, textAlign: "center" }]}>{c.label}</T>)}
        <T style={[st.headT, { width: big ? 92 : 66, textAlign: "center" }]}>{m.format === "stb" ? "POINTS" : done ? "" : s.game === "game" ? "POINTS" : "TIE-BRK"}</T>
      </View>
      {row("A")}
      {row("B")}
    </View>
  );
}

const st = StyleSheet.create({
  board: { borderRadius: 24, overflow: "hidden", backgroundColor: D.board, borderWidth: 1, borderColor: D.line },
  head: { flexDirection: "row", alignItems: "center", height: 34, borderBottomWidth: 1, borderBottomColor: D.line },
  headT: { fontSize: 11, fontFamily: F.heavy, letterSpacing: 1.3, color: D.mute2 },
  row: { flexDirection: "row", alignItems: "stretch" },
  rowLine: { borderBottomWidth: 1, borderBottomColor: D.line },
  names: { flex: 1, justifyContent: "center", paddingLeft: 16, paddingRight: 6, minWidth: 0 },
  first: { color: D.mute, fontFamily: F.bold },
  last: { color: D.text, fontFamily: F.heavy, flexShrink: 1 },
  cell: { alignItems: "center", justifyContent: "center" },
  cellT: { color: D.text, fontFamily: F.heavy, fontVariant: ["tabular-nums"] },
  pts: { alignItems: "center", justifyContent: "center" },
  ptsT: { color: "#141414", fontFamily: F.heavy, fontVariant: ["tabular-nums"] },
});

/** S3: the court seen from above. Side 1 (orange) at the top, side 2 at the bottom, the green ball where
 *  the next serve comes from, and the points (or a break countdown, or the result) on the net. */
export function CourtView({ m, now, height }: { m: LiveMatch; now: number; height: number }) {
  const s = m.score;
  const live = m.status === "live" && !s.winner;
  const br = live ? m.breaks.find((b) => b.end === null) ?? null : null;
  const court = serveCourt(s);
  // side 1 faces down the screen, so its right-hand (deuce) court is on the screen's left
  const ballX = s.serverSide === "A" ? (court === "deuce" ? { left: "20%" as const } : { right: "20%" as const }) : (court === "deuce" ? { right: "20%" as const } : { left: "20%" as const });
  const line = "#E9E7E4";

  let overlay;
  if (br) {
    const plan = BREAKS[br.kind].seconds, elapsed = Math.max(0, now - br.start), left = plan ? plan * 1000 - elapsed : null;
    overlay = (
      <View style={[cv.pill, { backgroundColor: "#141414", paddingHorizontal: 20, paddingVertical: 10, alignItems: "center" }]}>
        <T style={{ color: C.o, fontFamily: F.heavy, fontSize: 12, letterSpacing: 1.2 }}>{BREAKS[br.kind].label.toUpperCase()}</T>
        <T style={{ color: D.text, fontFamily: F.heavy, fontSize: 40, fontVariant: ["tabular-nums"] }}>{left === null ? clock(elapsed) : left > 0 ? clock(left + 999) : "0:00"}</T>
      </View>
    );
  } else if (!live) {
    overlay = (
      <View style={[cv.pill, { backgroundColor: "#141414", paddingHorizontal: 20, paddingVertical: 12, alignItems: "center", maxWidth: "92%" }]}>
        <T style={{ color: C.o, fontFamily: F.heavy, fontSize: 12, letterSpacing: 1.2 }}>{s.winner ? "FINAL" : "MATCH ENDED"}</T>
        {s.winner && <T style={{ color: D.text, fontFamily: F.heavy, fontSize: 22, textAlign: "center" }} numberOfLines={2}>{sideFirst(m, s.winner)} {(s.winner === "A" ? m.teamA : m.teamB).length > 1 ? "win" : "wins"}</T>}
        {s.winner && <T style={{ color: D.mute, fontFamily: F.bold, fontSize: 16 }}>{scoreLine(s.sets, s.winner)}</T>}
      </View>
    );
  } else {
    overlay = (
      <View style={[cv.pill, { flexDirection: "row" }]} accessible accessibilityLabel={`Points: ${sideFirst(m, "A")} ${s.labels[0]}, ${sideFirst(m, "B")} ${s.labels[1]}`}>
        <T style={[cv.pts, { backgroundColor: C.o, color: "#141414" }]}>{s.labels[0]}</T>
        <T style={[cv.pts, { backgroundColor: "#141414", color: D.text }]}>{s.labels[1]}</T>
      </View>
    );
  }

  const tag = (side: Side) => (
    <View style={[cv.tagRow, side === "A" ? { top: "7%" } : { bottom: "7%" }]} pointerEvents="none">
      <View style={[cv.tag, { backgroundColor: side === "A" ? C.o : D.light }]}>
        <T style={cv.tagT} numberOfLines={1}>{sideFirst(m, side)}</T>
        {live && s.serverSide === side && <TennisBall size={20} outline label={null} />}
      </View>
    </View>
  );

  return (
    <View style={[cv.grass, { height }]}>
      <View style={[cv.court, { borderColor: line }]}>
        <View style={[cv.half, { top: 0, backgroundColor: "rgba(255,117,31,.16)" }]} />
        <View style={[cv.vline, { left: "12%", borderColor: line }]} />
        <View style={[cv.vline, { right: "12%", borderColor: line }]} />
        <View style={[cv.hline, { top: "23%", borderColor: line }]} />
        <View style={[cv.hline, { bottom: "23%", borderColor: line }]} />
        <View style={[cv.centre, { borderColor: line }]} />
        <View style={cv.net} />
        {tag("A")}
        {tag("B")}
        {live && !br && (
          <View style={[cv.ball, ballX, s.serverSide === "A" ? { top: -13 } : { bottom: -13 }]}
            accessible accessibilityLabel={`${sideFirst(m, s.serverSide)} serving from the ${court} court`}>
            <TennisBall size={24} label={null} />
          </View>
        )}
        <View style={cv.overlay} pointerEvents="none">{overlay}</View>
      </View>
    </View>
  );
}

const cv = StyleSheet.create({
  grass: { borderRadius: 26, backgroundColor: "#1B2A24", paddingVertical: 20, paddingHorizontal: 30 },
  court: { flex: 1, borderWidth: 3, borderRadius: 2 },
  half: { position: "absolute", left: 0, right: 0, height: "50%" },
  vline: { position: "absolute", top: 0, bottom: 0, borderLeftWidth: 2 },
  hline: { position: "absolute", left: "12%", right: "12%", borderTopWidth: 2 },
  centre: { position: "absolute", left: "50%", top: "23%", bottom: "23%", borderLeftWidth: 2 },
  net: { position: "absolute", left: -18, right: -18, top: "50%", height: 4, marginTop: -2, backgroundColor: "#F4F2EF" },
  tagRow: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  tag: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, maxWidth: "86%" },
  tagT: { color: "#141414", fontFamily: F.heavy, fontSize: 16, flexShrink: 1 },
  ball: { position: "absolute", width: 24, height: 24, marginHorizontal: -12 },
  overlay: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  pill: { borderRadius: 20, overflow: "hidden", elevation: 8, shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 15, shadowOffset: { width: 0, height: 10 } },
  pts: { fontFamily: F.heavy, fontSize: 60, lineHeight: 70, paddingHorizontal: 18, minWidth: 92, textAlign: "center", fontVariant: ["tabular-nums"] },
});
