import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold } from "@expo-google-fonts/inter";
import { Poppins_700Bold, Poppins_900Black } from "@expo-google-fonts/poppins";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { UiProvider } from "@/components/ui";
import { UpdateBanner } from "@/components/UpdateBanner";
import { SessionProvider, useSession } from "@/lib/session";
import { C } from "@/lib/theme";

SplashScreen.preventAutoHideAsync().catch(() => {});

function Routes() {
  const { me, loading } = useSession();
  useEffect(() => { if (!loading) SplashScreen.hideAsync().catch(() => {}); }, [loading]);
  if (loading) return null;
  const active = me?.status === "active";
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
      <Stack.Screen name="index" />
      {/* signed in and set up */}
      <Stack.Protected guard={active}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="player/[id]" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="welcome-done" options={{ animation: "fade" }} />
        <Stack.Screen name="live/setup" options={{ contentStyle: { backgroundColor: "#0E0F11" } }} />
        <Stack.Screen name="live/umpire/[id]" options={{ contentStyle: { backgroundColor: "#0E0F11" }, gestureEnabled: false }} />
        <Stack.Screen name="live/watch/[id]" options={{ contentStyle: { backgroundColor: "#0E0F11" } }} />
      </Stack.Protected>
      {/* verified, still finishing sign-up */}
      <Stack.Protected guard={me?.status === "onboarding"}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>
      {/* signed out */}
      <Stack.Protected guard={!me}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
        <Stack.Screen name="forgot" />
        <Stack.Screen name="verify" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, Poppins_700Bold, Poppins_900Black });
  if (!fontsLoaded) return null;
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <UiProvider>
          <StatusBar style="dark" />
          <Routes />
          <UpdateBanner />
        </UiProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
