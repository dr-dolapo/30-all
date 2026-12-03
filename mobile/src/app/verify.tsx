import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, TextInput, View, type TextInputInstance } from "react-native";
import { Btn, ErrorText, LinkText, Screen, StepBar, T, TopBar, useUi } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

/** 6-digit email code. One hidden field drives six boxes, so paste and iOS/Android code autofill work. */
export default function Verify() {
  const { email = "" } = useLocalSearchParams<{ email: string }>();
  const { signIn } = useSession(); const { toast } = useUi();
  const [code, setCode] = useState("");
  const [err, setErr] = useState(""); const [wait, setWait] = useState(60); const [checking, setChecking] = useState(false);
  const tried = useRef("");
  const input = useRef<TextInputInstance>(null);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const submit = async (c: string) => {
    if (c.length < 6 || checking || tried.current === c) return;
    tried.current = c; setErr(""); setChecking(true);
    try {
      const r = await api.post<{ token?: string }>("/auth/verify", { email, code: c });
      toast("Email verified");
      await signIn(r.token); // onboarding opens next
    } catch (e: any) { setErr(e.message); } finally { setChecking(false); }
  };
  useEffect(() => { if (code.length === 6) submit(code); }, [code]); // eslint-disable-line react-hooks/exhaustive-deps

  const resend = async () => {
    try { await api.post("/auth/resend", { email }); setWait(60); toast("A new code is on its way."); }
    catch (e: any) { if (e instanceof ApiError && e.status === 429) toast(e.message); else setErr(e.message); }
  };
  return (
    <>
      <TopBar title="Create account" back />
      <Screen>
        <StepBar step={2} />
        <T style={{ fontFamily: F.display, fontSize: 24 }}>Check your email</T>
        <T style={{ color: C.mute, marginTop: 4, lineHeight: 21 }}>We sent a 6-digit code to <T style={{ fontFamily: F.bold, color: C.ink }}>{email}</T>. <LinkText title="Wrong email?" onPress={() => router.back()} /></T>
        <View style={st.boxes} onTouchEnd={() => input.current?.focus()}>
          {Array.from({ length: 6 }, (_, i) => (
            <View key={i} style={[st.box, i === code.length && st.boxOn, !!err && st.boxBad]}>
              <T style={st.digit}>{code[i] ?? ""}</T>
            </View>
          ))}
          <TextInput ref={input} value={code} autoFocus maxLength={6} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"
            accessibilityLabel="6-digit code" caretHidden onChangeText={(v) => { setErr(""); tried.current = ""; setCode(v.replace(/\D/g, "").slice(0, 6)); }}
            style={st.hidden} />
        </View>
        <ErrorText msg={err} center />
        {checking && <T style={{ textAlign: "center", color: C.mute, marginTop: 8 }}>Checking…</T>}
        <T style={{ fontSize: 12.5, color: C.mute, textAlign: "center", marginVertical: 16, lineHeight: 19 }}>
          Didn't get it? {wait > 0 ? `Resend in ${wait}s` : <LinkText title="Resend code" onPress={resend} style={{ fontSize: 12.5 }} />} · Check your spam folder. The code expires in 10 minutes.
        </T>
        <Btn title="Verify" disabled={code.length < 6} busy={checking} onPress={() => { tried.current = ""; submit(code); }} />
      </Screen>
    </>
  );
}

const st = StyleSheet.create({
  boxes: { flexDirection: "row", justifyContent: "center", gap: 8, marginTop: 22, marginBottom: 6 },
  box: { width: 46, height: 56, borderRadius: 10, borderWidth: 1.5, borderColor: "#D6D6D6", backgroundColor: "#fff", alignItems: "center", justifyContent: "center" },
  boxOn: { borderColor: C.o },
  boxBad: { borderColor: C.bad },
  digit: { fontSize: 24, fontFamily: F.bold },
  hidden: { position: "absolute", opacity: 0.02, width: "100%", height: "100%", color: "transparent" },
});
