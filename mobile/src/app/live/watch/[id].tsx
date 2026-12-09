import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CaretLeft } from "phosphor-react-native";
import { useEffect } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { clock } from "@shared/live";
import { FORMATS, type Side } from "@shared/rules";
import { CourtView, D, setColumns } from "@/components/LiveBits";
import { fullName, Loading, T } from "@/components/ui";
import { nowLine, playing, sideFirst, useLiveMatch, useServerNow, type LiveMatch } from "@/lib/live";
import { C, F } from "@/lib/theme";

/** Spectator view (design S3): the court from above, the games table and what's happening now. */
export default function Watch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const winH = useWindowDimensions().height;
  const { m, err } = useLiveMatch(id, 2000); // spectators see each point within about 2 seconds
  const now = useServerNow(m, 1000);

  // keep the screen on while the match is live, so spectators don't have to keep tapping it;
  // once it's finished (or they leave this screen) the phone sleeps as normal
  const isLive = m?.status === "live";
  useEffect(() => {
    if (!isLive) return;
    const tag = `watch-${id}`;
    activateKeepAwakeAsync(tag).catch(() => {});
    return () => { deactivateKeepAwake(tag).catch(() => {}); };
  }, [isLive, id]);

  const back = (
    <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/live"))} accessibilityLabel="Back" style={st.back}>
      <CaretLeft size={22} weight="bold" color={D.text} />
    </Pressable>
  );
  if (!m) {
    return (
      <View style={{ flex: 1, backgroundColor: D.bg, paddingTop: insets.top + 8, paddingHorizontal: 16 }}>
        <StatusBar style="light" />
        <View style={st.top}>{back}</View>
        {err ? <T style={{ color: D.text, padding: 24, textAlign: "center" }}>{err}</T> : <Loading />}
      </View>
    );
  }

  const s = m.score;
  const done = !!s.winner || m.status !== "live";
  const stage = m.format === "stb" ? "Super tie-breaker" : done ? FORMATS[m.format].label : s.game === "tb" ? `Set ${s.sets.length + 1} · tie-break` : `Set ${s.sets.length + 1}`;

  return (
    <View style={{ flex: 1, backgroundColor: D.bg }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: insets.bottom + 28, gap: 14 }}>
        <View style={st.top}>
          {back}
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={st.meta} numberOfLines={1}>{m.court.name} · {stage}</T>
            <T style={st.title} numberOfLines={1} accessibilityRole="header">{sideFirst(m, "A")} v {sideFirst(m, "B")}</T>
          </View>
          {m.status === "live"
            ? <T style={st.clock} accessibilityLabel={`Live, playing time ${clock(playing(m, now))}`}>● {clock(playing(m, now))}</T>
            : <T style={st.final}>{m.status === "finished" ? "FINAL" : "ENDED"}</T>}
        </View>

        <CourtView m={m} now={now} height={Math.round(Math.min(560, Math.max(360, winH * 0.6)))} />

        <GamesTable m={m} />
        <T style={st.now} accessibilityLiveRegion="polite">{nowLine(m)}</T>

        <T style={{ color: D.mute, fontSize: 14, textAlign: "center" }}>
          Umpire: <T style={{ color: D.text, fontFamily: F.bold }}>{m.umpire.first} {m.umpire.last}</T>
          {m.status === "finished" ? " · on the players' records" : ""}
        </T>
      </ScrollView>
    </View>
  );
}

/** Full names with games per set; the set being played is highlighted in orange. */
function GamesTable({ m }: { m: LiveMatch }) {
  const s = m.score;
  const cols = m.format === "stb"
    ? [{ label: "POINTS", a: s.sets[0]?.[0] ?? s.points[0], b: s.sets[0]?.[1] ?? s.points[1], current: !s.winner && m.status === "live" }]
    : setColumns(m).length ? setColumns(m) : s.sets.map((x, i) => ({ label: `S${i + 1}`, a: x[0], b: x[1], current: false }));
  const row = (side: Side) => {
    const i = side === "A" ? 0 : 1;
    const people = side === "A" ? m.teamA : m.teamB;
    return (
      <View style={st.tRow} key={side}>
        <View style={[st.bar, { backgroundColor: side === "A" ? C.o : D.mute2 }]} />
        <T style={[st.tName, s.winner && s.winner !== side && { color: D.mute }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
          {people.map(fullName).join(" & ")}
        </T>
        {cols.map((c, k) => {
          const v = i === 0 ? c.a : c.b, o = i === 0 ? c.b : c.a;
          return <T key={k} style={[st.tCell, c.label === "POINTS" && { width: 64 }, c.current ? { color: C.o } : v < o ? { color: D.mute2, fontFamily: F.bold } : null]}>{v}</T>;
        })}
      </View>
    );
  };
  return (
    <View style={st.table}>
      <View style={st.tRow}>
        <T style={[st.tHead, { flex: 1, textAlign: "left", paddingLeft: 14 }]}>{m.format === "stb" ? "" : "GAMES"}</T>
        {cols.map((c, k) => <T key={k} style={[st.tHead, c.label === "POINTS" && { width: 64 }]}>{c.label.replace(/^S(\d)$/, "SET $1")}</T>)}
      </View>
      {row("A")}
      {row("B")}
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  back: { width: 44, height: 44, borderRadius: 14, backgroundColor: D.card2, alignItems: "center", justifyContent: "center" },
  meta: { color: D.mute, fontSize: 12 },
  title: { color: D.text, fontFamily: F.heavy, fontSize: 17 },
  clock: { color: C.o, fontFamily: F.heavy, fontSize: 15, fontVariant: ["tabular-nums"] },
  final: { color: D.mute, fontFamily: F.heavy, fontSize: 12, letterSpacing: 1 },
  table: { backgroundColor: D.card, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 16, gap: 6 },
  tRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  tHead: { width: 48, textAlign: "center", color: D.mute2, fontSize: 11, fontFamily: F.bold, letterSpacing: 0.6 },
  bar: { width: 4, height: 22, borderRadius: 2 },
  tName: { flex: 1, color: D.text, fontFamily: F.heavy, fontSize: 17 },
  tCell: { width: 48, textAlign: "center", color: D.text, fontFamily: F.heavy, fontSize: 22, fontVariant: ["tabular-nums"] },
  now: { color: C.o, fontFamily: F.heavy, fontSize: 16, textAlign: "center" },
});
