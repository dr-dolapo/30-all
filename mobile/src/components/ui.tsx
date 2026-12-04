import { Image } from "expo-image";
import { router } from "expo-router";
import { CaretLeft, X } from "phosphor-react-native";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator, Animated, FlatList, Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput,
  useWindowDimensions, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SvgXml } from "react-native-svg";
import { avatarSVG } from "@shared/avatars";
import { absoluteUrl, authHeaders, type PublicUser } from "@/lib/api";
import { C, F, R } from "@/lib/theme";

/* ---------- text ---------- */

export function T({ style, children, ...p }: TextProps) {
  return <Text {...p} style={[s.t, style]}>{children}</Text>;
}
export const H2 = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <T style={[s.h2, style]}>{children}</T>;
export const Hint = ({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) => <T style={[s.hint, style]}>{children}</T>;
export const Label = ({ children, required }: { children: ReactNode; required?: boolean }) => (
  <T style={s.label}>{children}{required ? <T style={{ color: C.oText }}> *</T> : null}</T>
);
export const ErrorText = ({ msg, center }: { msg?: string; center?: boolean }) => (msg ? <T style={[s.err, center && { textAlign: "center" }]}>{msg}</T> : null);

/** Renders **marked** details in bold (notifications use this). */
export function RichText({ text, style }: { text: string; style?: StyleProp<TextStyle> }) {
  return <T style={style}>{text.split("**").map((p, i) => (i % 2 ? <T key={i} style={{ fontFamily: F.bold }}>{p}</T> : p))}</T>;
}

/* ---------- buttons & inputs ---------- */

type BtnKind = "primary" | "ghost" | "dark" | "ok" | "bad" | "white";
export function Btn({ title, onPress, kind = "primary", small, disabled, busy, style, icon }: {
  title: string; onPress?: () => void; kind?: BtnKind; small?: boolean; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>; icon?: ReactNode;
}) {
  const bg = { primary: C.o, ghost: C.ghost, dark: C.ink, ok: C.ok, bad: C.bad, white: "#fff" }[kind];
  const fg = kind === "primary" || kind === "ghost" || kind === "white" ? C.ink : "#fff";
  const off = disabled || busy;
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!off }} disabled={off} onPress={onPress}
      style={({ pressed }) => [s.btn, small && s.btnSm, { backgroundColor: off ? "#CCCCCC" : bg, transform: [{ scale: pressed ? 0.97 : 1 }] }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>{icon}<T style={[s.btnT, small && { fontSize: 13 }, { color: off ? "#666" : fg }]}>{title}</T></View>}
    </Pressable>
  );
}

export function LinkText({ title, onPress, style }: { title: string; onPress: () => void; style?: StyleProp<TextStyle> }) {
  return <T style={[s.link, style]} onPress={onPress}>{title}</T>;
}

export function Input(p: TextInputProps & { style?: StyleProp<TextStyle> }) {
  const [focus, setFocus] = useState(false);
  return (
    <TextInput placeholderTextColor="#999" {...p}
      onFocus={(e) => { setFocus(true); p.onFocus?.(e); }} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
      style={[s.inp, focus && { borderColor: C.o }, p.editable === false && { backgroundColor: "#F2F2F2", color: "#888" }, p.style]} />
  );
}

/** Two or more side-by-side options (Singles/Doubles, Right/Left …). */
export function Seg<V extends string>({ value, options, labels, onChange }: { value: V | ""; options: readonly V[]; labels?: string[]; onChange: (v: V) => void }) {
  return (
    <View style={s.seg} accessibilityRole="radiogroup">
      {options.map((o, i) => (
        <Pressable key={o} accessibilityRole="radio" accessibilityState={{ checked: value === o }} onPress={() => onChange(o)} style={[s.segB, value === o && s.segOn]}>
          <T style={[s.segT, value === o && { color: C.ink }]}>{labels?.[i] ?? o}</T>
        </Pressable>
      ))}
    </View>
  );
}

export function Chip({ title, on, onPress }: { title: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} style={[s.chip, on && s.chipOn]}>
      <T style={[s.chipT, on && { color: C.oText, fontFamily: F.semibold }]}>{title}</T>
    </Pressable>
  );
}

/** A form field that opens a list to pick from (replaces the web's <select>). */
export function SelectField<V extends string>({ value, options, onChange, placeholder, label, disabled, display }: {
  value: V | ""; options: readonly V[]; onChange: (v: V) => void; placeholder?: string; label?: string; disabled?: boolean; display?: (v: V) => string;
}) {
  const [open, setOpen] = useState(false);
  const show = display ?? ((v: V) => v);
  return (
    <>
      <Pressable disabled={disabled} onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={label}
        style={[s.inp, s.select, disabled && { backgroundColor: "#F2F2F2" }]}>
        <T style={{ color: value ? (disabled ? "#888" : C.ink) : "#999", flex: 1 }} numberOfLines={1}>{value ? show(value) : placeholder ?? "Choose…"}</T>
        {!disabled && <T style={{ color: C.mute }}>▾</T>}
      </Pressable>
      {open && (
        <Sheet title={label ?? placeholder ?? "Choose"} onClose={() => setOpen(false)} scroll={false}>
          <FlatList data={options as V[]} keyExtractor={(o) => o} style={{ maxHeight: 460 }} initialScrollIndex={Math.max(0, options.indexOf(value as V))}
            getItemLayout={(_, i) => ({ length: 48, offset: 48 * i, index: i })}
            renderItem={({ item }) => (
              <Pressable onPress={() => { onChange(item); setOpen(false); }} style={[s.opt, item === value && { backgroundColor: C.oSoft }]}>
                <T style={[{ fontSize: 16 }, item === value && { fontFamily: F.semibold, color: C.oText }]}>{show(item)}</T>
              </Pressable>
            )} />
        </Sheet>
      )}
    </>
  );
}

/* ---------- layout ---------- */

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function TopBar({ title, back, right, dark }: { title: string; back?: boolean | (() => void); right?: ReactNode; dark?: boolean }) {
  const top = useSafeAreaInsets().top;
  return (
    <View style={[s.top, { paddingTop: top + 10 }, dark && { backgroundColor: C.ink, borderBottomColor: C.ink }]}>
      {back ? (
        <Pressable hitSlop={12} accessibilityLabel="Back" onPress={() => (typeof back === "function" ? back() : router.back())}>
          <CaretLeft size={22} weight="bold" color={dark ? "#fff" : C.ink} />
        </Pressable>
      ) : <Image source={dark ? require("../../assets/logo-white.png") : require("../../assets/logo-black.png")} style={{ width: 34, height: 34, borderRadius: 6 }} />}
      <T style={[s.topT, dark && { color: "#fff" }]} numberOfLines={1}>{title}</T>
      {right}
    </View>
  );
}

export function Screen({ children, scroll = true, pad = true, bottom = 40, style, refresh }: {
  children: ReactNode; scroll?: boolean; pad?: boolean; bottom?: number; style?: StyleProp<ViewStyle>; refresh?: ReactNode;
}) {
  if (!scroll) return <View style={[{ flex: 1, backgroundColor: C.bg }, pad && { padding: 16 }, style]}>{children}</View>;
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" refreshControl={refresh as any} contentContainerStyle={[pad && { padding: 16 }, { paddingBottom: bottom }, style]}>{children}</ScrollView>
    </KeyboardAvoidingView>
  );
}

export const Row = ({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>;

export const Loading = () => <View style={{ padding: 40, alignItems: "center" }}><ActivityIndicator color={C.o} /></View>;
export const Empty = ({ children }: { children: ReactNode }) => <T style={s.empty}>{children}</T>;

export function Pill({ text, tone }: { text: string; tone: "pend" | "ok" | "bad" | "o" }) {
  const c = { pend: [C.warnSoft, C.warn], ok: [C.okSoft, C.ok], bad: [C.badSoft, C.bad], o: [C.oSoft, C.oText] }[tone];
  return <View style={[s.pill, { backgroundColor: c[0] }]}><T style={[s.pillT, { color: c[1] }]}>{text}</T></View>;
}

export function StepBar({ step, total = 5 }: { step: number; total?: number }) {
  return (
    <View style={{ marginBottom: 14 }}>
      <View style={{ flexDirection: "row", gap: 4 }}>{Array.from({ length: total }, (_, i) => <View key={i} style={[s.step, i < step && { backgroundColor: C.o }]} />)}</View>
      <T style={{ fontSize: 12, color: C.mute, marginTop: 6 }}>Step {step} of {total}</T>
    </View>
  );
}

/* ---------- avatar ---------- */

export function Avatar({ u, size = 40, ring }: { u: Pick<PublicUser, "avatar" | "photoUrl"> | null | undefined; size?: number; ring?: boolean }) {
  const box = { width: size, height: size, borderRadius: size / 2, overflow: "hidden" as const, backgroundColor: "#eee" };
  return (
    <View style={[box, ring && { borderWidth: 3, borderColor: "#fff" }]}>
      {u?.photoUrl
        ? <Image source={{ uri: absoluteUrl(u.photoUrl), headers: authHeaders() }} style={{ width: "100%", height: "100%" }} contentFit="cover" cachePolicy="memory-disk" />
        : <SvgXml xml={avatarSVG(u?.avatar ?? 0)} width="100%" height="100%" />}
    </View>
  );
}

/* ---------- sheets, dialogs, toasts ---------- */

/** Height of the on-screen keyboard (0 when hidden). Measured directly, because inside a sheet (a Modal)
 *  Android doesn't resize the screen for the keyboard, so it would cover the sheet's fields and results. */
export function useKeyboardHeight() {
  const [h, setH] = useState(0);
  useEffect(() => {
    const ios = Platform.OS === "ios";
    const show = Keyboard.addListener(ios ? "keyboardWillShow" : "keyboardDidShow", (e) => setH(e.endCoordinates.height));
    const hide = Keyboard.addListener(ios ? "keyboardWillHide" : "keyboardDidHide", () => setH(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  return h;
}

export function Sheet({ title, onClose, children, scroll = true, right }: { title: string; onClose: () => void; children: ReactNode; scroll?: boolean; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const kb = useKeyboardHeight();
  const winH = useWindowDimensions().height;
  // with the keyboard up, the sheet sits on top of it and its list shrinks to the space that's left
  const listMax = kb ? Math.max(160, winH - kb - insets.top - 150) : 620;
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={{ flex: 1 }}>
        <Pressable style={s.sheetBg} onPress={onClose} accessibilityLabel="Close" />
        <View style={[s.sheet, { paddingBottom: (kb ? 12 : insets.bottom + 18), marginBottom: kb }]}>
          <View style={s.grabber} />
          <Row style={{ marginBottom: 10 }}>
            <T style={s.sheetT}>{title}</T>
            {right}
            <Pressable hitSlop={10} onPress={onClose} accessibilityLabel="Close" style={s.xbtn}><X size={18} weight="bold" color={C.ink} /></Pressable>
          </Row>
          {scroll ? <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: listMax }}>{children}</ScrollView> : children}
        </View>
      </View>
    </Modal>
  );
}

type ConfirmOpts = { title: string; body: string; ok: string; danger?: boolean; onOk: () => void };
interface Ui { toast: (msg: string) => void; confirm: (o: ConfirmOpts) => void }
const UiCtx = createContext<Ui>(null as unknown as Ui);
export const useUi = () => useContext(UiCtx);

export function UiProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<string | null>(null);
  const [dlg, setDlg] = useState<ConfirmOpts | null>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const top = useSafeAreaInsets().top;
  const toast = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    timer.current = setTimeout(() => Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setMsg(null)), 3200);
  }, [fade]);
  return (
    <UiCtx.Provider value={{ toast, confirm: setDlg }}>
      {children}
      {msg && (
        <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={[s.toast, { top: top + 10, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) }] }]}>
          <T style={{ color: "#fff", fontSize: 14 }}>{msg}</T>
        </Animated.View>
      )}
      {dlg && (
        <Modal visible transparent animationType="fade" onRequestClose={() => setDlg(null)}>
          <View style={s.dlgBg}>
            <View style={s.dlg}>
              <T style={s.dlgT}>{dlg.title}</T>
              <T style={{ color: C.ink2, marginBottom: 18, lineHeight: 21 }}>{dlg.body}</T>
              <Row>
                <Btn kind="ghost" title="Cancel" style={{ flex: 1 }} onPress={() => setDlg(null)} />
                <Btn kind={dlg.danger ? "bad" : "primary"} title={dlg.ok} style={{ flex: 1 }} onPress={() => { const f = dlg.onOk; setDlg(null); f(); }} />
              </Row>
            </View>
          </View>
        </Modal>
      )}
    </UiCtx.Provider>
  );
}

export const fullName = (u: { first: string; last: string } | null | undefined) => (u ? `${u.first} ${u.last}` : "Unknown");
export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.round(h / 24)}d ago`;
};

export const s = StyleSheet.create({
  t: { fontFamily: F.regular, fontSize: 15, color: C.ink },
  h2: { fontFamily: F.display, fontSize: 14, letterSpacing: 0.3, color: C.ink2, textTransform: "uppercase", marginTop: 18, marginBottom: 8, marginHorizontal: 2 },
  hint: { color: C.mute, fontSize: 12.5, marginTop: 5 },
  label: { fontFamily: F.semibold, fontSize: 13, color: C.ink2, marginTop: 14, marginBottom: 6 },
  err: { color: C.bad, fontSize: 13, marginTop: 8 },
  link: { color: C.oText, fontFamily: F.semibold },
  btn: { borderRadius: 12, paddingVertical: 14, paddingHorizontal: 16, alignItems: "center", justifyContent: "center", minHeight: 50 },
  btnSm: { paddingVertical: 8, paddingHorizontal: 12, minHeight: 36, borderRadius: 9 },
  btnT: { fontFamily: F.bold, fontSize: 15.5 },
  inp: { borderWidth: 1.5, borderColor: "#D6D6D6", borderRadius: 10, backgroundColor: "#fff", paddingHorizontal: 12, paddingVertical: Platform.OS === "ios" ? 13 : 10, fontSize: 16, fontFamily: F.regular, color: C.ink },
  select: { flexDirection: "row", alignItems: "center" },
  opt: { height: 48, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10 },
  seg: { flexDirection: "row", backgroundColor: "#E4E4E4", borderRadius: 10, padding: 3, gap: 3 },
  segB: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: "center" },
  segOn: { backgroundColor: "#fff", borderWidth: 2, borderColor: C.o },
  segT: { fontFamily: F.semibold, fontSize: 14, color: C.ink2 },
  chip: { paddingVertical: 7, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1.5, borderColor: "#D6D6D6", backgroundColor: "#fff" },
  chipOn: { borderColor: C.o, backgroundColor: C.oSoft },
  chipT: { fontSize: 13, fontFamily: F.medium },
  card: { backgroundColor: C.card, borderRadius: R, padding: 14, marginBottom: 12 },
  top: { backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#E6E6E6", paddingHorizontal: 16, paddingBottom: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  topT: { fontFamily: F.display, fontSize: 19, flex: 1, color: C.ink },
  empty: { textAlign: "center", color: C.mute, paddingVertical: 24, paddingHorizontal: 10, lineHeight: 21 },
  pill: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2, alignSelf: "flex-start" },
  pillT: { fontSize: 11, fontFamily: F.bold },
  step: { flex: 1, height: 4, borderRadius: 2, backgroundColor: "#D5D5D5" },
  sheetBg: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,.4)" },
  sheet: { marginTop: "auto", backgroundColor: "#fff", borderTopLeftRadius: 20, borderTopRightRadius: 20, paddingHorizontal: 16, paddingTop: 8, maxHeight: "92%" },
  grabber: { width: 40, height: 5, borderRadius: 3, backgroundColor: "#D0D0D0", alignSelf: "center", marginBottom: 10 },
  sheetT: { fontFamily: F.display, fontSize: 19, flex: 1 },
  xbtn: { width: 32, height: 32, borderRadius: 16, backgroundColor: "#EFEFEF", alignItems: "center", justifyContent: "center" },
  toast: { position: "absolute", left: 16, right: 16, backgroundColor: C.ink, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 16, zIndex: 100, elevation: 10, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  dlgBg: { flex: 1, backgroundColor: "rgba(0,0,0,.45)", justifyContent: "center", padding: 22 },
  dlg: { backgroundColor: "#fff", borderRadius: 16, padding: 20 },
  dlgT: { fontFamily: F.display, fontSize: 18, marginBottom: 8 },
});
