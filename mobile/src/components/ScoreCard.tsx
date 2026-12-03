import { router } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { Match, PublicUser } from "@/lib/api";
import { C, F } from "@/lib/theme";
import { Avatar, Pill, T } from "./ui";

const openPlayer = (id: string) => router.push(`/player/${id}`);

function TeamSide({ team, won }: { team: PublicUser[]; won: boolean }) {
  return (
    <View style={st.team}>
      <View style={{ flexDirection: "row", justifyContent: "center" }}>
        {team.map((p, i) => (
          <Pressable key={p.id} onPress={() => openPlayer(p.id)} style={i > 0 ? { marginLeft: -16 } : undefined} accessibilityLabel={`${p.first} ${p.last}`}>
            <Avatar u={p} size={team.length > 1 ? 44 : 52} ring />
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: 6, alignItems: "center", maxWidth: "100%" }}>
        {team.map((p) => (
          <T key={p.id} numberOfLines={1} onPress={() => openPlayer(p.id)} style={[st.name, won ? st.won : st.lost]}>{p.first} {p.last}</T>
        ))}
      </View>
    </View>
  );
}

/** The result card used everywhere: winners on the left, games in the middle, losers on the right. */
export function ScoreCard({ m, showDate, actions, showConfirmed }: { m: Match; showDate?: boolean; actions?: ReactNode; showConfirmed?: boolean }) {
  const W = m.winner === "A" ? m.teamA : m.teamB, L = m.winner === "A" ? m.teamB : m.teamA;
  const sets = m.sets.map(([a, b]) => (m.winner === "A" ? [a, b] : [b, a]));
  let status: ReactNode = null;
  if (m.status === "pending") {
    const left = Math.max(0, Math.ceil(((m.expiresAt ?? m.submittedAt + 7 * 864e5) - Date.now()) / 864e5));
    status = <Pill tone="pend" text={`Pending · ${left}d left`} />;
  }
  if (m.status === "rejected") status = <Pill tone="bad" text="Rejected" />;
  if (m.status === "expired") status = <Pill tone="bad" text="Expired" />;
  if (m.status === "confirmed" && showConfirmed) status = <Pill tone="ok" text="Confirmed" />;
  return (
    <View style={st.card} accessibilityLabel={`${W.map((p) => p.first).join(" & ")} beat ${L.map((p) => p.first).join(" & ")}`}>
      {(showDate || status) && (
        <View style={st.top}>
          <T style={{ fontSize: 12, color: C.mute }}>{showDate ? new Date(m.date + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }) : ""}</T>
          {status}
        </View>
      )}
      <View style={st.row}>
        <TeamSide team={W} won />
        <View style={st.score}>
          {sets.map(([w, l], i) => (
            <View key={i} style={{ flexDirection: "row" }}>
              <T style={[st.n, { textAlign: "right" }, w > l && st.b]}>{w}</T>
              <T style={[st.n, { width: 22, textAlign: "center" }]}>-</T>
              <T style={[st.n, { textAlign: "left" }, l > w && st.b]}>{l}</T>
            </View>
          ))}
        </View>
        <TeamSide team={L} won={false} />
      </View>
      {m.court && <T style={st.court}>{m.court.name}</T>}
      {actions && <View style={{ marginTop: 12 }}>{actions}</View>}
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: "#fff", borderRadius: 16, paddingTop: 20, paddingHorizontal: 12, paddingBottom: 12, marginBottom: 14 },
  top: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: -8, marginBottom: 12, marginHorizontal: 4, minHeight: 20 },
  row: { flexDirection: "row", alignItems: "center" },
  team: { flex: 1, alignItems: "center", minWidth: 0 },
  name: { fontSize: 13, lineHeight: 17 },
  won: { fontFamily: F.bold, color: "#0A0A0A" },
  lost: { color: "#767676" },
  score: { paddingHorizontal: 6, alignItems: "center" },
  n: { fontSize: 23, lineHeight: 27, minWidth: 16, fontVariant: ["tabular-nums"], color: "#0A0A0A" },
  b: { fontFamily: F.heavy },
  court: { textAlign: "center", fontSize: 10.5, color: "#444", marginTop: 12 },
});
