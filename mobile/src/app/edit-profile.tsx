import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View, type ScrollViewInstance } from "react-native";
import { AboutFields, AvatarPicker, CourtPicker, draftFromMe, heightCm, profileBody, RacquetEditor, StyleFields, type Draft } from "@/components/forms";
import { Btn, Card, ErrorText, H2, Hint, Input, Label, Row, TopBar, useUi } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C } from "@/lib/theme";

export default function EditProfile() {
  const { me, refresh } = useSession(); const { toast } = useUi();
  const { section } = useLocalSearchParams<{ section?: string }>();
  const [d, setD] = useState<Draft | null>(me ? draftFromMe(me) : null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const scroller = useRef<ScrollViewInstance>(null);
  const offsets = useRef<Record<string, number>>({});
  // "Add" in Finish your profile jumps to the right section
  const mark = (key: string) => (e: { nativeEvent: { layout: { y: number } } }) => {
    offsets.current[key] = e.nativeEvent.layout.y;
    if (section === key) setTimeout(() => scroller.current?.scrollTo({ y: e.nativeEvent.layout.y - 10, animated: true }), 250);
  };
  if (!me || !d) return null;
  const set = (p: Partial<Draft>) => setD({ ...d, ...p });
  const save = async () => {
    setErr("");
    if (!d.first.trim() || !d.last.trim()) return setErr("Name can't be empty");
    if (!d.homeCourt) return setErr("Pick your home court");
    const h = heightCm(d); if (h !== null && (h < 120 || h > 230)) return setErr("Enter a height between 120 and 230 cm");
    if (d.racquets.some((r) => !!r.brand.trim() !== !!r.model.trim())) return setErr("Finish each racquet (brand and model) or remove it");
    setBusy(true);
    try {
      await api.put("/me", { ...profileBody(d), first: d.first.trim(), last: d.last.trim() }); // date of birth is admin-only after sign-up
      await refresh(); toast("Profile saved."); router.back();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <>
      <TopBar title="Edit profile" back />
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 50 }}>
          <Card><AvatarPicker d={d} set={set} /></Card>
          <Card>
            <Row style={{ alignItems: "flex-start" }}>
              <View style={{ flex: 1 }}><Label>First name</Label><Input value={d.first} onChangeText={(v) => set({ first: v })} /></View>
              <View style={{ flex: 1 }}><Label>Last name</Label><Input value={d.last} onChangeText={(v) => set({ last: v })} /></View>
            </Row>
            <Hint>Your player ID ({me.pid}) stays the same.</Hint>
            <Label>Email</Label>
            <Input value={me.email} editable={false} />
            <Hint>Email can't be changed yet. Ask an admin if you need to.</Hint>
            <AboutFields d={d} set={set} dobLocked />
          </Card>
          <View onLayout={mark("game")}><Card><StyleFields d={d} set={set} /></Card></View>
          <H2>Courts</H2>
          <CourtPicker d={d} set={set} />
          <View onLayout={mark("racquets")}><H2>Racquets</H2></View>
          <RacquetEditor d={d} set={set} />
          <ErrorText msg={err} />
          <Btn title={busy ? "Saving…" : "Save changes"} busy={busy} onPress={save} style={{ marginTop: 16 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}
