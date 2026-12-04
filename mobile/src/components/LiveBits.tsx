import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import type { Side } from "@shared/rules";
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
