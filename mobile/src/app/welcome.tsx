import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Btn, T } from "@/components/ui";
import { api } from "@/lib/api";
import { C, F } from "@/lib/theme";

const TICKER = "PLAY A MATCH  •  LOG THE SCORE  •  THEY CONFIRM IT  •  ";

/** The stadium LED band from the web landing page: the three steps, on a loop. */
function Ticker() {
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!w) return;
    let anim: Animated.CompositeAnimation | null = null;
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (still) return;
      anim = Animated.loop(Animated.timing(x, { toValue: -w, duration: w * 28, easing: Easing.linear, useNativeDriver: true }));
      anim.start();
    });
    return () => anim?.stop();
  }, [w, x]);
  return (
    <View style={st.ticker} accessibilityLabel="Play a match. Log the score. They confirm it.">
      {/* a very wide row so each copy is measured on one line instead of wrapping to the screen width */}
      <Animated.View style={{ flexDirection: "row", width: 6000, transform: [{ translateX: x }] }}>
        <T numberOfLines={1} style={st.tickT} onLayout={(e: any) => setW(e.nativeEvent.layout.width)}>{TICKER.repeat(3)}</T>
        <T numberOfLines={1} style={st.tickT}>{TICKER.repeat(3)}</T>
      </Animated.View>
    </View>
  );
}

export default function Welcome() {
  const ins = useSafeAreaInsets();
  const [stats, setStats] = useState<{ players: number; courts: number } | null>(null);
  useEffect(() => { api.get<{ players: number; courts: number }>("/public/stats").then(setStats).catch(() => {}); }, []);
  return (
    <View style={[st.wrap, { paddingTop: ins.top + 40, paddingBottom: ins.bottom + 28 }]}>
      <StatusBar style="light" />
      <View style={{ paddingHorizontal: 24 }}>
        <Image source={require("../../assets/logo-white.png")} style={{ width: 96, height: 96 }} />
        <T style={st.h1}>Your tennis.{"\n"}Your scores.{"\n"}Your crew.</T>
      </View>
      <Ticker />
      <View style={{ paddingHorizontal: 24 }}>
        <T style={st.sub}>Your scores, settled and on the leaderboard.</T>
        {stats && stats.players >= 20 && <T style={st.proof}>{stats.players} players at {stats.courts} court{stats.courts === 1 ? "" : "s"} already</T>}
        <Btn title="Create account" onPress={() => router.push("/signup")} style={{ marginTop: 18 }} />
        <Btn title="Log in" kind="dark" onPress={() => router.push("/login")} style={{ marginTop: 10, borderWidth: 1.5, borderColor: "#fff" }} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.ink, justifyContent: "space-between" },
  h1: { fontFamily: F.display, fontSize: 38, lineHeight: 46, color: "#fff", marginTop: 26 },
  ticker: { backgroundColor: C.o, paddingVertical: 12, overflow: "hidden" },
  tickT: { fontFamily: F.heavy, fontSize: 15, letterSpacing: 1.5, color: C.ink },
  sub: { color: "#ddd", fontSize: 16 },
  proof: { color: C.oPale, fontSize: 13, marginTop: 6, fontFamily: F.semibold },
});
