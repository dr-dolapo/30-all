import { router, useFocusEffect } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { Check } from "phosphor-react-native";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { ProfileSections } from "@/components/Profile";
import { Btn, Card, Screen, T, TopBar, useUi } from "@/components/ui";
import { api, API_URL, type Me, type PlayerProfile } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

const heightText = (cm: number | null, unit: string) => {
  if (!cm) return "—";
  if (unit === "imperial") { const t = Math.round(cm / 2.54); return `${Math.floor(t / 12)}′${t % 12}″`; }
  return `${cm} cm`;
};

/** The optional details sign-up skips, plus the first match. Hidden once everything is done. */
function FinishProfile({ me, played }: { me: Me; played: number }) {
  const items: Array<[string, string | null, boolean, () => void, string]> = [
    ["Photo or avatar", null, true, () => router.push("/edit-profile"), "Add"],
    ["Home court", null, me.courts.some((c) => c.role === "home"), () => router.push("/edit-profile"), "Add"],
    ["First match logged", "Log a score with someone you played", played > 0, () => router.navigate({ pathname: "/matches", params: { add: "1" } }), "Log"],
    ["Your game", "Handedness, backhand, favourite shot", !!me.hand, () => router.push({ pathname: "/edit-profile", params: { section: "game" } }), "Add"],
    ["Your racquets", "Shown on your profile", me.racquets.length > 0, () => router.push({ pathname: "/edit-profile", params: { section: "racquets" } }), "Add"],
    ["WhatsApp", "So admins can reach you about events", !!me.whatsapp, () => router.push("/edit-profile"), "Add"],
  ];
  const done = items.filter((i) => i[2]).length;
  if (done === items.length) return null;
  return (
    <Card>
      <T style={{ fontFamily: F.display, fontSize: 17 }}>Finish your profile</T>
      <View style={st.bar}><View style={[st.fill, { width: `${(done / items.length) * 100}%` }]} /></View>
      <T style={{ fontSize: 12.5, color: C.mute, marginBottom: 4 }}>{done} of {items.length} done</T>
      {items.map(([t, sub, ok, go, verb]) => (
        <View key={t} style={st.fRow}>
          <View style={[st.tick, ok && { backgroundColor: C.ok, borderColor: C.ok }]}>{ok && <Check size={13} weight="bold" color="#fff" />}</View>
          <View style={{ flex: 1 }}>
            <T style={[{ fontSize: 14 }, ok && { color: C.mute }]}>{t}</T>
            {!ok && sub && <T style={{ fontSize: 12, color: C.mute }}>{sub}</T>}
          </View>
          {!ok && <Pressable onPress={go} hitSlop={8} style={st.go}><T style={{ fontFamily: F.bold, fontSize: 13 }}>{verb}</T></Pressable>}
        </View>
      ))}
    </Card>
  );
}

export default function MyProfile() {
  const { me, signOut } = useSession(); const { confirm } = useUi();
  const [stats, setStats] = useState<Pick<PlayerProfile, "record" | "activity"> | null>(null);
  useFocusEffect(useCallback(() => {
    if (me) api.get<PlayerProfile>(`/players/${me.id}`).then((p) => setStats({ record: p.record, activity: p.activity })).catch(() => {});
  }, [me]));
  if (!me) return null;
  return (
    <>
      <TopBar title="My profile" right={me.isAdmin ? <Btn small kind="dark" title="Admin" onPress={() => WebBrowser.openBrowserAsync(`${API_URL}/admin`)} /> : undefined} />
      <Screen>
        {stats && <FinishProfile me={me} played={stats.record.played} />}
        <ProfileSections u={me} courts={me.courts} racquets={me.racquets} record={stats?.record} activity={stats?.activity} mine
          priv={{ gender: me.gender, dob: me.dob, height: heightText(me.heightCm, me.heightUnit), whatsapp: me.whatsapp, email: me.email }} />
        <T style={{ textAlign: "center", marginTop: 22, color: C.mute }}>Player ID: <T style={{ fontFamily: F.bold, color: C.ink }}>{me.pid}</T></T>
        <Btn kind="ghost" title="Edit profile" onPress={() => router.push("/edit-profile")} style={{ marginTop: 12 }} />
        <Btn kind="ghost" title="Log out" style={{ marginTop: 10 }} onPress={() => confirm({ title: "Log out?", body: "You can log back in any time with your email and password.", ok: "Log out", onOk: signOut })} />
      </Screen>
    </>
  );
}

const st = StyleSheet.create({
  bar: { height: 8, borderRadius: 4, backgroundColor: "#EEE", overflow: "hidden", marginTop: 10, marginBottom: 6 },
  fill: { height: "100%", backgroundColor: C.o, borderRadius: 4 },
  fRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  tick: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: "#CCC", alignItems: "center", justifyContent: "center" },
  go: { backgroundColor: C.o, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6 },
});
