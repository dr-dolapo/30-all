// Profile form pieces shared by onboarding and Edit profile (mirrors src/forms.tsx on the web).
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { AVATAR_NAMES, avatarSVG } from "@shared/avatars";
import { BACKHANDS, GENDERS, HANDS, NATIONALITIES, SHOTS, STATES, WHATSAPP_CODES } from "@shared/data";
import { absoluteUrl, api, authHeaders, type CourtRef, type Me, type Racquet } from "@/lib/api";
import { C, F } from "@/lib/theme";
import { Btn, Card, Chip, Empty, ErrorText, H2, Hint, Input, Label, LinkText, Pill, Row, Seg, SelectField, T, useUi } from "./ui";

export interface Draft {
  first: string; last: string;
  gender: string; dob: string; nationality: string; waCode: string; wa: string;
  heightUnit: "metric" | "imperial"; cm: string; ft: string; inch: string;
  hand: string; backhand: string; shot: string;
  state: string; homeCourt: string; secCourts: string[]; courtNames: Record<string, CourtRef>;
  racquets: Racquet[]; avatar: number; photoUrl: string | null;
}
type Set = (patch: Partial<Draft>) => void;

export function draftFromMe(me: Me): Draft {
  const code = WHATSAPP_CODES.find((c) => me.whatsapp?.startsWith(c)) ?? "+234";
  const tin = me.heightCm ? Math.round(me.heightCm / 2.54) : 0;
  const home = me.courts.find((c) => c.role === "home");
  const names: Record<string, CourtRef> = {};
  me.courts.forEach((c) => (names[c.id] = c));
  return {
    first: me.first, last: me.last,
    gender: me.gender ?? "", dob: me.dob ?? "", nationality: me.nationality ?? "Nigeria",
    waCode: code, wa: me.whatsapp ? me.whatsapp.slice(code.length).trim() : "",
    heightUnit: me.heightUnit ?? "metric", cm: me.heightCm ? String(me.heightCm) : "", ft: tin ? String(Math.floor(tin / 12)) : "", inch: tin ? String(tin % 12) : "",
    hand: me.hand ?? "", backhand: me.backhand ?? "", shot: me.shot ?? "",
    state: home?.state ?? "Lagos", homeCourt: home?.id ?? "", secCourts: me.courts.filter((c) => c.role === "secondary").map((c) => c.id), courtNames: names,
    racquets: me.racquets.length ? me.racquets : [{ brand: "", model: "", custom: false, primary: true }],
    avatar: me.avatar, photoUrl: me.photoUrl,
  };
}

export function heightCm(d: Draft): number | null {
  if (d.heightUnit === "metric") return d.cm ? Math.round(Number(d.cm)) : null;
  if (!d.ft) return null;
  return Math.round((Number(d.ft) * 12 + Number(d.inch || 0)) * 2.54);
}

/** Builds the PUT /me body from the draft. */
export function profileBody(d: Draft) {
  // a racquet left completely blank is just the empty starter row, not a racquet
  const rs = d.racquets.filter((r) => r.brand.trim() || r.model.trim());
  const hasPrimary = rs.some((r) => r.primary);
  return {
    ...(rs.length ? { racquets: rs.map((r, i) => ({ brand: r.brand.trim(), model: r.model.trim(), custom: r.custom, primary: hasPrimary ? r.primary : i === 0 })) } : {}),
    gender: d.gender || undefined, nationality: d.nationality,
    whatsapp: d.wa.trim() ? `${d.waCode} ${d.wa.trim()}` : "",
    heightUnit: d.heightUnit, heightCm: heightCm(d),
    hand: d.hand || undefined, backhand: d.backhand || null, shot: d.shot || null,
    homeCourt: d.homeCourt, secCourts: d.secCourts,
    avatar: d.avatar,
  };
}

/* ---------- date of birth (day / month / year) ---------- */

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function DobField({ value, onChange, locked }: { value: string; onChange: (v: string) => void; locked?: boolean }) {
  const [y, setY] = useState(value.slice(0, 4)), [m, setM] = useState(value ? String(+value.slice(5, 7)) : ""), [d, setD] = useState(value ? String(+value.slice(8, 10)) : "");
  const top = new Date().getFullYear() - 18;
  const years = Array.from({ length: 83 }, (_, i) => String(top - i));
  const dim = y && m ? new Date(+y, +m, 0).getDate() : 31;
  const days = Array.from({ length: dim }, (_, i) => String(i + 1));
  const emit = (yy: string, mm: string, dd: string) => {
    if (yy && mm && dd) { const max = new Date(+yy, +mm, 0).getDate(); onChange(`${yy}-${mm.padStart(2, "0")}-${String(Math.min(+dd, max)).padStart(2, "0")}`); }
  };
  return (
    <Row>
      <View style={{ flex: 0.8 }}><SelectField label="Day" placeholder="Day" disabled={locked} value={d} options={days} onChange={(v) => { setD(v); emit(y, m, v); }} /></View>
      <View style={{ flex: 1.4 }}><SelectField label="Month" placeholder="Month" disabled={locked} value={m} options={MONTHS.map((_, i) => String(i + 1))} display={(v) => MONTHS[+v - 1]} onChange={(v) => { setM(v); emit(y, v, d); }} /></View>
      <View style={{ flex: 1 }}><SelectField label="Year" placeholder="Year" disabled={locked} value={y} options={years} onChange={(v) => { setY(v); emit(v, m, d); }} /></View>
    </Row>
  );
}

/** `signup` shows only what sign-up needs (gender, date of birth, nationality). */
export function AboutFields({ d, set, dobLocked, signup }: { d: Draft; set: Set; dobLocked?: boolean; signup?: boolean }) {
  return (
    <>
      <Label required>Gender</Label>
      <Seg value={d.gender as (typeof GENDERS)[number]} options={GENDERS} onChange={(v) => set({ gender: v })} />
      <Label required>Date of birth</Label>
      <DobField value={d.dob} locked={dobLocked} onChange={(v) => set({ dob: v })} />
      <Hint>{dobLocked ? "Only an admin can change this." : "You must be 18 or older. Used later for age-group events."}</Hint>
      <Label required={!signup}>Nationality</Label>
      <SelectField label="Nationality" value={d.nationality} options={NATIONALITIES} onChange={(v) => set({ nationality: v })} />
      {signup ? (
        <View style={st.note}><T style={{ fontSize: 13, color: C.ink2, lineHeight: 19 }}>WhatsApp, height, your game and racquets are optional. Add them any time under <T style={{ fontFamily: F.bold, fontSize: 13 }}>Finish your profile</T>.</T></View>
      ) : (
        <>
          <Label>WhatsApp number</Label>
          <Row>
            <View style={{ width: 96 }}><SelectField label="Country code" value={d.waCode} options={WHATSAPP_CODES} onChange={(v) => set({ waCode: v })} /></View>
            <Input style={{ flex: 1 }} keyboardType="phone-pad" placeholder="803 000 0000" value={d.wa} onChangeText={(v) => set({ wa: v })} />
          </Row>
          <Hint>Only admins can see this.</Hint>
          <Label>Height</Label>
          <Seg value={d.heightUnit} options={["metric", "imperial"] as const} labels={["Metric (cm)", "Imperial (ft/in)"]} onChange={(v) => set({ heightUnit: v })} />
          <View style={{ marginTop: 8 }}>
            {d.heightUnit === "metric"
              ? <Input keyboardType="number-pad" placeholder="e.g. 178" value={d.cm} onChangeText={(v) => set({ cm: v.replace(/\D/g, "") })} />
              : <Row>
                  <View style={{ flex: 1 }}><SelectField label="Feet" placeholder="ft" value={d.ft} options={["4", "5", "6", "7"]} display={(v) => `${v} ft`} onChange={(v) => set({ ft: v })} /></View>
                  <View style={{ flex: 1 }}><SelectField label="Inches" placeholder="in" value={d.inch} options={Array.from({ length: 12 }, (_, i) => String(i))} display={(v) => `${v} in`} onChange={(v) => set({ inch: v })} /></View>
                </Row>}
          </View>
          <Hint>Hidden from other players.</Hint>
        </>
      )}
    </>
  );
}

export function StyleFields({ d, set }: { d: Draft; set: Set }) {
  return (
    <>
      <Label>Handedness</Label>
      <Seg value={d.hand as (typeof HANDS)[number]} options={HANDS} onChange={(v) => set({ hand: v })} />
      <Label>Backhand</Label>
      <Seg value={d.backhand as (typeof BACKHANDS)[number]} options={BACKHANDS} onChange={(v) => set({ backhand: v })} />
      <Label>Favourite shot</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {SHOTS.map((s) => <Chip key={s} title={s} on={d.shot === s} onPress={() => set({ shot: d.shot === s ? "" : s })} />)}
      </View>
    </>
  );
}

/* ---------- courts ---------- */

/** `homeOnly` (sign-up): search, busiest courts first, and only a home court to pick. */
export function CourtPicker({ d, set, homeOnly }: { d: Draft; set: Set; homeOnly?: boolean }) {
  const { toast } = useUi();
  const [list, setList] = useState<CourtRef[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(""); const [addr, setAddr] = useState(""); const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { setList(null); api.get<CourtRef[]>(`/ref/courts?state=${encodeURIComponent(d.state)}`).then(setList).catch(() => setList([])); }, [d.state]);

  const remember = (c: CourtRef) => ({ ...d.courtNames, [c.id]: c });
  const pick = (c: CourtRef, kind: "home" | "sec") => {
    if (kind === "home") set({ homeCourt: d.homeCourt === c.id ? "" : c.id, secCourts: d.secCourts.filter((x) => x !== c.id), courtNames: remember(c) });
    else if (d.secCourts.includes(c.id)) set({ secCourts: d.secCourts.filter((x) => x !== c.id) });
    else if (d.secCourts.length >= 2) toast("You can pick up to 2 secondary courts.");
    else set({ secCourts: [...d.secCourts, c.id], homeCourt: d.homeCourt === c.id ? "" : d.homeCourt, courtNames: remember(c) });
  };
  const submit = async () => {
    setErr("");
    try {
      const c = await api.post<CourtRef>("/courts", { name, address: addr, state: d.state });
      setList((l) => [...(l ?? []), c]);
      const patch: Partial<Draft> = { courtNames: remember(c) };
      if (!d.homeCourt) patch.homeCourt = c.id; else if (!homeOnly && d.secCourts.length < 2) patch.secCourts = [...d.secCourts, c.id];
      set(patch); setAdding(false); setName(""); setAddr("");
      toast(`${c.name} was sent to the admins for approval.`);
    } catch (e: any) { setErr(e.message); }
  };
  const elsewhere = [d.homeCourt, ...d.secCourts].filter((id) => id && list && !list.some((c) => c.id === id));
  const needle = q.trim().toLowerCase();
  const shown = (list ?? []).filter((c) => !needle || c.name.toLowerCase().includes(needle) || (c.area ?? "").toLowerCase().includes(needle));
  const players = (c: CourtRef) => (c.players ? `${c.players} player${c.players === 1 ? "" : "s"}` : "");

  return (
    <>
      {homeOnly ? (
        <Row>
          <Input style={{ flex: 1.4 }} placeholder={`Search courts in ${d.state}`} value={q} onChangeText={setQ} autoCorrect={false} />
          <View style={{ flex: 1 }}><SelectField label="State" value={d.state} options={STATES} onChange={(v) => { setQ(""); set({ state: v }); }} /></View>
        </Row>
      ) : (
        <>
          <Label>Country</Label>
          <SelectField label="Country" value="Nigeria" options={["Nigeria"]} disabled onChange={() => {}} />
          <Hint>Only Nigeria is available for now.</Hint>
          <Label>State</Label>
          <SelectField label="State" value={d.state} options={STATES} onChange={(v) => set({ state: v })} />
        </>
      )}
      {elsewhere.length > 0 && <Hint>{homeOnly ? "Home court" : "Also selected"}: {elsewhere.map((id) => d.courtNames[id]?.name ?? "a court").join(", ")}</Hint>}
      <Card style={{ marginTop: 12, paddingVertical: 4 }}>
        {list === null ? <Empty>Loading courts…</Empty> : shown.length === 0 ? <Empty>{needle ? `No courts match "${q.trim()}".` : `No approved courts in ${d.state} yet. Add yours below.`}</Empty> :
          shown.map((c, i) => (
            <View key={c.id} style={[st.pl, i === shown.length - 1 && { borderBottomWidth: 0 }]}>
              <View style={{ flex: 1 }}>
                <Row gap={6} style={{ flexWrap: "wrap" }}><T style={{ fontFamily: F.semibold }}>{c.name}</T>{c.status === "pending" && <Pill tone="pend" text="Pending" />}</Row>
                <T style={st.sub}>{[players(c), c.area].filter(Boolean).join(" · ")}</T>
              </View>
              <Chip title="Home" on={d.homeCourt === c.id} onPress={() => pick(c, "home")} />
              {!homeOnly && <Chip title="2nd" on={d.secCourts.includes(c.id)} onPress={() => pick(c, "sec")} />}
            </View>
          ))}
      </Card>
      <Card>
        {!adding ? <LinkText title={homeOnly ? "Can't find it? Add your court" : "Can't find your court? Add it"} onPress={() => setAdding(true)} /> : (
          <>
            <T style={{ fontFamily: F.semibold }}>Add a court in {d.state}</T>
            <Hint>The admins will review it. It shows as Pending on your profile until it's approved.</Hint>
            <Label>Court name</Label><Input value={name} onChangeText={setName} />
            <Label>Approximate address</Label><Input value={addr} onChangeText={setAddr} />
            <ErrorText msg={err} />
            <Row style={{ marginTop: 10 }}>
              <Btn small kind="ghost" title="Cancel" onPress={() => setAdding(false)} />
              <Btn small kind="dark" title="Submit court" onPress={submit} />
            </Row>
          </>
        )}
      </Card>
    </>
  );
}

/* ---------- racquets ---------- */

export function RacquetEditor({ d, set }: { d: Draft; set: Set }) {
  const [models, setModels] = useState<Record<string, string[]>>({});
  useEffect(() => { api.get<Record<string, string[]>>("/ref/racquets").then(setModels).catch(() => {}); }, []);
  const upd = (i: number, patch: Partial<Racquet>) => set({ racquets: d.racquets.map((r, k) => (k === i ? { ...r, ...patch } : r)) });
  const remove = (i: number) => {
    const rs = d.racquets.filter((_, k) => k !== i);
    if (!rs.some((r) => r.primary) && rs[0]) rs[0] = { ...rs[0], primary: true };
    set({ racquets: rs });
  };
  const OTHER = "__other";
  return (
    <>
      {d.racquets.map((r, i) => (
        <Card key={i}>
          <Row style={{ justifyContent: "space-between", marginBottom: 8 }}>
            <Pressable onPress={() => set({ racquets: d.racquets.map((x, k) => ({ ...x, primary: k === i })) })} style={{ flexDirection: "row", alignItems: "center", gap: 8 }} accessibilityRole="radio" accessibilityState={{ checked: r.primary }}>
              <View style={[st.radio, r.primary && { borderColor: C.o }]}>{r.primary && <View style={st.radioDot} />}</View>
              <T style={{ fontFamily: F.semibold, fontSize: 13 }}>Primary</T>
            </Pressable>
            {d.racquets.length > 1 && <LinkText title="Remove" onPress={() => remove(i)} style={{ color: C.mute, fontSize: 13 }} />}
          </Row>
          <SelectField label="Racquet brand" placeholder="Brand…" value={r.custom ? OTHER : r.brand} options={[...Object.keys(models), OTHER]}
            display={(v) => (v === OTHER ? "Not listed – type my own" : v)}
            onChange={(v) => (v === OTHER ? upd(i, { custom: true, brand: "", model: "" }) : upd(i, { custom: false, brand: v, model: "" }))} />
          <View style={{ height: 8 }} />
          {r.custom ? (
            <>
              <Row>
                <Input style={{ flex: 1 }} placeholder="Brand, e.g. Diadem" value={r.brand} onChangeText={(v) => upd(i, { brand: v })} />
                <Input style={{ flex: 1 }} placeholder="Model, e.g. Elevate 98" value={r.model} onChangeText={(v) => upd(i, { model: v })} />
              </Row>
              <Hint>Racquets you type in only appear on your own profile, not in the list for others.</Hint>
            </>
          ) : r.brand ? (
            <SelectField label="Racquet model" placeholder="Model…" value={r.model} options={models[r.brand] ?? [r.model]} onChange={(v) => upd(i, { model: v })} />
          ) : null}
        </Card>
      ))}
      {d.racquets.length < 3 && <Btn kind="ghost" title="+ Add another racquet" onPress={() => set({ racquets: [...d.racquets, { brand: "", model: "", custom: false, primary: false }] })} />}
    </>
  );
}

/* ---------- photo or avatar ---------- */

export function AvatarPicker({ d, set, compact }: { d: Draft; set: Set; compact?: boolean }) {
  const { toast } = useUi();
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(!compact);
  const upload = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (r.canceled || !r.assets?.[0]) return;
    const a = r.assets[0];
    const type = a.mimeType && ["image/jpeg", "image/png", "image/webp"].includes(a.mimeType) ? a.mimeType : "image/jpeg";
    setBusy(true);
    try {
      const fd = new FormData();
      if (a.file) fd.append("photo", a.file); // web
      else fd.append("photo", { uri: a.uri, name: a.fileName ?? "photo.jpg", type } as unknown as Blob);
      const res = await api.post<{ photoUrl: string }>("/me/photo", fd);
      set({ photoUrl: res.photoUrl });
    } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const chooseAvatar = async (i: number) => {
    if (d.photoUrl) { try { await api.del("/me/photo"); } catch { /* keep going */ } }
    set({ avatar: i, photoUrl: null });
  };
  const ids = all ? AVATAR_NAMES.map((_, i) => i) : [d.avatar, ...[0, 2, 7, 11, 14].filter((i) => i !== d.avatar)].slice(0, 4);
  return (
    <>
      <View style={{ alignItems: "center", marginVertical: 12 }}>
        <View style={st.big}>
          {d.photoUrl
            ? <Image source={{ uri: absoluteUrl(d.photoUrl), headers: authHeaders() }} style={{ width: "100%", height: "100%" }} contentFit="cover" />
            : <SvgXml xml={avatarSVG(d.avatar)} width="100%" height="100%" />}
        </View>
      </View>
      <Btn kind="ghost" busy={busy} title={d.photoUrl ? "Upload a different photo" : "Upload a photo"} onPress={upload} />
      {!compact && <Hint style={{ textAlign: "center" }}>JPG, PNG or WebP, up to 5 MB.</Hint>}
      <H2>{compact ? "Or keep an avatar" : "Or choose an avatar"}</H2>
      <View style={st.grid}>
        {ids.map((i) => {
          const on = d.avatar === i && !d.photoUrl;
          return (
            <Pressable key={i} accessibilityLabel={AVATAR_NAMES[i]} accessibilityState={{ selected: on }} onPress={() => chooseAvatar(i)} style={[st.av, on && { borderColor: C.o }]}>
              <SvgXml xml={avatarSVG(i)} width="100%" height="100%" />
            </Pressable>
          );
        })}
        {!all && <Pressable onPress={() => setAll(true)} style={[st.av, st.more]}><T style={{ fontFamily: F.semibold, fontSize: 13 }}>More</T></Pressable>}
      </View>
    </>
  );
}

const st = StyleSheet.create({
  note: { backgroundColor: C.oSoft, borderRadius: 10, padding: 12, marginTop: 16 },
  pl: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  sub: { fontSize: 12, color: C.mute, marginTop: 2 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: "#BBB", alignItems: "center", justifyContent: "center" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.o },
  big: { width: 96, height: 96, borderRadius: 48, overflow: "hidden", backgroundColor: "#eee" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  av: { width: "17.5%", aspectRatio: 1, borderRadius: 999, overflow: "hidden", borderWidth: 3, borderColor: "transparent" },
  more: { backgroundColor: "#E1E1E1", alignItems: "center", justifyContent: "center" },
});
