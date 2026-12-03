import { router } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { Btn, ErrorText, Input, Label, LinkText, Row, Screen, StepBar, T, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { C, F } from "@/lib/theme";

export default function Signup() {
  const [f, setF] = useState({ first: "", last: "", email: "", password: "" });
  const [show, setShow] = useState(false);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      await api.post("/auth/signup", { ...f, email: f.email.trim() });
      router.push({ pathname: "/verify", params: { email: f.email.trim() } });
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const field = (k: keyof typeof f) => ({ value: f[k], onChangeText: (v: string) => setF({ ...f, [k]: v }) });
  return (
    <>
      <TopBar title="Create account" back />
      <Screen>
        <StepBar step={1} />
        <T style={{ fontFamily: F.display, fontSize: 24 }}>Let's get you on court</T>
        <T style={{ color: C.mute, marginTop: 4 }}>Your friends will find you by this name.</T>
        <Row style={{ alignItems: "flex-start" }}>
          <View style={{ flex: 1 }}><Label required>First name</Label><Input {...field("first")} autoComplete="given-name" textContentType="givenName" /></View>
          <View style={{ flex: 1 }}><Label required>Last name</Label><Input {...field("last")} autoComplete="family-name" textContentType="familyName" /></View>
        </Row>
        <Label required>Email</Label>
        <Input {...field("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
        <Label required>Password</Label>
        <View>
          <Input {...field("password")} secureTextEntry={!show} placeholder="At least 8 characters" autoComplete="new-password" textContentType="newPassword" style={{ paddingRight: 64 }} />
          <Pressable onPress={() => setShow(!show)} style={{ position: "absolute", right: 12, top: 0, bottom: 0, justifyContent: "center" }} accessibilityRole="button">
            <T style={{ color: C.oText, fontFamily: F.semibold, fontSize: 13 }}>{show ? "Hide" : "Show"}</T>
          </Pressable>
        </View>
        <ErrorText msg={err} />
        <Btn title={busy ? "Creating…" : "Create account"} busy={busy} onPress={submit} style={{ marginTop: 18 }} />
        <T style={{ fontSize: 13, color: C.mute, textAlign: "center", marginTop: 14 }}>Already have an account? <LinkText title="Log in" onPress={() => router.replace("/login")} style={{ fontSize: 13 }} /></T>
      </Screen>
    </>
  );
}
