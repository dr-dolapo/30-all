import { CaretLeft, CaretRight } from "phosphor-react-native";
import { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { C, F } from "@/lib/theme";
import { Btn, T } from "./ui";

const pad = (n: number) => String(n).padStart(2, "0");
const iso = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

/** Month calendar: dots on days with matches, days outside min–max can't be picked. */
export function Calendar({ selected, min, max, marked, onSelect }: { selected: string; min: string; max: string; marked?: Set<string>; onSelect: (d: string) => void }) {
  const [month, setMonth] = useState({ y: +selected.slice(0, 4), m: +selected.slice(5, 7) - 1 });
  const { y, m } = month;
  const first = new Date(Date.UTC(y, m, 1));
  const start = (first.getUTCDay() + 6) % 7;
  const dim = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const cells: Array<string | null> = [...Array(start).fill(null), ...Array.from({ length: dim }, (_, i) => iso(y, m, i + 1))];
  while (cells.length % 7) cells.push(null);
  const move = (n: number) => { let mm = m + n, yy = y; if (mm < 0) { mm = 11; yy--; } if (mm > 11) { mm = 0; yy++; } setMonth({ y: yy, m: mm }); };
  const canPrev = iso(y, m, 1) > min, canNext = iso(y, m, dim) < max;
  return (
    <View>
      <View style={st.head}>
        <Pressable disabled={!canPrev} onPress={() => move(-1)} hitSlop={10} accessibilityLabel="Previous month"><CaretLeft size={22} color={canPrev ? C.ink : "#ccc"} weight="bold" /></Pressable>
        <T style={{ fontFamily: F.bold }}>{first.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}</T>
        <Pressable disabled={!canNext} onPress={() => move(1)} hitSlop={10} accessibilityLabel="Next month"><CaretRight size={22} color={canNext ? C.ink : "#ccc"} weight="bold" /></Pressable>
      </View>
      <View style={st.grid}>
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <T key={i} style={st.dow}>{d}</T>)}
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={st.cell} />;
          const off = d < min || d > max, sel = d === selected;
          return (
            <Pressable key={i} disabled={off} onPress={() => onSelect(d)} style={[st.cell, sel && { backgroundColor: C.o }]} accessibilityLabel={d}>
              <T style={[{ fontSize: 14 }, off && { color: "#C8C8C8" }, sel && { color: C.ink, fontFamily: F.bold }]}>{+d.slice(8)}</T>
              {marked?.has(d) && <View style={[st.dot, sel && { backgroundColor: "#fff" }]} />}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function CalendarModal({ selected, min, max, marked, onPick, onClose }: { selected: string; min: string; max: string; marked?: Set<string>; onPick: (d: string) => void; onClose: () => void }) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={st.bg} onPress={onClose}>
        <Pressable style={st.box} onPress={() => {}}>
          <Calendar selected={selected} min={min} max={max} marked={marked} onSelect={onPick} />
          <Btn kind="ghost" title="Close" onPress={onClose} style={{ marginTop: 12 }} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const st = StyleSheet.create({
  head: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8, paddingHorizontal: 4 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dow: { width: `${100 / 7}%`, textAlign: "center", fontSize: 11, color: C.mute, fontFamily: F.semibold, paddingVertical: 4 },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  dot: { position: "absolute", bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: C.o },
  bg: { flex: 1, backgroundColor: "rgba(0,0,0,.45)", justifyContent: "center", padding: 20 },
  box: { backgroundColor: "#fff", borderRadius: 16, padding: 16 },
});
