import { Tabs } from "expo-router";
import { Bell, TennisBall, User, UsersThree } from "phosphor-react-native";
import { PendingProvider, usePending } from "@/lib/pending";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

function TabsInner() {
  const { me } = useSession();
  const { toAnswer } = usePending();
  const badge = (n?: number) => (n ? (n > 99 ? "99+" : n) : undefined);
  const icon = (I: typeof Bell) => ({ color, focused }: { color: unknown; focused: boolean }) => <I size={24} color={String(color)} weight={focused ? "fill" : "regular"} />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.oText,
        tabBarInactiveTintColor: C.mute,
        tabBarLabelStyle: { fontFamily: F.semibold, fontSize: 11 },
        tabBarStyle: { backgroundColor: "#fff", borderTopColor: "#E6E6E6" },
        tabBarBadgeStyle: { backgroundColor: C.o, color: C.ink, fontFamily: F.bold, fontSize: 10 },
      }}>
      <Tabs.Screen name="matches" options={{ title: "Matches", tabBarIcon: icon(TennisBall), tabBarBadge: badge(toAnswer) }} />
      <Tabs.Screen name="players" options={{ title: "Players", tabBarIcon: icon(UsersThree) }} />
      <Tabs.Screen name="inbox" options={{ title: "Inbox", tabBarIcon: icon(Bell), tabBarBadge: badge(me?.unread) }} />
      <Tabs.Screen name="me" options={{ title: "Profile", tabBarIcon: icon(User) }} />
    </Tabs>
  );
}

export default function TabsLayout() {
  return <PendingProvider><TabsInner /></PendingProvider>;
}
