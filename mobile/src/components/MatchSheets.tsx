import { Plus } from "phosphor-react-native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { addDaysISO, evalScore, FORMATS, lagosToday, MAX_BACKDATE_DAYS, type FormatKey } from "@shared/rules";
import { api, type CourtRef, type Match, type PublicUser } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";
import { CalendarModal } from "./Calendar";
import { ScoreCard } from "./ScoreCard";
import { Avatar, Btn, Chip, Empty, ErrorText, fullName, H2, Hint, Input, Label, Loading, Row, Seg, SelectField, Sheet, T, useUi } from "./ui";

type Slot = "partner" | "opp0" | "opp1";
const niceDate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });

/** Add a score, in two steps: match details, then players and games. */
export function AddScoreSheet({ defaultDate, onClose, onSubmitted }: { defaultDate: string; onClose: () => void; onSubmitted: () => void }) {
  const { me } = useSession(); const { toast } = useUi();
  const today = lagosToday(), minDate = addDaysISO(today, -MAX_BACKDATE_DAYS);
  const tooOld = defaultDate < minDate;
  const home = me?.courts.find((c) => c.role === "home" && (c.status === "approved" || c.status === "pending"));

  const [phase, setPhase] = useState<1 | 2>(1);
  const [type, setType] = useState<"singles" | "doubles">("singles");
  const [date, setDate] = useState(tooOld ? today : defaultDate);
  const [calOpen, setCalOpen] = useState(false);
  const [courtId, setCourtId] = useState(home?.id ?? "");
  const [format, setFormat] = useState<FormatKey>("bo3");
  const [courts, setCourts] = useState<CourtRef[]>([]);
  const [people, setPeople] = useState<Record<Slot, PublicUser | null>>({ partner: null, opp0: null, opp1: null });
  const [raw, setRaw] = useState<Array<[string, string]>>([["", ""], ["", ""], ["", ""]]);
  const [picker, setPicker] = useState<Slot | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  useEffect(() => { api.get<CourtRef[]>("/ref/courts").then(setCourts).catch(() => {}); }, []);
  if (!me) return null;

  // home court first, then the player's own pending courts, then every approved court
  const mine = me.courts.filter((c) => c.status === "pending");
  const courtOptions = [...(home ? [home] : []), ...mine.filter((c) => c.id !== home?.id), ...courts.filter((c) => c.id !== home?.id && !mine.some((p) => p.id === c.id))];
  const courtLabel = (id: string) => {
    const c = courtOptions.find((x) => x.id === id); if (!c) return "";
    return c.name + (c.id === home?.id ? (c.status === "pending" ? " (home, pending)" : " (home)") : c.status === "pending" ? " (pending)" : "");
  };

  const Fm = FORMATS[format];
  const cols = Fm.kind === "stb" ? 1 : Fm.sets;
  const score = evalScore(format, raw);
  let thirdOff = true;
  if (Fm.sets === 3) {
    const s1 = evalScore("set6", [raw[0]]), s2 = evalScore("set6", [raw[1]]);
    thirdOff = !(s1.winner && s2.winner && s1.winner !== s2.winner);
  }
  const isD = type === "doubles";
  const playersReady = !!people.opp0 && (!isD || (!!people.partner && !!people.opp1));
  const ready = score.complete && !score.error && playersReady;
  const setCell = (i: number, j: 0 | 1, v: string) => setRaw(raw.map((r, k) => (k === i ? (j === 0 ? [v.replace(/\D/g, "").slice(0, 2), r[1]] : [r[0], v.replace(/\D/g, "").slice(0, 2)]) : r)) as Array<[string, string]>);
  const taken = [me.id, people.partner?.id, people.opp0?.id, people.opp1?.id].filter(Boolean) as string[];
  const winner = !score.error && playersReady ? score.winner : undefined;

  const next = () => {
    setErr("");
    if (!courtId) return setErr("Choose the court you played on");
    if (date < minDate || date > today) return setErr(`Pick a date within the last ${MAX_BACKDATE_DAYS} days`);
    setPhase(2);
  };
  const submit = async () => {
    setErr(""); setBusy(true);
    try {
      await api.post("/matches", {
        type, date, courtId, format,
        partner: isD ? people.partner?.id : undefined,
        opponents: [people.opp0?.id, isD ? people.opp1?.id : null].filter(Boolean),
        sets: raw.slice(0, cols).map((r, i) => (Fm.sets === 3 && i === 2 && thirdOff ? ["", ""] : r)),
      });
      const opp = [people.opp0, isD ? people.opp1 : null].filter(Boolean) as PublicUser[];
      toast(`Score sent. ${opp.map((p) => p.first).join(" & ")} ${opp.length > 1 ? "have" : "has"} been notified.`);
      onSubmitted();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  const playerRow = (u: PublicUser | null, label: string, team: "A" | "B", slot?: Slot) => (
    <Pressable key={label + (slot ?? "me")} disabled={!slot} onPress={() => slot && setPicker(slot)} style={({ pressed }) => [st.seRow, pressed && slot && { backgroundColor: "#F6F6F6" }]}>
      {u ? <Avatar u={u} size={40} /> : <View style={st.sePlus}><Plus size={20} weight="bold" color={C.ink} /></View>}
      <View style={{ flex: 1 }}>
        <T style={[{ fontFamily: F.bold }, winner && winner !== team && { color: "#767676" }]}>{u ? fullName(u) : "Add player"}</T>
        <T style={st.seSmall}>{label}</T>
      </View>
      {u && winner === team && <View style={st.win}><T style={{ color: "#fff", fontFamily: F.heavy, fontSize: 12, letterSpacing: 0.7 }}>WIN</T></View>}
      {u && slot && <T style={{ color: C.oText, fontFamily: F.semibold, fontSize: 12.5 }}>Change</T>}
    </Pressable>
  );

  return (
    <Sheet title={phase === 1 ? "Add a score" : "Score"} onClose={onClose} right={<T style={{ fontSize: 12, color: C.mute, marginRight: 8 }}>Step {phase} of 2</T>}>
      {phase === 1 ? (
        <>
          <Label>Match type</Label>
          <Seg value={type} options={["singles", "doubles"] as const} labels={["Singles", "Doubles"]} onChange={setType} />
          <Label>Date</Label>
          <Pressable onPress={() => setCalOpen(true)} style={st.dateBtn} accessibilityRole="button"><T>{niceDate(date)}</T></Pressable>
          {tooOld && <Hint>Scores can only be logged for the last {MAX_BACKDATE_DAYS} days, so this is set to today.</Hint>}
          <Label>Court</Label>
          <SelectField label="Court" placeholder="Choose court…" value={courtId} options={courtOptions.map((c) => c.id)} display={courtLabel} onChange={setCourtId} />
          <Label>Format</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
            {(Object.keys(FORMATS) as FormatKey[]).map((k) => <Chip key={k} title={FORMATS[k].label} on={format === k} onPress={() => { setFormat(k); setRaw([["", ""], ["", ""], ["", ""]]); }} />)}
          </View>
          <Hint>{Fm.sub}</Hint>
          <ErrorText msg={err} />
          <Btn title="Continue" onPress={next} style={{ marginTop: 18 }} />
          {calOpen && <CalendarModal selected={date} min={minDate} max={today} onClose={() => setCalOpen(false)} onPick={(d) => { setDate(d); setCalOpen(false); }} />}
        </>
      ) : (
        <>
          <View style={st.se}>
            {playerRow(me, isD ? "TEAM 1" : "PLAYER 1", "A")}
            {isD && playerRow(people.partner, "TEAM 1", "A", "partner")}
            <View style={st.seScore}>
              {Array.from({ length: cols }, (_, i) => {
                const off = Fm.sets === 3 && i === 2 && thirdOff;
                const label = Fm.kind === "stb" ? "TIE-BREAK" : `SET ${i + 1}`;
                return (
                  <View key={i} style={[st.seCol, off && { opacity: 0.35 }]}>
                    <T style={st.seLbl}>{label}</T>
                    {[0, 1].map((j) => (
                      <TextInput key={j} keyboardType="number-pad" maxLength={2} editable={!off} accessibilityLabel={`${j ? "Team 2" : "Team 1"}, ${label}`}
                        value={off ? "" : raw[i][j]} onChangeText={(v) => setCell(i, j as 0 | 1, v)} style={[st.cell, off && { backgroundColor: "#F2F2F2" }]} />
                    ))}
                  </View>
                );
              })}
            </View>
            {playerRow(people.opp0, isD ? "TEAM 2" : "PLAYER 2", "B", "opp0")}
            {isD && playerRow(people.opp1, "TEAM 2", "B", "opp1")}
          </View>
          <ErrorText msg={score.error} center />
          <ErrorText msg={err} center />
          <Row style={{ marginTop: 16 }}>
            <Btn kind="ghost" title="Back" style={{ flex: 1 }} onPress={() => { setErr(""); setPhase(1); }} />
            <Btn title={busy ? "Sending…" : "Submit score"} style={{ flex: 1 }} disabled={!ready} busy={busy} onPress={submit} />
          </Row>
          <Hint style={{ textAlign: "center", marginTop: 8 }}>{isD ? "One opponent needs to accept within 7 days." : "Your opponent needs to accept within 7 days."}</Hint>
          {picker && <PlayerPicker exclude={taken} onClose={() => setPicker(null)} onPick={(u) => { setPeople({ ...people, [picker]: u }); setPicker(null); }} />}
        </>
      )}
    </Sheet>
  );
}

export function PlayerPicker({ exclude, onPick, onClose }: { exclude: string[]; onPick: (u: PublicUser) => void; onClose: () => void }) {
  const [q, setQ] = useState(""); const [favs, setFavs] = useState<PublicUser[] | null>(null); const [res, setRes] = useState<PublicUser[] | null>(null); const [err, setErr] = useState("");
  useEffect(() => { api.get<PublicUser[]>("/favourites").then(setFavs).catch(() => setFavs([])); }, []);
  useEffect(() => {
    if (!q.trim()) { setRes(null); return; }
    const t = setTimeout(() => api.get<PublicUser[]>(`/players?q=${encodeURIComponent(q.trim())}`).then(setRes).catch((e) => setErr(e.message)), 250);
    return () => clearTimeout(t);
  }, [q]);
  const filt = (l: PublicUser[] | null) => (l ?? []).filter((u) => !exclude.includes(u.id));
  const row = (u: PublicUser) => (
    <Pressable key={u.id} onPress={() => onPick(u)} style={st.pl}>
      <Avatar u={u} size={38} />
      <View style={{ flex: 1 }}><T style={{ fontFamily: F.semibold }}>{fullName(u)}</T><T style={st.pid}>{u.pid}{u.homeCourt ? ` · ${u.homeCourt}` : ""}</T></View>
    </Pressable>
  );
  return (
    <Sheet title="Add player" onClose={onClose}>
      <Input autoFocus placeholder="Search first name, last name or ID" value={q} onChangeText={setQ} autoCorrect={false} autoCapitalize="none" />
      <ErrorText msg={err} />
      <View style={{ marginTop: 6 }}>
        {res !== null ? (filt(res).length ? filt(res).map(row) : <Empty>No registered player matches "{q}".{"\n"}Only players on 30-All can be added.</Empty>)
          : <><H2>Favourites</H2>{favs === null ? <Loading /> : filt(favs).length ? filt(favs).map(row) : <Empty>No favourites yet. Star players on their profile, or search above.</Empty>}</>}
      </View>
    </Sheet>
  );
}

export function PendingSheet({ pending, onClose, onChanged }: { pending: Match[]; onClose: () => void; onChanged: () => void }) {
  const { me } = useSession(); const { toast, confirm } = useUi();
  if (!me) return null;
  const toAnswer = pending.filter((m) => m.teamB.some((p) => p.id === me.id));
  const waiting = pending.filter((m) => m.teamA.some((p) => p.id === me.id));
  const act = async (m: Match, action: "accept" | "reject" | "delete") => {
    try {
      if (action === "delete") await api.del(`/matches/${m.id}`); else await api.post(`/matches/${m.id}/${action}`);
      toast(action === "accept" ? "Score accepted. Everyone in the match has been notified." : action === "reject" ? "Score rejected. Everyone in the match has been notified." : "Pending score deleted.");
      onChanged();
    } catch (e: any) { toast(e.message); }
  };
  const actions = (m: Match) => {
    if (m.teamB.some((p) => p.id === me.id)) return (
      <Row>
        <Btn small kind="bad" title="Reject" style={{ flex: 1 }} onPress={() => confirm({ title: "Reject this score?", body: "It won't be recorded. Everyone in the match will be told, and it can be entered again.", ok: "Reject", danger: true, onOk: () => act(m, "reject") })} />
        <Btn small kind="ok" title="Accept score" style={{ flex: 1 }} onPress={() => act(m, "accept")} />
      </Row>
    );
    if (m.submittedBy === me.id) return <Btn small kind="ghost" title="Delete & re-enter" onPress={() => confirm({ title: "Delete this pending score?", body: "Your opponents won't see it any more. You can enter the correct score again.", ok: "Delete", danger: true, onOk: () => act(m, "delete") })} />;
    return <T style={{ fontSize: 12.5, color: C.mute }}>Your partner entered this. Waiting for an opponent to accept.</T>;
  };
  return (
    <Sheet title="Pending scores" onClose={onClose}>
      {toAnswer.length > 0 && <><H2>Needs your answer ({toAnswer.length})</H2>{toAnswer.map((m) => <ScoreCard key={m.id} m={m} showDate actions={actions(m)} />)}</>}
      {waiting.length > 0 && <><H2>Waiting on opponents</H2>{waiting.map((m) => <ScoreCard key={m.id} m={m} showDate actions={actions(m)} />)}</>}
      {pending.length === 0 && <Empty>Nothing pending. Every score has been answered.</Empty>}
      <T style={{ fontSize: 12.5, color: C.mute, textAlign: "center", marginVertical: 6 }}>Scores not accepted within 7 days are rejected automatically.</T>
    </Sheet>
  );
}

const st = StyleSheet.create({
  dateBtn: { borderWidth: 1.5, borderColor: "#D6D6D6", borderRadius: 10, backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: 13 },
  se: { borderRadius: 14, borderWidth: 1, borderColor: "#E3E3E3", overflow: "hidden", backgroundColor: "#fff" },
  seRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: "#E3E3E3", marginTop: -1 },
  sePlus: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, borderColor: "#222", alignItems: "center", justifyContent: "center" },
  seSmall: { fontSize: 11, fontFamily: F.semibold, letterSpacing: 0.5, color: "#666" },
  win: { backgroundColor: C.ok, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  seScore: { flexDirection: "row", justifyContent: "center", gap: 14, backgroundColor: "#E3E6E6", paddingTop: 12, paddingBottom: 16, borderTopWidth: 1, borderTopColor: "#D6D6D6" },
  seCol: { alignItems: "center", gap: 10 },
  seLbl: { fontSize: 11, fontFamily: F.bold, letterSpacing: 0.6, color: "#333" },
  cell: { width: 54, height: 50, borderWidth: 1.5, borderColor: "#C9C9C9", borderRadius: 10, backgroundColor: "#fff", textAlign: "center", fontSize: 21, fontFamily: F.bold, color: C.ink },
  pl: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "#F0F0F0" },
  pid: { fontSize: 12, color: C.mute },
});
