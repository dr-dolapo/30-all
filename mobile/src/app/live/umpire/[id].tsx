import * as Haptics from "expo-haptics";
import { useKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ArrowCounterClockwise, Pause } from "phosphor-react-native";
import { useRef, useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BREAKS, clock, liveScore, type BreakKind } from "@shared/live";
import { FORMATS, scoreLine, type Side } from "@shared/rules";
import { D, setColumns, TennisBall } from "@/components/LiveBits";
import { Loading, T, useUi } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { nowLine, openBreak, playing, sideFirst, useLiveMatch, useServerNow, type LiveMatch } from "@/lib/live";
import { C, F } from "@/lib/theme";

export default function Umpire() {
  useKeepAwake(); // the screen stays on while umpiring
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { toast, confirm } = useUi();
  const { m, setM, err, reload } = useLiveMatch(id, null);
  const now = useServerNow(m, 500);
  const busy = useRef(false);
  const [breakMenu, setBreakMenu] = useState(false);

  if (!m) return <View style={{ flex: 1, backgroundColor: D.bg, justifyContent: "center" }}><StatusBar style="light" />{err ? <T style={{ color: D.text, textAlign: "center", padding: 24 }}>{err}</T> : <Loading />}</View>;

  const s = m.score;
  const br = openBreak(m);
  const over = !!s.winner;
  const ended = m.status !== "live";

  /** Sends an umpire action. Points and undo show straight away; the server's answer then replaces the guess. */
  const act = async (body: Record<string, unknown>, guess?: LiveMatch) => {
    if (busy.current) return;
    busy.current = true;
    if (guess) setM(guess);
    try {
      const next = await api.post<LiveMatch>(`/live/${m.id}/action`, { ...body, version: m.version });
      setM(next);
      return next;
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "That didn't go through. Try again.");
      await reload();
    } finally { busy.current = false; }
  };
  const withPoints = (points: string): LiveMatch => ({
    ...m, points, score: liveScore({ format: m.format, teamA: m.teamA.map((p) => p.id), teamB: m.teamB.map((p) => p.id), serveOrder: m.serveOrder }, points),
  });

  const point = (side: Side) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    act({ action: "point", side }, withPoints(m.points + side));
  };
  const undo = () => {
    if (br) return act({ action: "undo" });
    if (!m.points) return;
    act({ action: "undo" }, withPoints(m.points.slice(0, -1)));
  };
  const startBreak = (kind: BreakKind) => { setBreakMenu(false); act({ action: "break", kind }); };
  const save = async () => {
    const done = await act({ action: "save" });
    if (done?.status === "finished") { toast("Result saved. It's on both players' records now."); router.replace(`/live/watch/${m.id}`); }
  };
  const endMatch = () => over
    ? confirm({ title: "Save the result?", body: `${sideFirst(m, s.winner!)} won ${scoreLine(s.sets, s.winner!)}. Saving puts it on everyone's record.`, ok: "Save result", onOk: save })
    : confirm({ title: "End without a result?", body: "The match stops being LIVE and nothing is recorded. This can't be undone.", ok: "End match", danger: true,
      onOk: async () => { const x = await act({ action: "abandon" }); if (x) router.replace("/live"); } });

  const cols = setColumns(m);
  const row = (side: Side) => {
    const i = side === "A" ? 0 : 1;
    const serving = !over && !ended && s.serverSide === side;
    return (
      <View style={[st.row, side === "A" && { borderBottomWidth: 1, borderBottomColor: D.line }]}>
        <View style={[st.bar, { backgroundColor: side === "A" ? C.o : D.mute2 }]} />
        <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minWidth: 0 }}>
          <T style={st.rowName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{sideFirst(m, side)}</T>
          {serving && <TennisBall size={30} />}
        </View>
        {cols.map((c, k) => (
          <View key={k} style={[st.set, c.current && { backgroundColor: D.charcoal }]}>
            <T style={[st.setT, !c.current && (i === 0 ? c.a < c.b : c.b < c.a) && { color: D.mute2 }]}>{i === 0 ? c.a : c.b}</T>
          </View>
        ))}
        <T style={[st.pts, { color: side === "A" ? C.o : D.text }]} accessibilityLabel={`${sideFirst(m, side)} points ${s.labels[i]}`}>
          {m.format === "stb" && over ? String(s.sets[0][i]) : over ? (s.winner === side ? "✓" : "") : s.labels[i]}
        </T>
      </View>
    );
  };

  const bigButton = (side: Side) => {
    const serving = s.serverSide === side;
    return (
      <Pressable onPress={() => point(side)} accessibilityRole="button" accessibilityLabel={`Point to ${sideFirst(m, side)}${serving ? ", serving" : ""}`}
        style={({ pressed }) => [st.big, { backgroundColor: side === "A" ? C.o : D.light }, pressed && { transform: [{ scale: 0.97 }], opacity: 0.92 }]}>
        <T style={st.bigPlus}>+</T>
        <T style={st.bigName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{sideFirst(m, side)}</T>
        {serving && <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 }}><TennisBall size={40} outline label={null} /><T style={st.servingT}>Serving</T></View>}
      </Pressable>
    );
  };

  let main;
  if (ended) {
    main = <View style={st.panel}><T style={st.panelT}>{m.status === "finished" ? "Result saved" : "Match ended"}</T></View>;
  } else if (br) {
    const plan = BREAKS[br.kind].seconds;
    const elapsed = Math.max(0, now - br.start);
    const left = plan ? plan * 1000 - elapsed : null;
    main = (
      <View style={st.panel}>
        <T style={st.breakKind}>BREAK · {BREAKS[br.kind].label.toUpperCase()}</T>
        <T style={[st.countdown, left !== null && left < 0 && { color: C.o }]} accessibilityLiveRegion="polite">
          {left === null ? clock(elapsed) : left >= 0 ? clock(left + 999) : `+${clock(-left)}`}
        </T>
        <T style={{ color: D.mute, marginBottom: 12 }}>{left === null ? "No time limit" : left >= 0 ? `of ${clock(plan! * 1000)}` : "Time's up"}</T>
        {plan && <View style={st.track}><View style={[st.fill, { width: `${Math.min(100, (elapsed / (plan * 1000)) * 100)}%` }]} /></View>}
        <View style={st.kinds}>
          {(Object.keys(BREAKS) as BreakKind[]).map((k) => (
            <Pressable key={k} onPress={() => k !== br.kind && act({ action: "break", kind: k })} accessibilityRole="radio" accessibilityState={{ selected: k === br.kind }}
              style={[st.kind, k === br.kind && { borderColor: C.o, backgroundColor: "rgba(255,117,31,.12)" }]}>
              <T style={[st.kindT, k === br.kind && { color: D.text }]}>{BREAKS[k].label}{BREAKS[k].seconds ? ` ${BREAKS[k].seconds! >= 180 ? BREAKS[k].seconds! / 60 + " min" : BREAKS[k].seconds + " s"}` : ""}</T>
            </Pressable>
          ))}
        </View>
        <Pressable onPress={() => act({ action: "resume" })} style={st.resume} accessibilityRole="button"><T style={st.resumeT}>Resume play</T></Pressable>
      </View>
    );
  } else if (over) {
    main = (
      <View style={st.panel}>
        <T style={st.breakKind}>GAME, SET AND MATCH</T>
        <T style={st.winT}>{sideFirst(m, s.winner!)} {(s.winner === "A" ? m.teamA : m.teamB).length > 1 ? "win" : "wins"}</T>
        <T style={{ color: D.mute, fontSize: 18, fontFamily: F.bold, marginBottom: 16 }}>{scoreLine(s.sets, s.winner!)}</T>
        <Pressable onPress={save} style={st.resume} accessibilityRole="button"><T style={st.resumeT}>Save result</T></Pressable>
        <T style={{ color: D.mute2, fontSize: 13, marginTop: 10, textAlign: "center" }}>Saved straight onto the players' records. Tapped the last point by mistake? Use Undo.</T>
      </View>
    );
  } else {
    main = (
      <View style={{ gap: 10 }}>
        {s.suggestedBreak && (
          <Pressable onPress={() => startBreak(s.suggestedBreak!)} style={st.suggest} accessibilityRole="button">
            <Pause size={20} weight="bold" color={C.o} />
            <T style={st.suggestT}>Start {BREAKS[s.suggestedBreak].label.toLowerCase()} · {BREAKS[s.suggestedBreak].seconds} s</T>
          </Pressable>
        )}
        <View style={{ flexDirection: "row", gap: 10 }}>{bigButton("A")}{bigButton("B")}</View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: D.bg, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12, paddingHorizontal: 16, gap: 12 }}>
      <StatusBar style="light" />
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Pressable hitSlop={10} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Leave the umpire screen (the match stays live)">
          <T style={{ color: C.o, fontFamily: F.heavy, fontSize: 12, letterSpacing: 1.2 }}>‹ ● UMPIRING</T>
        </Pressable>
        {!ended && <Pressable onPress={endMatch} style={st.endBtn} accessibilityRole="button"><T style={{ color: D.text, fontFamily: F.bold, fontSize: 14 }}>End match</T></Pressable>}
      </View>
      <View>
        <T style={st.h1} accessibilityRole="header">{m.type === "doubles" ? "Doubles" : "Singles"} · {FORMATS[m.format].label}</T>
        <T style={{ color: D.mute, fontSize: 13 }} numberOfLines={1}>{m.court.name}</T>
      </View>

      <View style={st.board}>
        <View style={st.boardHead}>
          <T style={[st.headT, { flex: 1 }]} />
          {cols.map((c, k) => <T key={k} style={[st.headT, { width: 36, textAlign: "center" }]}>{c.label}</T>)}
          <T style={[st.headT, { width: 82, textAlign: "right" }]}>{s.game === "game" ? "POINTS" : "TIE-BREAK"}</T>
        </View>
        {row("A")}
        {row("B")}
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <View style={st.chip}><T style={st.chipL}>PLAYING TIME{br ? " · PAUSED" : ""}</T><T style={st.chipV}>{clock(playing(m, now))}</T></View>
        <View style={st.chip}><T style={st.chipL}>NOW</T><T style={[st.chipV, { fontSize: 16, color: C.o, paddingTop: 3 }]} numberOfLines={2}>{nowLine(m)}</T></View>
      </View>

      <View style={{ flex: 1, justifyContent: "flex-end" }}>{main}</View>

      {!ended && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Pressable onPress={undo} disabled={!br && !m.points} style={[st.foot, { flex: 2 }, !br && !m.points && { opacity: 0.4 }]} accessibilityRole="button">
            <ArrowCounterClockwise size={22} weight="bold" color={D.text} />
            <T style={st.footT}>{br ? "Cancel break" : "Undo last point"}</T>
          </Pressable>
          <Pressable onPress={() => setBreakMenu(true)} disabled={!!br || over} style={[st.foot, st.breakBtn, { flex: 1 }, (!!br || over) && { opacity: 0.4 }]} accessibilityRole="button">
            <T style={[st.footT, { color: C.o }]}>Break</T>
          </Pressable>
        </View>
      )}

      <Modal visible={breakMenu} transparent animationType="slide" onRequestClose={() => setBreakMenu(false)}>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,.55)" }} onPress={() => setBreakMenu(false)} accessibilityLabel="Close" />
        <View style={[st.menu, { paddingBottom: insets.bottom + 20 }]}>
          <T style={[st.h1, { marginBottom: 6 }]}>Start a break</T>
          <T style={{ color: D.mute, marginBottom: 14 }}>The playing time pauses until you resume.</T>
          {(Object.keys(BREAKS) as BreakKind[]).map((k) => (
            <Pressable key={k} onPress={() => startBreak(k)} style={st.menuItem} accessibilityRole="button">
              <T style={{ color: D.text, fontFamily: F.bold, fontSize: 18 }}>{BREAKS[k].label}</T>
              <T style={{ color: D.mute }}>{BREAKS[k].seconds ? clock(BREAKS[k].seconds! * 1000) : "No limit"}</T>
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}

const st = StyleSheet.create({
  h1: { color: D.text, fontFamily: F.heavy, fontSize: 24 },
  endBtn: { height: 38, paddingHorizontal: 14, borderRadius: 12, backgroundColor: D.card2, justifyContent: "center" },
  board: { backgroundColor: D.card, borderWidth: 1, borderColor: "#26272C", borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10 },
  boardHead: { flexDirection: "row", alignItems: "center", gap: 6, paddingBottom: 2 },
  headT: { color: D.mute2, fontSize: 11, fontFamily: F.bold, letterSpacing: 0.7 },
  row: { flexDirection: "row", alignItems: "center", gap: 6, paddingVertical: 8, minHeight: 60 },
  bar: { width: 4, height: 24, borderRadius: 2, marginRight: 4 },
  rowName: { color: D.text, fontFamily: F.heavy, fontSize: 19, flexShrink: 1 },
  set: { width: 36, borderRadius: 8, paddingVertical: 3, alignItems: "center" },
  setT: { color: D.text, fontFamily: F.heavy, fontSize: 18, fontVariant: ["tabular-nums"] },
  pts: { width: 82, textAlign: "right", fontFamily: F.heavy, fontSize: 44, lineHeight: 50, fontVariant: ["tabular-nums"] },
  chip: { flex: 1, backgroundColor: D.card, borderRadius: 16, paddingVertical: 10, paddingHorizontal: 14 },
  chipL: { color: D.mute2, fontSize: 11, fontFamily: F.bold, letterSpacing: 0.7 },
  chipV: { color: D.text, fontSize: 22, fontFamily: F.heavy, fontVariant: ["tabular-nums"] },
  big: { flex: 1, height: 220, borderRadius: 28, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
  bigPlus: { color: "#141414", fontFamily: F.heavy, fontSize: 54, lineHeight: 58 },
  bigName: { color: "#141414", fontFamily: F.heavy, fontSize: 24 },
  servingT: { color: "#141414", fontFamily: F.heavy, fontSize: 14 },
  suggest: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 56, borderRadius: 16, borderWidth: 1.5, borderColor: C.o, backgroundColor: "rgba(255,117,31,.1)" },
  suggestT: { color: C.o, fontFamily: F.heavy, fontSize: 16 },
  foot: { height: 64, borderRadius: 18, backgroundColor: D.card2, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  footT: { color: D.text, fontFamily: F.heavy, fontSize: 17 },
  breakBtn: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: C.o },
  panel: { backgroundColor: "#1A1B1F", borderRadius: 26, borderWidth: 1, borderColor: "#2E2F35", padding: 18, alignItems: "center" },
  panelT: { color: D.text, fontFamily: F.heavy, fontSize: 22, paddingVertical: 20 },
  breakKind: { color: C.o, fontFamily: F.heavy, fontSize: 13, letterSpacing: 1.3 },
  countdown: { color: D.text, fontFamily: F.heavy, fontSize: 64, fontVariant: ["tabular-nums"], marginTop: 4 },
  track: { alignSelf: "stretch", height: 8, borderRadius: 4, backgroundColor: D.charcoal, overflow: "hidden", marginBottom: 14 },
  fill: { height: 8, backgroundColor: C.o },
  kinds: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignSelf: "stretch", marginBottom: 14 },
  kind: { flexBasis: "48%", flexGrow: 1, height: 46, borderRadius: 14, borderWidth: 1.5, borderColor: "#3A3B40", alignItems: "center", justifyContent: "center" },
  kindT: { color: D.mute, fontFamily: F.bold, fontSize: 14 },
  resume: { alignSelf: "stretch", height: 72, borderRadius: 22, backgroundColor: C.o, alignItems: "center", justifyContent: "center" },
  resumeT: { color: "#141414", fontFamily: F.heavy, fontSize: 21 },
  winT: { color: D.text, fontFamily: F.heavy, fontSize: 30, marginTop: 6, textAlign: "center" },
  menu: { backgroundColor: "#1A1B1F", borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20 },
  menuItem: { height: 64, borderRadius: 16, backgroundColor: D.card2, paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
});
