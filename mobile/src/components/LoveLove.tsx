import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { F } from "@/lib/theme";

const AText = Animated.createAnimatedComponent(SvgText);
const AG = Animated.createAnimatedComponent(G);

/** keyframes as [time 0–1, opacity] → a looping Animated sequence */
function loop(v: Animated.Value, total: number, frames: Array<[number, number]>, delay = 0) {
  const steps = frames.slice(1).map(([t, o], i) => Animated.timing(v, { toValue: o, duration: (t - frames[i][0]) * total, easing: Easing.linear, useNativeDriver: false }));
  return Animated.sequence([Animated.delay(delay), Animated.loop(Animated.sequence(steps))]);
}
const FLICK: Array<[number, number]> = [[0, 1], [0.86, 1], [0.88, 0.25], [0.9, 1], [0.92, 0.4], [0.94, 1], [1, 1]];

/**
 * Matches tab empty state, the approved "Love-Love scoreboard": colon blinks (1.2 s, stepped),
 * the two zeros flicker (3.2 s, second one 0.9 s later). Still when Reduce Motion is on.
 */
export function LoveLove() {
  const blink = useRef(new Animated.Value(1)).current, f1 = useRef(new Animated.Value(1)).current, f2 = useRef(new Animated.Value(1)).current;
  const [still, setStill] = useState(false);
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setStill).catch(() => {}); }, []);
  useEffect(() => {
    if (still) return;
    const anims = [
      Animated.loop(Animated.sequence([Animated.timing(blink, { toValue: 0.15, duration: 0, useNativeDriver: false }), Animated.delay(600), Animated.timing(blink, { toValue: 1, duration: 0, useNativeDriver: false }), Animated.delay(600)])),
      loop(f1, 3200, FLICK), loop(f2, 3200, FLICK, 900),
    ];
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [still]);

  return (
    <View style={st.wrap}>
      <Svg width={120} height={100} viewBox="0 0 240 200" accessibilityLabel="Scoreboard reading 0–0">
        <Rect x={58} y={146} width={8} height={40} fill="#B5B0AA" />
        <Rect x={174} y={146} width={8} height={40} fill="#B5B0AA" />
        <Line x1={24} y1={186} x2={216} y2={186} stroke="#1A1A1A" strokeWidth={3} strokeLinecap="round" />
        <Rect x={28} y={30} width={184} height={120} rx={14} fill="#DDD9D3" />
        <Rect x={40} y={42} width={160} height={96} rx={8} fill="#F3F1EE" />
        <SvgText x={80} y={62} textAnchor="middle" fontFamily={F.bold} fontSize={14} letterSpacing={1.5} fill="#6B6661">YOU</SvgText>
        <SvgText x={160} y={62} textAnchor="middle" fontFamily={F.bold} fontSize={14} letterSpacing={1.5} fill="#6B6661">OPP</SvgText>
        <AText x={80} y={122} textAnchor="middle" fontFamily={F.heavy} fontSize={50} fill="#FF751F" opacity={f1 as any}>0</AText>
        <AText x={160} y={122} textAnchor="middle" fontFamily={F.heavy} fontSize={50} fill="#FF751F" opacity={f2 as any}>0</AText>
        <AG opacity={blink as any}>
          <Circle cx={120} cy={92} r={4} fill="#1A1A1A" />
          <Circle cx={120} cy={110} r={4} fill="#1A1A1A" />
        </AG>
      </Svg>
      <Text style={st.h}>Still Love-Love</Text>
      <Text style={st.p}>
        Log a match now
      </Text>
      {/* the hand-drawn arrow from "match" down toward the + button */}
      <View pointerEvents="none" style={st.arrow}>
        <Svg width={112.5} height={135} viewBox="0 0 150 180" style={{ overflow: "visible" }}>
          <Path d="M0 6 C -2 44, 34 72, 70 96 C 100 116, 112 152, 134 174" fill="none" stroke="#8E8D8D" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M116 169 Q 125 172, 134 174 Q 132 165, 129 156" fill="none" stroke="#8E8D8D" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { alignItems: "center", paddingTop: 48, paddingBottom: 150 },
  h: { fontFamily: F.bold, fontSize: 17, color: "#8E8D8D", marginTop: 8 },
  p: { fontFamily: F.regular, fontSize: 13, color: "#555", marginTop: 5 },
  // starts just under "match" (centre of the subtext + a little right)
  arrow: { position: "absolute", top: 48 + 100 + 8 + 24 + 5 + 18, left: "50%", marginLeft: -4 },
});
