import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { lagosToday } from "@shared/rules";
import { Avatar, Btn, fullName, T } from "@/components/ui";
import { api, type PublicUser } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

interface Mate extends PublicUser { court: string; lastPlayed: string | null }
const ago = (iso: string) => {
  const days = Math.round((Date.parse(lagosToday()) - Date.parse(iso)) / 864e5);
  return days <= 0 ? "played today" : days === 1 ? "played yesterday" : days < 14 ? `played ${days} days ago` : `played ${Math.round(days / 7)} weeks ago`;
};

/** "You're in": the new player ID, a few people from the same home court, and the next steps. */
export default function Done() {
  const { me } = useSession();
  const ins = useSafeAreaInsets();
  const [mates, setMates] = useState<Mate[]>([]);
  useEffect(() => { api.get<Mate[]>("/me/court-mates").then(setMates).catch(() => {}); }, []);
  if (!me) return null;
  const home = me.courts.find((c) => c.role === "home");
  const invite = `https://wa.me/?text=${encodeURIComponent(`I've joined 30-All to log our tennis scores. Join me so we can track our matches: https://thirtyall.app/?ref=${me.pid}`)}`;
  return (
    <View style={[st.wrap, { paddingTop: ins.top + 30, paddingBottom: ins.bottom + 24 }]}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={{ alignItems: "center", paddingHorizontal: 24 }}>
        <Avatar u={me} size={100} ring />
        <T style={st.h}>You're in, {me.first}!</T>
        <T style={{ color: "#2a1305", marginTop: 6 }}>Your player ID</T>
        <View style={st.id}><T style={st.idT}>{me.pid}</T></View>
        {mates.length > 0 && (
          <View style={st.mates}>
            <T style={{ fontFamily: F.bold, marginBottom: 6 }}>Playing at {home?.name ?? mates[0].court}</T>
            {mates.map((m) => (
              <Pressable key={m.id} onPress={() => router.push(`/player/${m.id}`)} style={st.mate}>
                <Avatar u={m} size={36} />
                <View style={{ flex: 1 }}><T style={{ fontFamily: F.bold }}>{fullName(m)}</T><T style={{ fontSize: 12, color: C.mute }}>{m.lastPlayed ? ago(m.lastPlayed) : "new on 30-All"}</T></View>
                <T style={{ color: C.oText, fontFamily: F.semibold, fontSize: 13 }}>View</T>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
      <View style={{ paddingHorizontal: 24, gap: 10 }}>
        <Btn kind="dark" title="Log your first match" onPress={() => router.replace({ pathname: "/matches", params: { add: "1" } })} />
        <Btn kind="white" title="Invite friends on WhatsApp" onPress={() => Linking.openURL(invite)} />
        <Btn kind="ghost" title="Later" style={{ backgroundColor: "transparent" }} onPress={() => router.replace("/matches")} />
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: C.o, justifyContent: "space-between" },
  h: { fontFamily: F.display, fontSize: 28, color: C.ink, marginTop: 18 },
  id: { backgroundColor: C.ink, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 8, marginTop: 8 },
  idT: { color: "#fff", fontFamily: F.bold, fontSize: 22, letterSpacing: 1.5, fontVariant: ["tabular-nums"] },
  mates: { backgroundColor: "#fff", borderRadius: 14, padding: 14, marginTop: 26, alignSelf: "stretch" },
  mate: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
});
