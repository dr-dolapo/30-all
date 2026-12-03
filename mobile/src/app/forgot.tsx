import { router } from "expo-router";
import { useState } from "react";
import { Btn, ErrorText, Input, Label, Screen, T, TopBar, useUi } from "@/components/ui";
import { api } from "@/lib/api";
import { C, F } from "@/lib/theme";

export default function Forgot() {
  const { toast } = useUi();
  const [step, setStep] = useState<1 | 2>(1);
  const [email, setEmail] = useState(""); const [code, setCode] = useState(""); const [password, setPassword] = useState("");
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => { setErr(""); setBusy(true); try { await fn(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); } };
  const send = () => run(async () => { await api.post("/auth/forgot", { email: email.trim() }); setStep(2); });
  const reset = () => run(async () => {
    await api.post("/auth/reset", { email: email.trim(), code, password });
    toast("Password updated. Log in with your new password.");
    router.replace("/login");
  });
  return (
    <>
      <TopBar title="Reset password" back />
      <Screen>
        {step === 1 ? (
          <>
            <T style={{ fontFamily: F.display, fontSize: 24 }}>Reset your password</T>
            <T style={{ color: C.mute, marginTop: 4 }}>Enter your email and we'll send you a 6-digit code.</T>
            <Label>Email</Label>
            <Input value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <ErrorText msg={err} />
            <Btn title="Send code" busy={busy} disabled={!email} onPress={send} style={{ marginTop: 16 }} />
          </>
        ) : (
          <>
            <T style={{ fontFamily: F.display, fontSize: 24 }}>Check your email</T>
            <T style={{ color: C.mute, marginTop: 4, lineHeight: 21 }}>If <T style={{ fontFamily: F.bold, color: C.ink }}>{email}</T> has an account, we've sent it a code. It expires in 10 minutes.</T>
            <Label>Code</Label>
            <Input value={code} onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 6))} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" />
            <Label>New password</Label>
            <Input value={password} onChangeText={setPassword} secureTextEntry placeholder="At least 8 characters" autoComplete="new-password" textContentType="newPassword" />
            <ErrorText msg={err} />
            <Btn title="Set new password" busy={busy} disabled={code.length < 6 || password.length < 8} onPress={reset} style={{ marginTop: 16 }} />
          </>
        )}
      </Screen>
    </>
  );
}
