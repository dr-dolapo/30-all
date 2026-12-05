import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { CaretLeft } from "phosphor-react-native";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BREAKS, clock } from "@shared/live";
import { FORMATS, scoreLine } from "@shared/rules";
import { D, LiveBoard } from "@/components/LiveBits";
import { Loading, T } from "@/components/ui";
import { nowLine, openBreak, playing, sideFirst, useLiveMatch, useServerNow } from "@/lib/live";
import { C, F } from "@/lib/theme";

export default function Watch() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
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

  const header = (
    <View style={st.top}>
      <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/live"))} accessibilityLabel="Back" style={st.back}>
        <CaretLeft size={22} weight="bold" color={D.text} />
      </Pressable>
      <T style={st.meta} numberOfLines={1}>{m ? `${m.court.name} · ${FORMATS[m.format].label}` : ""}</T>
      {m && (m.status === "live"
        ? <View style={st.liveBadge}><T style={st.liveT}>LIVE</T></View>
        : <T style={{ color: D.mute, fontFamily: F.heavy, fontSize: 12 }}>{m.status === "finished" ? "FINAL" : "ENDED"}</T>)}
    </View>
  );
  if (!m) return <View style={{ flex: 1, backgroundColor: D.bg, paddingTop: insets.top + 8, paddingHorizontal: 16 }}><StatusBar style="light" />{header}{err ? <T style={{ color: D.text, padding: 24, textAlign: "center" }}>{err}</T> : <Loading />}</View>;

  const s = m.score, br = openBreak(m);
  let nowCard = <T style={st.nowV}>{nowLine(m)}</T>;
  if (br && m.status === "live") {
    const plan = BREAKS[br.kind].seconds, elapsed = Math.max(0, now - br.start);
    const left = plan ? plan * 1000 - elapsed : null;
    nowCard = <><T style={st.nowV}>{BREAKS[br.kind].label}</T><T style={[st.nowV, { fontSize: 28 }]}>{left === null ? clock(elapsed) : left > 0 ? clock(left + 999) : "Any moment"}</T></>;
  }

  return (
    <View style={{ flex: 1, backgroundColor: D.bg }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingHorizontal: 16, paddingBottom: insets.bottom + 28, gap: 18 }}>
        {header}
        <LiveBoard m={m} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <View style={st.card}>
            <T style={st.cardL}>PLAYING TIME</T>
            <T style={st.time}>{clock(playing(m, now))}</T>
          </View>
          <View style={[st.card, st.nowCard]}>
            <T style={[st.cardL, { color: "#141414" }]}>{s.winner ? "RESULT" : "NOW"}</T>
            {nowCard}
            {s.winner && <T style={{ color: "#141414", fontFamily: F.bold, marginTop: 2 }}>{scoreLine(s.sets, s.winner)}</T>}
          </View>
        </View>
        {m.type === "doubles" && !s.winner && m.status === "live" && (
          <T style={{ color: D.mute, fontSize: 14 }}>Serving: <T style={{ color: D.text, fontFamily: F.bold }}>{[...m.teamA, ...m.teamB].find((p) => p.id === s.server)?.first}</T></T>
        )}
        <View style={{ gap: 4 }}>
          <T style={st.cardL}>UMPIRE</T>
          <T style={{ color: D.text, fontFamily: F.bold, fontSize: 16 }}>{m.umpire.first} {m.umpire.last}</T>
        </View>
        {m.status === "finished" && (
          <T style={{ color: D.mute, fontSize: 14 }}>This result is on {sideFirst(m, "A")} and {sideFirst(m, "B")}'s records.</T>
        )}
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 10 },
  back: { width: 44, height: 44, borderRadius: 14, backgroundColor: D.card2, alignItems: "center", justifyContent: "center" },
  meta: { flex: 1, color: D.mute, fontSize: 13 },
  liveBadge: { backgroundColor: C.o, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 5 },
  liveT: { color: "#141414", fontFamily: F.heavy, fontSize: 12 },
  card: { flex: 1, backgroundColor: D.card, borderRadius: 18, padding: 14 },
  nowCard: { backgroundColor: C.o },
  cardL: { color: D.mute2, fontSize: 11, fontFamily: F.bold, letterSpacing: 0.9 },
  time: { color: D.text, fontFamily: F.heavy, fontSize: 32, fontVariant: ["tabular-nums"] },
  nowV: { color: "#141414", fontFamily: F.heavy, fontSize: 21, lineHeight: 25, paddingTop: 4 },
});
