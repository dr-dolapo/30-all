import { Image } from "expo-image";
import { Lock } from "phosphor-react-native";
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { FLAG_CODES } from "@shared/flags";
import { addDaysISO, lagosToday } from "@shared/rules";
import { mondayOf, weekStreak } from "@shared/streak";
import { API_URL, type CourtRef, type PlayerProfile, type PublicUser, type Racquet } from "@/lib/api";
import { C, F } from "@/lib/theme";
import { Avatar, Card, H2, Pill, Row, Seg, T } from "./ui";

export function RecordBlock({ record }: { record: PlayerProfile["record"] }) {
  const pct = record.played ? Math.round((record.won / record.played) * 100) : null;
  return (
    <View style={{ alignItems: "center", marginTop: 14 }} accessibilityLabel={`${record.won} won, ${record.lost} lost`}>
      <T style={st.big}>{record.won}<T style={[st.big, { color: "#BBB" }]}> – </T>{record.lost}</T>
      <T style={{ color: C.mute, fontSize: 13 }}>{record.played ? `${pct}% won · ${record.played} played` : "No matches yet"}</T>
      {record.form.length > 0 && (
        <Row gap={4} style={{ marginTop: 8 }}>
          {record.form.map((x, i) => <View key={i} style={[st.form, { backgroundColor: x === "W" ? C.ok : "#BDBDBD" }]}><T style={st.formT}>{x}</T></View>)}
        </Row>
      )}
    </View>
  );
}

const RANGES = [["month", "Month"], ["year", "Year"], ["all", "All time"]] as const;
type Range = (typeof RANGES)[number][0];
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** "Tennis days": a week-by-week grid with a ball on every day played. */
export function ActivityCard({ a, first, mine }: { a: PlayerProfile["activity"]; first: string; mine: boolean }) {
  const [range, setRange] = useState<Range>("year");
  const today = lagosToday();
  const from = range === "month" ? addDaysISO(today, -30) : range === "year" ? addDaysISO(today, -364) : a.since < addDaysISO(today, -364) ? a.since : addDaysISO(today, -364);
  const label = range === "month" ? "in the last month" : range === "year" ? "in the last year" : "since joining";
  const { cols, matches, days } = useMemo(() => {
    const cols: string[][] = [];
    for (let mon = mondayOf(from); mon <= today; mon = addDaysISO(mon, 7)) cols.push(Array.from({ length: 7 }, (_, k) => addDaysISO(mon, k)));
    let matches = 0, days = 0;
    for (const [d, n] of Object.entries(a.days)) if (d >= from && d <= today) { matches += n; days++; }
    return { cols, matches, days };
  }, [a, from, today]);
  const streak = weekStreak(Object.keys(a.days), today);
  return (
    <Card style={{ marginTop: 16 }}>
      <T style={{ fontFamily: F.display, fontSize: 18, marginBottom: 12 }}>Tennis days</T>
      <Seg value={range} options={RANGES.map((r) => r[0])} labels={RANGES.map((r) => r[1])} onChange={setRange} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12 }} ref={(r) => { setTimeout(() => r?.scrollToEnd({ animated: false }), 0); }}>
        <Row gap={3} style={{ alignItems: "flex-start" }}>
          {cols.map((c) => (
            <View key={c[0]} style={{ gap: 3 }}>
              {c.map((d) => {
                const out = d < from || d > today, n = out ? 0 : a.days[d] ?? 0;
                return <View key={d} style={[st.cell, out && { backgroundColor: "transparent" }, n > 0 && { backgroundColor: "#D9F15B", borderColor: "#1a1a1a", borderWidth: 1 }, d === today && { borderColor: C.o, borderWidth: 1.5 }]} />;
              })}
            </View>
          ))}
        </Row>
      </ScrollView>
      <T style={{ fontSize: 13, color: C.ink2, marginTop: 10, lineHeight: 19 }}>
        <T style={{ fontFamily: F.bold, fontSize: 13 }}>{first}</T> has played <T style={{ fontFamily: F.bold, fontSize: 13 }}>{plural(matches, "match", "matches")}</T> on {plural(days, "day")} {label}.
        {mine && matches === 0 ? " Log a score to add your first ball." : ""}
      </T>
      {streak >= 2 && <T style={{ fontSize: 13, color: C.oText, fontFamily: F.semibold, marginTop: 6 }}>🔥 {streak} weeks in a row. Keep it going.</T>}
    </Card>
  );
}

export function ProfileSections({ u, courts, racquets, record, activity, mine = false, priv }: {
  u: PublicUser; courts: CourtRef[]; racquets: Racquet[]; record?: PlayerProfile["record"]; activity?: PlayerProfile["activity"]; mine?: boolean;
  priv?: { gender: string | null; dob: string | null; height: string; whatsapp: string | null; email: string };
}) {
  const home = courts.find((c) => c.role === "home");
  const sec = courts.filter((c) => c.role === "secondary");
  const flag = u.nationality ? FLAG_CODES[u.nationality] : undefined;
  const courtLine = (c?: CourtRef) => c ? <Row gap={6} style={{ flexWrap: "wrap", justifyContent: "flex-end", flexShrink: 1 }}><T style={st.v}>{c.name}</T>{c.status === "pending" && <Pill tone="pend" text="Pending approval" />}</Row> : <T style={st.v}>—</T>;
  const row = (k: string, v: React.ReactNode, key?: string) => (
    <View key={key ?? k} style={st.drow}><T style={st.k}>{k}</T>{typeof v === "string" ? <T style={st.v}>{v}</T> : v}</View>
  );
  return (
    <>
      <View style={{ alignItems: "center", paddingTop: 8 }}>
        <Avatar u={u} size={96} />
        <Row gap={8} style={{ marginTop: 10 }}>
          <T style={st.name}>{u.first} {u.last}</T>
          {flag && <Image source={{ uri: `${API_URL}/flags/${flag}.svg` }} style={{ width: 24, height: 16, borderRadius: 2 }} accessibilityLabel={u.nationality ?? ""} />}
        </Row>
        {!mine && <T style={{ color: C.mute, fontSize: 13, marginTop: 2 }}>ID: {u.pid}</T>}
      </View>
      {record && <RecordBlock record={record} />}
      {activity && <ActivityCard a={activity} first={u.first} mine={mine} />}
      <H2>Tennis</H2>
      <Card style={{ paddingVertical: 4 }}>
        {row("Home court", courtLine(home))}
        {sec.map((c, i) => row(i === 0 ? "Also plays at" : "", courtLine(c), c.id))}
        {racquets.map((r, i) => row(r.primary ? "Racquet" : i === 1 || (i === 0 && !r.primary) ? "Other racquets" : "", `${r.brand} ${r.model}`, "r" + i))}
        {row("Plays", u.hand ? `${u.hand}-handed${u.backhand ? `, ${u.backhand.toLowerCase()} backhand` : ""}` : "—")}
        {row("Favourite shot", u.shot ?? "—")}
      </Card>
      {priv && (
        <>
          <Row gap={6} style={{ marginTop: 18, marginBottom: 8 }}><Lock size={16} weight="fill" color={C.ink2} /><T style={[st.h2]}>Only you can see this</T></Row>
          <Card style={{ paddingVertical: 4 }}>
            {row("Gender", priv.gender ?? "—")}
            {row("Date of birth", priv.dob ? new Date(priv.dob + "T12:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—")}
            {row("Height", priv.height)}
            {row("WhatsApp", priv.whatsapp || "—")}
            {row("Email", priv.email)}
          </Card>
          <T style={{ fontSize: 12.5, color: C.mute, marginHorizontal: 4 }}>Admins can also see your date of birth and WhatsApp.</T>
        </>
      )}
    </>
  );
}

const st = StyleSheet.create({
  big: { fontFamily: F.display, fontSize: 40, lineHeight: 48, color: C.ink },
  form: { width: 22, height: 22, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  formT: { color: "#fff", fontSize: 11, fontFamily: F.bold },
  cell: { width: 12, height: 12, borderRadius: 3, backgroundColor: "#ECECEC" },
  name: { fontFamily: F.display, fontSize: 22 },
  h2: { fontFamily: F.display, fontSize: 14, color: C.ink2, textTransform: "uppercase", letterSpacing: 0.3 },
  drow: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F2F2F2" },
  k: { color: C.mute, fontSize: 14, minWidth: 100 },
  v: { fontFamily: F.semibold, fontSize: 14, textAlign: "right", flexShrink: 1 },
});
