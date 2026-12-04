import { router, useFocusEffect } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { ClipboardText, Eye, Lock } from "phosphor-react-native";
import { useCallback, useRef, useState, type ComponentRef } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FORMATS } from "@shared/rules";
import { D, LiveBoard } from "@/components/LiveBits";
import { T, useUi } from "@/components/ui";
import { api } from "@/lib/api";
import { clockOf, openBreak, type LiveList, type LiveMatch } from "@/lib/live";
import { C, F } from "@/lib/theme";

export default function LiveTab() {
  const top = useSafeAreaInsets().top;
  const { toast } = useUi();
  const [data, setData] = useState<LiveList | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const listY = useRef(0);

  const load = useCallback(() => api.get<LiveList>("/live").then(setData).catch(() => {}), []);
  useFocusEffect(useCallback(() => { load(); const t = setInterval(load, 5000); return () => clearInterval(t); }, [load]));

  const live = data?.matches.filter((m) => m.status === "live") ?? [];
  const recent = data?.matches.filter((m) => m.status !== "live") ?? [];

  const watch = () => {
    if (live.length === 1) router.push(`/live/watch/${live[0].id}`);
    else if (!live.length) toast("No matches are live right now. Pull down to check again.");
    else scroll.current?.scrollTo({ y: listY.current - 12, animated: true });
  };
  const umpire = () => {
    if (!data?.canUmpire) return toast("Only umpires and admins can umpire a match. Ask an admin if you'd like to.");
    if (data.mine) return router.push(`/live/umpire/${data.mine}`);
    router.push("/live/setup");
  };

  const card = (m: LiveMatch) => {
    const br = openBreak(m);
    return (
      <Pressable key={m.id} onPress={() => router.push(`/live/watch/${m.id}`)} accessibilityRole="button"
        accessibilityLabel={`Watch ${m.teamA.map((p) => p.first).join(" and ")} against ${m.teamB.map((p) => p.first).join(" and ")}`}
        style={({ pressed }) => [{ gap: 8, opacity: pressed ? 0.85 : 1 }]}>
        <View style={st.meta}>
          <T style={st.metaT} numberOfLines={1}>{m.court.name} · {FORMATS[m.format].label}{m.type === "doubles" ? " · Doubles" : ""}</T>
          <T style={[st.metaT, { color: m.status === "live" ? C.o : D.mute, fontFamily: F.bold, flexShrink: 0 }]}>
            {m.status === "live" ? (br ? "On a break" : `● ${clockOf(m)}`) : m.status === "finished" ? "Final" : "Ended"}
          </T>
        </View>
        <LiveBoard m={m} big={false} />
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: D.bg }}>
      <StatusBar style="light" />
      <ScrollView ref={scroll} contentContainerStyle={{ paddingTop: top + 16, paddingHorizontal: 20, paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.o} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <View style={st.dot} />
          <T style={st.h1} accessibilityRole="header">LIVE</T>
        </View>
        <T style={st.sub}>Follow a match point by point, or umpire one.</T>

        {data?.mine && (
          <Pressable onPress={() => router.push(`/live/umpire/${data.mine}`)} style={st.resume} accessibilityRole="button">
            <T style={{ color: "#141414", fontFamily: F.heavy, fontSize: 16 }}>You're umpiring a match</T>
            <T style={{ color: "#141414", fontFamily: F.bold }}>Resume →</T>
          </Pressable>
        )}

        <View style={{ gap: 12, marginTop: 22 }}>
          <Pressable onPress={watch} accessibilityRole="button" style={({ pressed }) => [st.choice, { backgroundColor: C.o, borderColor: C.o }, pressed && { opacity: 0.9 }]}>
            <Eye size={40} color="#141414" />
            <View style={{ flex: 1, gap: 4 }}>
              <T style={[st.choiceT, { color: "#141414" }]}>Watch a match</T>
              <T style={{ color: "#141414", fontFamily: F.medium, fontSize: 14 }}>{live.length ? `${live.length} live now` : "Live scores, big and clear"}</T>
            </View>
          </Pressable>
          <Pressable onPress={umpire} accessibilityRole="button" accessibilityState={{ disabled: !data?.canUmpire }}
            style={({ pressed }) => [st.choice, pressed && { opacity: 0.9 }, data && !data.canUmpire && { opacity: 0.55 }]}>
            {data && !data.canUmpire ? <Lock size={40} color={D.mute} /> : <ClipboardText size={40} color={C.o} />}
            <View style={{ flex: 1, gap: 4 }}>
              <T style={st.choiceT}>Umpire a match</T>
              <T style={{ color: D.mute, fontFamily: F.medium, fontSize: 14 }}>{data?.mine ? "Back to your match" : "Umpires and admins only"}</T>
            </View>
          </Pressable>
        </View>

        <View onLayout={(e) => { listY.current = e.nativeEvent.layout.y; }}>
          <T style={st.h2}>Live now · {live.length}</T>
          {data && !live.length && <T style={st.empty}>No matches are being played right now.</T>}
          <View style={{ gap: 18 }}>{live.map(card)}</View>
          {recent.length > 0 && <>
            <T style={st.h2}>Just finished</T>
            <View style={{ gap: 18 }}>{recent.map(card)}</View>
          </>}
        </View>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: C.o, borderWidth: 4, borderColor: "rgba(255,117,31,.3)" },
  h1: { color: D.text, fontFamily: F.display, fontSize: 30, letterSpacing: 0.6 },
  sub: { color: D.mute, fontSize: 15, marginTop: 4 },
  resume: { marginTop: 18, backgroundColor: D.ball, borderRadius: 16, padding: 16, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  choice: { minHeight: 112, borderRadius: 22, borderWidth: 1.5, borderColor: "#3A3B40", backgroundColor: D.card2, padding: 22, flexDirection: "row", alignItems: "center", gap: 16 },
  choiceT: { color: D.text, fontFamily: F.heavy, fontSize: 22 },
  h2: { color: D.mute, fontFamily: F.heavy, fontSize: 13, letterSpacing: 1, textTransform: "uppercase", marginTop: 28, marginBottom: 12 },
  empty: { color: D.mute, fontSize: 15, paddingVertical: 8 },
  meta: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
  metaT: { color: D.mute, fontSize: 12.5, flexShrink: 1 },
});
