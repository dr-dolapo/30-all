import { router, useFocusEffect } from "expo-router";
import { Buildings, CheckCircle, Clock, HandWaving, Image as ImageIcon, TennisBall, UserPlus, XCircle } from "phosphor-react-native";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { ago, Card, Empty, H2, Loading, RichText, T, TopBar } from "@/components/ui";
import { api, type Notification } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

/** Icon and colour for a notification, from what it says (same rules as the web inbox). */
function kindOf(text: string) {
  const t = text.toLowerCase();
  if (t.includes("automatically rejected") || t.includes("expired")) return { I: Clock, c: C.warn, bg: C.warnSoft };
  if (t.includes("rejected") || t.includes("wasn't approved") || t.includes("deleted")) return { I: XCircle, c: C.bad, bg: C.badSoft };
  if (t.includes("photo")) return { I: ImageIcon, c: C.bad, bg: C.badSoft };
  if (t.includes("court")) return { I: Buildings, c: C.info, bg: C.infoSoft };
  if (t.includes("accepted")) return { I: CheckCircle, c: C.ok, bg: C.okSoft };
  if (t.includes("welcome")) return { I: HandWaving, c: C.info, bg: C.infoSoft };
  if (t.includes("from your invite")) return { I: UserPlus, c: C.ok, bg: C.okSoft };
  return { I: TennisBall, c: C.oText, bg: C.oSoft };
}

function groupByDay(list: Notification[]): Array<[string, Notification[]]> {
  const day = (t: number) => new Date(t + 3600_000).toISOString().slice(0, 10); // Lagos date
  const today = day(Date.now()), yest = day(Date.now() - 864e5);
  const g: Record<string, Notification[]> = {};
  for (const n of list) { const d = day(n.at); const k = d === today ? "Today" : d === yest ? "Yesterday" : "Earlier"; (g[k] ??= []).push(n); }
  return (["Today", "Yesterday", "Earlier"] as const).filter((k) => g[k]).map((k) => [k, g[k]]);
}

export default function Inbox() {
  const { refresh } = useSession();
  const [list, setList] = useState<Notification[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const load = useCallback(async () => {
    try {
      const l = await api.get<Notification[]>("/notifications");
      setList(l);
      if (l.some((n) => !n.readAt)) api.post("/notifications/read").then(refresh).catch(() => {});
    } catch { setList((x) => x ?? []); }
  }, [refresh]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <TopBar title="Inbox" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.o} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}>
        {list === null ? <Loading /> : list.length === 0 ? <Empty>Nothing here yet.</Empty> : groupByDay(list).map(([label, items]) => (
          <View key={label}>
            <H2 style={label === "Today" ? { marginTop: 0 } : undefined}>{label}</H2>
            <Card style={{ paddingVertical: 0 }}>
              {items.map((n, i) => {
                const k = kindOf(n.text.replace(/\*\*/g, ""));
                return (
                  <Pressable key={n.id} disabled={!n.matchId} onPress={() => router.navigate("/matches")} style={[st.n, i === items.length - 1 && { borderBottomWidth: 0 }]}
                    accessibilityLabel={(n.readAt ? "" : "Unread: ") + n.text.replace(/\*\*/g, "")}>
                    <View style={[st.icon, { backgroundColor: k.bg }]}><k.I size={18} weight="fill" color={k.c} /></View>
                    <View style={{ flex: 1 }}>
                      <RichText text={n.text} style={{ fontSize: 14, lineHeight: 20, color: n.readAt ? C.ink2 : C.ink }} />
                      <T style={{ fontSize: 12, color: C.mute, marginTop: 3 }}>{ago(n.at)}</T>
                    </View>
                    {!n.readAt && <View style={st.dot} />}
                  </Pressable>
                );
              })}
            </Card>
          </View>
        ))}
        <T style={{ fontSize: 12.5, color: C.mute, textAlign: "center", marginTop: 6 }}>Important updates are also sent to your email.</T>
      </ScrollView>
    </View>
  );
}

const st = StyleSheet.create({
  n: { flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  icon: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.o, marginTop: 6 },
});
