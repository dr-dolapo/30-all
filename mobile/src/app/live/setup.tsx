import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { CaretLeft, Plus } from "phosphor-react-native";
import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FORMATS, type FormatKey } from "@shared/rules";
import { D, TennisBall } from "@/components/LiveBits";
import { PlayerPicker } from "@/components/MatchSheets";
import { Avatar, ErrorText, fullName, SelectField, T } from "@/components/ui";
import { api, type CourtRef, type PublicUser } from "@/lib/api";
import type { LiveMatch } from "@/lib/live";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

type Slot = "a0" | "a1" | "b0" | "b1";

export default function LiveSetup() {
  const top = useSafeAreaInsets().top, bottom = useSafeAreaInsets().bottom;
  const { me } = useSession();
  const [type, setType] = useState<"singles" | "doubles">("singles");
  const [format, setFormat] = useState<FormatKey>("bo3");
  const [courts, setCourts] = useState<CourtRef[]>([]);
  const home = me?.courts.find((c) => c.role === "home" && c.status === "approved");
  const [courtId, setCourtId] = useState(home?.id ?? "");
  const [people, setPeople] = useState<Record<Slot, PublicUser | null>>({ a0: null, a1: null, b0: null, b1: null });
  const [picker, setPicker] = useState<Slot | null>(null);
  const [first, setFirst] = useState("");
  const [otherFirst, setOtherFirst] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { api.get<CourtRef[]>("/ref/courts").then(setCourts).catch(() => {}); }, []);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const serveY = useRef(0);

  const isD = type === "doubles";
  const sideA = [people.a0, isD ? people.a1 : null].filter(Boolean) as PublicUser[];
  const sideB = [people.b0, isD ? people.b1 : null].filter(Boolean) as PublicUser[];
  const full = sideA.length === (isD ? 2 : 1) && sideB.length === (isD ? 2 : 1);
  const all = [...sideA, ...sideB];
  const firstSide = sideA.some((p) => p.id === first) ? "A" : sideB.some((p) => p.id === first) ? "B" : null;
  const otherSide = firstSide === "A" ? sideB : sideA;
  const ready = full && !!courtId && !!firstSide && (!isD || otherSide.some((p) => p.id === otherFirst));
  const courtOptions = [...(home ? [home] : []), ...courts.filter((c) => c.id !== home?.id)];

  // New umpires may not know the next question is further down: once every player is picked, slide to
  // "Who serves first?" (after the player sheet has closed), and in doubles on to the second server question.
  useEffect(() => {
    if (!full) return;
    const t = setTimeout(() => scroll.current?.scrollTo({ y: Math.max(0, serveY.current - 12), animated: true }), 400);
    return () => clearTimeout(t);
  }, [full]);
  useEffect(() => {
    if (!isD || !firstSide) return;
    const t = setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 150);
    return () => clearTimeout(t);
  }, [isD, firstSide]);

  const setSlot = (slot: Slot, u: PublicUser | null) => { setPeople({ ...people, [slot]: u }); setFirst(""); setOtherFirst(""); };
  const start = async () => {
    setErr(""); setBusy(true);
    try {
      const m = await api.post<LiveMatch>("/live", {
        type, format, courtId, teamA: sideA.map((p) => p.id), teamB: sideB.map((p) => p.id),
        firstServer: first, otherFirstServer: isD ? otherFirst : undefined,
      });
      router.replace(`/live/umpire/${m.id}`);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const choice = (label: string, on: boolean, onPress: () => void, wide?: boolean) => (
    <Pressable key={label} onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={[st.choice, wide && { flex: 1 }, on && st.choiceOn]}>
      <T style={[st.choiceT, on && { color: D.text }]}>{label}</T>
    </Pressable>
  );
  const slot = (s: Slot, label: string, side: "A" | "B") => {
    const u = people[s];
    return (
      <Pressable key={s} onPress={() => setPicker(s)} accessibilityRole="button" accessibilityLabel={u ? `${label}: ${fullName(u)}. Change` : `${label}: add player`}
        style={[st.slot, { borderLeftColor: side === "A" ? C.o : "#8D8B88" }]}>
        {u ? <Avatar u={u} size={40} /> : <View style={st.plus}><Plus size={20} weight="bold" color={D.text} /></View>}
        <View style={{ flex: 1 }}>
          <T style={st.slotLbl}>{label}</T>
          <T style={st.slotName}>{u ? fullName(u) : "Add player"}</T>
        </View>
        {u && <T style={{ color: C.o, fontFamily: F.semibold, fontSize: 13 }}>Change</T>}
      </Pressable>
    );
  };
  const serverBtn = (p: PublicUser, on: boolean, onPress: () => void, side: "A" | "B") => (
    <Pressable key={p.id} onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={[st.server, on && { borderColor: D.ball, backgroundColor: "rgba(185,221,58,.12)" }]}>
      <View style={[st.sideDot, { backgroundColor: side === "A" ? C.o : "#8D8B88" }]} />
      <T style={st.serverT} numberOfLines={1}>{p.first} {p.last}</T>
      {on && <TennisBall size={30} label={null} />}
    </Pressable>
  );

  return (
    <View style={{ flex: 1, backgroundColor: D.bg }}>
      <StatusBar style="light" />
      <View style={[st.top, { paddingTop: top + 10 }]}>
        <Pressable hitSlop={12} onPress={() => router.back()} accessibilityLabel="Back"><CaretLeft size={24} weight="bold" color={D.text} /></Pressable>
        <T style={st.title} accessibilityRole="header">Umpire a match</T>
      </View>
      <ScrollView ref={scroll} contentContainerStyle={{ padding: 20, paddingBottom: bottom + 120 }} keyboardShouldPersistTaps="handled">
        <T style={st.h2}>Match</T>
        <View style={st.row}>{choice("Singles", type === "singles", () => { setType("singles"); setFirst(""); setOtherFirst(""); }, true)}{choice("Doubles", type === "doubles", () => { setType("doubles"); setFirst(""); setOtherFirst(""); }, true)}</View>

        <T style={st.h2}>Court</T>
        <SelectField label="Court" placeholder="Choose court…" value={courtId} options={courtOptions.map((c) => c.id)}
          display={(id) => { const c = courtOptions.find((x) => x.id === id); return c ? c.name + (c.id === home?.id ? " (your home court)" : "") : ""; }} onChange={setCourtId} />

        <T style={st.h2}>Format</T>
        <View style={[st.row, { flexWrap: "wrap" }]}>{(Object.keys(FORMATS) as FormatKey[]).map((k) => choice(FORMATS[k].label, format === k, () => setFormat(k)))}</View>
        <T style={st.hint}>{FORMATS[format].sub}. Advantage scoring; tie-break at {FORMATS[format].target === 4 ? "4-4" : "6-6"}.</T>

        <T style={st.h2}>Side 1</T>
        <View style={{ gap: 8 }}>{slot("a0", isD ? "Side 1 · player 1" : "Side 1", "A")}{isD && slot("a1", "Side 1 · player 2", "A")}</View>
        <T style={st.h2}>Side 2</T>
        <View style={{ gap: 8 }}>{slot("b0", isD ? "Side 2 · player 1" : "Side 2", "B")}{isD && slot("b1", "Side 2 · player 2", "B")}</View>

        {full && <View onLayout={(e) => { serveY.current = e.nativeEvent.layout.y; }}>
          <T style={st.h2}>Who serves first?</T>
          <View style={{ gap: 8 }}>{all.map((p) => serverBtn(p, first === p.id, () => { setFirst(p.id); setOtherFirst(""); }, sideA.includes(p) ? "A" : "B"))}</View>
          {isD && firstSide && <>
            <T style={st.h2}>Who serves first for the other side?</T>
            <View style={{ gap: 8 }}>{otherSide.map((p) => serverBtn(p, otherFirst === p.id, () => setOtherFirst(p.id), firstSide === "A" ? "B" : "A"))}</View>
          </>}
        </View>}
        <ErrorText msg={err} />
      </ScrollView>
      <View style={[st.foot, { paddingBottom: bottom + 14 }]}>
        <Pressable disabled={!ready || busy} onPress={start} accessibilityRole="button" accessibilityState={{ disabled: !ready || busy }}
          style={[st.start, (!ready || busy) && { backgroundColor: D.cell }]}>
          <T style={[st.startT, (!ready || busy) && { color: D.mute2 }]}>{busy ? "Starting…" : "Start match"}</T>
        </Pressable>
      </View>
      {picker && <PlayerPicker exclude={all.map((p) => p.id).filter((id) => id !== people[picker]?.id)} onClose={() => setPicker(null)}
        onPick={(u) => { setSlot(picker, u); setPicker(null); }} />}
    </View>
  );
}

const st = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 20, paddingBottom: 10 },
  title: { color: D.text, fontFamily: F.heavy, fontSize: 22 },
  h2: { color: D.mute, fontFamily: F.heavy, fontSize: 13, letterSpacing: 1, textTransform: "uppercase", marginTop: 24, marginBottom: 10 },
  hint: { color: D.mute2, fontSize: 13, marginTop: 8 },
  row: { flexDirection: "row", gap: 8 },
  choice: { minHeight: 52, paddingHorizontal: 16, borderRadius: 14, borderWidth: 1.5, borderColor: "#3A3B40", alignItems: "center", justifyContent: "center" },
  choiceOn: { borderColor: C.o, backgroundColor: "rgba(255,117,31,.14)" },
  choiceT: { color: D.mute, fontFamily: F.bold, fontSize: 15 },
  slot: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: D.card, borderRadius: 16, padding: 12, borderLeftWidth: 5 },
  plus: { width: 40, height: 40, borderRadius: 20, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#5A5B60", alignItems: "center", justifyContent: "center" },
  slotLbl: { color: D.mute2, fontSize: 11, fontFamily: F.bold, letterSpacing: 0.8, textTransform: "uppercase" },
  slotName: { color: D.text, fontFamily: F.bold, fontSize: 16 },
  server: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 2, borderColor: "#2E2F35", backgroundColor: D.card, paddingHorizontal: 16 },
  sideDot: { width: 10, height: 10, borderRadius: 5 },
  serverT: { flex: 1, color: D.text, fontFamily: F.bold, fontSize: 17 },
  foot: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: D.bg, borderTopWidth: 1, borderTopColor: D.line },
  start: { height: 64, borderRadius: 20, backgroundColor: C.o, alignItems: "center", justifyContent: "center" },
  startT: { color: "#141414", fontFamily: F.heavy, fontSize: 20 },
});
