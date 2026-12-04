import * as Updates from "expo-updates";
import { useEffect } from "react";
import { AppState, Pressable, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { C, F } from "@/lib/theme";
import { T } from "./ui";

/** Looks for an over-the-air update when the app opens or comes back to the front, downloads it,
 *  and offers a one-tap restart. (Without the restart it applies the next time the app is reopened.) */
export function UpdateBanner() {
  const { isUpdatePending } = Updates.useUpdates();
  const bottom = useSafeAreaInsets().bottom;

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return; // updates only work in real builds
    const check = async () => {
      try {
        const r = await Updates.checkForUpdateAsync();
        if (r.isAvailable) await Updates.fetchUpdateAsync();
      } catch { /* offline or no update server: try again next time */ }
    };
    check();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") check(); });
    return () => sub.remove();
  }, []);

  if (!isUpdatePending) return null;
  return (
    <Pressable onPress={() => Updates.reloadAsync().catch(() => {})} accessibilityRole="button" accessibilityLabel="A new version of 30-All is ready. Restart to update."
      style={[st.bar, { bottom: bottom + 70 }]}>
      <T style={st.t}>A new version of 30-All is ready</T>
      <T style={st.btn}>Restart</T>
    </Pressable>
  );
}

const st = StyleSheet.create({
  bar: { position: "absolute", left: 12, right: 12, flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#111", borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16, elevation: 6, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  t: { flex: 1, color: "#fff", fontFamily: F.semibold, fontSize: 14 },
  btn: { color: C.o, fontFamily: F.heavy, fontSize: 15 },
});
