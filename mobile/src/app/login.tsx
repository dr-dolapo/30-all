import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Btn, ErrorText, Input, Label, LinkText, Screen, T, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

export default function Login() {
  const { signIn } = useSession();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      const r = await api.post<{ needsVerification?: boolean; token?: string }>("/auth/login", { email: email.trim(), password });
      if (r.needsVerification) { router.push({ pathname: "/verify", params: { email: email.trim() } }); return; }
      await signIn(r.token); // the app moves on to Matches (or onboarding) by itself
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  return (
    <>
      <TopBar title="Log in" back />
      <Screen>
        <T style={{ fontFamily: F.display, fontSize: 24 }}>Welcome back</T>
        <T style={{ color: C.mute, marginTop: 4 }}>Log in to enter scores and see your record.</T>
        <Label>Email</Label>
        <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
        <Label>Password</Label>
        <Input value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" onSubmitEditing={submit} returnKeyType="go" />
        <ErrorText msg={err} />
        <Btn title={busy ? "Logging in…" : "Log in"} busy={busy} disabled={!email || !password} onPress={submit} style={{ marginTop: 18 }} />
        <View style={{ alignItems: "center", marginTop: 16, gap: 18 }}>
          <LinkText title="Forgot password?" onPress={() => router.push("/forgot")} />
          <T style={{ fontSize: 13, color: C.mute }}>New here? <LinkText title="Create an account" onPress={() => router.replace("/signup")} style={{ fontSize: 13 }} /></T>
        </View>
      </Screen>
    </>
  );
}
