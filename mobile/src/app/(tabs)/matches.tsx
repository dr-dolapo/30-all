import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { CalendarDots, CaretRight, Plus } from "phosphor-react-native";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { addDaysISO, lagosToday, MAX_BACKDATE_DAYS } from "@shared/rules";
import { CalendarModal } from "@/components/Calendar";
import { LoveLove } from "@/components/LoveLove";
import { AddScoreSheet, PendingSheet } from "@/components/MatchSheets";
import { ScoreCard } from "@/components/ScoreCard";
import { Loading, T, TopBar } from "@/components/ui";
import { api, type Match } from "@/lib/api";
import { usePending } from "@/lib/pending";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

const parse = (iso: string) => new Date(iso + "T12:00:00Z");
const ordinal = (n: number) => n + (n % 10 === 1 && n !== 11 ? "ST" : n % 10 === 2 && n !== 12 ? "ND" : n % 10 === 3 && n !== 13 ? "RD" : "TH");
function dayLabel(iso: string, today: string) {
  const top = iso === today ? "Today" : iso === addDaysISO(today, -1) ? "Yesterday" : parse(iso).toLocaleDateString("en-GB", { weekday: "long", timeZone: "UTC" });
  const bottom = `${ordinal(parse(iso).getUTCDate())} ${parse(iso).toLocaleDateString("en-GB", { month: "short", timeZone: "UTC" }).toUpperCase()}`;
  return { top, bottom };
}
function datesBetween(from: string, to: string) { const out: string[] = []; for (let d = from; d <= to; d = addDaysISO(d, 1)) out.push(d); return out; }

function MeAllToggle({ value, onChange }: { value: "me" | "all"; onChange: (v: "me" | "all") => void }) {
  return (
    <View style={st.toggle} accessibilityRole="radiogroup">
      {(["me", "all"] as const).map((v) => (
        <Pressable key={v} accessibilityRole="radio" accessibilityState={{ checked: value === v }} onPress={() => onChange(v)} style={[st.tBtn, value === v && { backgroundColor: C.oPale }]}>
          <T style={[st.tT, value === v && { color: "#6E3210" }]}>{v === "me" ? "Me" : "All"}</T>
        </Pressable>
      ))}
    </View>
  );
}

/** Days slide sideways; today sits just left of the calendar button. Dots mark days with matches. */
function DateStrip({ dates, selected, onSelect, marked, today, onCalendar }: { dates: string[]; selected: string; onSelect: (d: string) => void; marked: Set<string>; today: string; onCalendar: () => void }) {
  const { width } = useWindowDimensions();
  const itemW = Math.max(90, (width - 64) / 3);
  const ref = useRef<ScrollViewInstance>(null);
  const first = useRef(true);
  useEffect(() => {
    const i = dates.indexOf(selected);
    if (i < 0) return;
    const x = Math.max(0, i * itemW - (width - 64 - itemW) / 2);
    setTimeout(() => ref.current?.scrollTo({ x, animated: !first.current }), 0);
    first.current = false;
  }, [selected, dates.length, itemW, width]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={st.strip}>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingRight: 64 }}>
        {dates.map((d) => {
          const { top, bottom } = dayLabel(d, today), on = d === selected;
          return (
            <Pressable key={d} onPress={() => onSelect(d)} style={[st.day, { width: itemW }]} accessibilityState={{ selected: on }} accessibilityLabel={`${top} ${bottom}`}>
              <T style={[st.dTop, on && { color: "#0A0A0A", fontFamily: F.bold }]}>{top}</T>
              <T style={[st.dBot, on && { color: "#0A0A0A" }]}>{bottom}</T>
              {marked.has(d) && <View style={st.dot} />}
            </Pressable>
          );
        })}
      </ScrollView>
      <Pressable style={st.cal} onPress={onCalendar} accessibilityLabel="Pick a date"><CalendarDots size={28} weight="bold" color={C.ink} /></Pressable>
    </View>
  );
}

export default function Matches() {
  const { me } = useSession();
  const { pending, toAnswer, reload: reloadPending } = usePending();
  const params = useLocalSearchParams<{ add?: string }>();
  const today = lagosToday();
  const [scope, setScope] = useState<"me" | "all">("me");
  const [date, setDate] = useState(today);
  const [list, setList] = useState<Match[] | null>(null);
  const [days, setDays] = useState<{ first: string | null; days: string[] }>({ first: null, days: [] });
  const [calOpen, setCalOpen] = useState(false);
  const [pendOpen, setPendOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  // "Log your first match" on the You're in screen lands here with ?add=1
  useEffect(() => { if (params.add === "1") { setAdding(true); router.setParams({ add: undefined }); } }, [params.add]);

  const loadDay = useCallback(() => api.get<Match[]>(`/matches/day?date=${date}&scope=${scope}`).then(setList).catch(() => setList([])), [date, scope]);
  const loadDays = useCallback(() => api.get<{ first: string | null; days: string[] }>(`/matches/days?scope=${scope}`).then(setDays).catch(() => {}), [scope]);
  useEffect(() => { loadDay(); }, [loadDay]);
  useEffect(() => { loadDays(); }, [loadDays]);
  useFocusEffect(useCallback(() => { reloadPending(); }, [reloadPending]));
  const reloadAll = async () => { await Promise.all([loadDay(), loadDays(), reloadPending()]); };

  const start = useMemo(() => {
    const twoWeeks = addDaysISO(today, -MAX_BACKDATE_DAYS);
    return days.first && days.first < twoWeeks ? days.first : twoWeeks;
  }, [days.first, today]);
  const dates = useMemo(() => datesBetween(start, today), [start, today]);
  const marked = useMemo(() => new Set(days.days), [days.days]);
  if (!me) return <Loading />;
  const waiting = pending.length - toAnswer;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <TopBar title="Matches" right={<MeAllToggle value={scope} onChange={setScope} />} />
      <DateStrip dates={dates} selected={date} onSelect={setDate} marked={marked} today={today} onCalendar={() => setCalOpen(true)} />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.o} onRefresh={async () => { setRefreshing(true); await reloadAll(); setRefreshing(false); }} />}>
        {pending.length > 0 && (
          <Pressable onPress={() => setPendOpen(true)} style={[st.banner, toAnswer > 0 && st.urgent]}>
            <T style={{ flex: 1, fontSize: 14, color: toAnswer ? C.oText : C.ink2 }}>
              {toAnswer > 0 && <T style={{ fontFamily: F.bold, fontSize: 14, color: C.oText }}>{toAnswer} score{toAnswer === 1 ? "" : "s"} need{toAnswer === 1 ? "s" : ""} your answer</T>}
              {toAnswer > 0 && waiting > 0 && " · "}
              {waiting > 0 && `${waiting} waiting on opponent${waiting === 1 ? "" : "s"}`}
            </T>
            <CaretRight size={18} weight="bold" color={toAnswer ? C.oText : C.ink2} />
          </Pressable>
        )}
        {list === null ? <Loading /> : list.length === 0 ? <LoveLove /> : (
          <>
            {list.map((m) => <ScoreCard key={m.id} m={m} />)}
            <Pressable onPress={() => setPendOpen(true)}><T style={{ textAlign: "center", color: C.mute, fontSize: 13, paddingVertical: 8 }}>Can't find a match? It might still be pending</T></Pressable>
          </>
        )}
      </ScrollView>
      <Pressable style={({ pressed }) => [st.fab, pressed && { transform: [{ scale: 0.94 }] }]} onPress={() => setAdding(true)} accessibilityLabel="Add a score" accessibilityRole="button">
        <Plus size={30} weight="bold" color={C.ink} />
      </Pressable>
      {calOpen && <CalendarModal selected={date} min={start} max={today} marked={marked} onClose={() => setCalOpen(false)} onPick={(d) => { setDate(d); setCalOpen(false); }} />}
      {pendOpen && <PendingSheet pending={pending} onClose={() => setPendOpen(false)} onChanged={reloadAll} />}
      {adding && <AddScoreSheet defaultDate={date} onClose={() => setAdding(false)} onSubmitted={() => { setAdding(false); reloadPending(); }} />}
    </View>
  );
}

const st = StyleSheet.create({
  toggle: { flexDirection: "row", backgroundColor: C.o, borderRadius: 999, padding: 3 },
  tBtn: { width: 50, paddingVertical: 5, borderRadius: 999, alignItems: "center" },
  tT: { fontFamily: F.bold, fontSize: 14, color: "#fff" },
  strip: { height: 54, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: C.line },
  day: { alignItems: "center", justifyContent: "center", height: 54 },
  dTop: { fontSize: 14, fontFamily: F.medium, color: C.mute },
  dBot: { fontSize: 10.5, letterSpacing: 0.2, color: C.mute },
  dot: { position: "absolute", bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: C.o },
  cal: { position: "absolute", right: 0, top: 0, bottom: 0, width: 64, alignItems: "center", justifyContent: "center", backgroundColor: "#fff" },
  banner: { flexDirection: "row", alignItems: "center", backgroundColor: "#fff", borderRadius: 12, paddingVertical: 11, paddingHorizontal: 14, marginBottom: 14, borderWidth: 1, borderColor: "#E2E2E2" },
  urgent: { backgroundColor: C.oSoft, borderColor: C.oLine },
  fab: { position: "absolute", right: 18, bottom: 22, width: 66, height: 66, borderRadius: 33, backgroundColor: C.o, alignItems: "center", justifyContent: "center", shadowColor: C.o, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
});
