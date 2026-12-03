import { router } from "expo-router";
import { useState } from "react";
import { AVATAR_COUNT } from "@shared/data";
import { ageOn } from "@shared/rules";
import { AboutFields, AvatarPicker, CourtPicker, draftFromMe, type Draft } from "@/components/forms";
import { Btn, ErrorText, LinkText, Screen, StepBar, T, TopBar } from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

// Sign-up asks only what's needed to play and be found. Game, racquets, WhatsApp and height
// live in the "Finish your profile" checklist afterwards (same as the web app).
const STEPS = ["about", "courts", "photo"] as const;
const TITLES = {
  about: ["About you", "Your age stays private. It's only used for age-group events."],
  courts: ["Where do you play?", "Pick your home court. You can add 2 more later from your profile."],
  photo: ["Last thing: your look", "A real photo helps opponents recognise you at the court."],
};

function check(step: (typeof STEPS)[number], d: Draft): string {
  if (step === "about") {
    if (!d.gender) return "Choose your gender";
    if (!d.dob) return "Enter your full date of birth";
    if (ageOn(d.dob, new Date()) < 18) return "30-All is for players aged 18 and over for now";
  }
  if (step === "courts" && !d.homeCourt) return "Pick your home court";
  return "";
}

export default function Onboarding() {
  const { me, refresh, signOut } = useSession();
  const [d, setD] = useState<Draft | null>(me ? { ...draftFromMe(me), avatar: me.photoUrl ? me.avatar : Math.floor(Math.random() * AVATAR_COUNT) } : null);
  const [i, setI] = useState(0);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  if (!me || !d) return null;
  const step = STEPS[i];
  const set = (p: Partial<Draft>) => { setD({ ...d, ...p }); setErr(""); };

  const next = async () => {
    const e = check(step, d);
    if (e) return setErr(e);
    if (i < STEPS.length - 1) return setI(i + 1);
    setBusy(true);
    try {
      await api.put("/me", { gender: d.gender, dob: d.dob, nationality: d.nationality, homeCourt: d.homeCourt, secCourts: [], avatar: d.avatar, complete: true });
      await refresh();
      router.replace("/welcome-done");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <>
      <TopBar title="Create account" back={i === 0 ? undefined : () => setI(i - 1)} right={i === 0 ? <LinkText title="Log out" onPress={signOut} style={{ fontSize: 13 }} /> : undefined} />
      <Screen key={step}>
        <StepBar step={i + 3} />
        <T style={{ fontFamily: F.display, fontSize: 24 }}>{TITLES[step][0]}</T>
        <T style={{ color: C.mute, marginTop: 4, marginBottom: 4 }}>{TITLES[step][1]}</T>
        {step === "about" && <AboutFields d={d} set={set} signup />}
        {step === "courts" && <CourtPicker d={d} set={set} homeOnly />}
        {step === "photo" && <AvatarPicker d={d} set={set} compact />}
        <ErrorText msg={err} />
        <Btn title={i === STEPS.length - 1 ? (busy ? "Saving…" : "Finish") : "Continue"} busy={busy} onPress={next} style={{ marginTop: 18 }} />
      </Screen>
    </>
  );
}
