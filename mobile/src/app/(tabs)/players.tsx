import { router } from "expo-router";
import { Fire, MagnifyingGlass, X } from "phosphor-react-native";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from "react-native";
import { Avatar, ErrorText, fullName, Loading, T, TopBar } from "@/components/ui";
import { api, type LbRow } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

/** What it takes to pass the player directly above you, in show-up points (a singles win is 3). */
function nextStep(me: LbRow | undefined, above: LbRow | undefined): string | null {
  if (!me) return null;
  if (me.won + me.lost === 0) return "Log your first match to get on the board. A singles win earns 3, and even a loss earns 1.";
  if (!above) return "You're top of the table. Keep logging matches to stay there.";
  const gap = above.pts - me.pts;
  if (gap <= 0) return `Level on points with ${above.first} (#${above.rank}). One win puts you above.`;
  const wins = Math.floor(gap / 3) + 1;
  return `${gap} point${gap > 1 ? "s" : ""} behind ${above.first} (#${above.rank}). Win ${wins} singles match${wins > 1 ? "es" : ""} to pass ${above.first}.`;
}

const ROW_H = 64;

/** This season's leaderboard, opened with your own row in the middle of the screen. */
export default function Players() {
  const { me } = useSession();
  const [data, setData] = useState<{ season: string; players: LbRow[] } | null>(null);
  const [err, setErr] = useState("");
  const [searching, setSearching] = useState(false);
  const [q, setQ] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const listRef = useRef<FlatList<LbRow>>(null);
  const load = useCallback(() => api.get<{ season: string; players: LbRow[] }>("/leaderboard").then(setData).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const rows = data?.players ?? [];
  const mineIdx = me ? rows.findIndex((r) => r.id === me.id) : -1;
  const mine = rows[mineIdx], above = mineIdx > 0 ? rows[mineIdx - 1] : undefined;
  const needle = q.trim().toLowerCase();
  const shown = needle ? rows.filter((r) => fullName(r).toLowerCase().includes(needle) || r.pid.toLowerCase().includes(needle)) : rows;
  useEffect(() => {
    if (mineIdx > 3 && !needle) setTimeout(() => listRef.current?.scrollToIndex({ index: mineIdx, viewPosition: 0.5, animated: false }), 50);
  }, [data, needle]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!me) return <Loading />;

  const renderRow = ({ item: r }: { item: LbRow }) => {
    const isMe = r.id === me.id, isTarget = !needle && above?.id === r.id;
    return (
      <Pressable onPress={() => router.push(isMe ? "/me" : `/player/${r.id}`)} style={({ pressed }) => [st.row, isMe && st.me, isTarget && st.target, pressed && { backgroundColor: "#F5F5F5" }]}>
        <View style={st.line}>
          <T style={st.pos}>{r.rank}</T>
          <Avatar u={r} size={36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <T style={st.nm} numberOfLines={1}>{fullName(r)}</T>
              {isMe && <View style={st.youPill}><T style={{ fontSize: 10, fontFamily: F.bold, color: "#fff" }}>You</T></View>}
            </View>
            <T style={st.wl}>{r.won}W, {r.lost}L</T>
            {isTarget && <T style={st.tgt}>Your next target</T>}
          </View>
          <View style={st.fl}><Fire size={14} weight="fill" color={r.streak ? C.oText : "#C4C4C4"} /><T style={[st.flT, !r.streak && { color: "#C4C4C4" }]}>{r.streak}</T></View>
          <T style={st.pts}>{r.pts}</T>
        </View>
        {isMe && !needle && <View style={st.next}><T style={{ fontSize: 13, color: "#4a2208", lineHeight: 19 }}>{nextStep(mine, above)}</T></View>}
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <TopBar title="Players" right={
        <Pressable hitSlop={10} accessibilityLabel={searching ? "Close search" : "Search players"} onPress={() => { setSearching(!searching); if (searching) setQ(""); }} style={[st.iconBtn, searching && { backgroundColor: C.oSoft }]}>
          {searching ? <X size={20} weight="bold" color={C.ink} /> : <MagnifyingGlass size={20} weight="bold" color={C.ink} />}
        </Pressable>} />
      {searching && (
        <View style={st.search}>
          <MagnifyingGlass size={18} color={C.mute} />
          <TextInput autoFocus placeholder="Search by name or player ID" placeholderTextColor="#999" value={q} onChangeText={setQ} autoCorrect={false} style={st.searchIn} />
        </View>
      )}
      <ErrorText msg={err} center />
      {!data ? <Loading /> : (
        <FlatList
          ref={listRef}
          data={shown}
          keyExtractor={(r) => r.id}
          renderItem={renderRow}
          onScrollToIndexFailed={({ index }) => listRef.current?.scrollToOffset({ offset: index * ROW_H, animated: false })}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30, paddingTop: 10 }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={C.o} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
          ListHeaderComponent={<View style={st.head}><T style={[st.hT, { width: 28 }]}>Pos</T><T style={[st.hT, { flex: 1, marginLeft: 10 }]}>Player</T><T style={[st.hT, { width: 46, textAlign: "right" }]}>Streak</T><T style={[st.hT, { width: 46, textAlign: "right" }]}>Pts</T></View>}
          ListEmptyComponent={<T style={{ textAlign: "center", color: C.mute, padding: 24 }}>No players match "{q.trim()}".</T>}
          ListFooterComponent={<T style={st.foot}>{data.season} season · Singles win 3 · Doubles win 2 · Any loss 1. Only confirmed scores count, and only your first 3 matches a month against the same opponent earn points.</T>}
        />
      )}
    </View>
  );
}

const st = StyleSheet.create({
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  search: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#fff", borderRadius: 12, marginHorizontal: 16, marginTop: 10, paddingHorizontal: 12, height: 44 },
  searchIn: { flex: 1, fontSize: 16, fontFamily: F.regular, color: C.ink },
  head: { flexDirection: "row", paddingHorizontal: 14, paddingBottom: 8 },
  hT: { fontSize: 10.5, fontFamily: F.bold, color: C.mute, textTransform: "uppercase", letterSpacing: 0.5 },
  row: { backgroundColor: "#fff", paddingVertical: 11, paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: "#F2F2F2" },
  line: { flexDirection: "row", alignItems: "center", gap: 10 },
  me: { backgroundColor: "#FFF1E7" },
  target: { borderLeftWidth: 3, borderLeftColor: C.o },
  pos: { width: 28, textAlign: "center", fontFamily: F.display, fontSize: 15 },
  nm: { fontFamily: F.bold, fontSize: 14.5, flexShrink: 1 },
  youPill: { backgroundColor: C.ink, borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  wl: { fontSize: 12, color: C.mute },
  tgt: { fontSize: 11, fontFamily: F.bold, color: C.oText, marginTop: 1 },
  fl: { width: 46, flexDirection: "row", justifyContent: "flex-end", alignItems: "center", gap: 2 },
  flT: { fontFamily: F.bold, fontSize: 13, color: C.oText },
  pts: { width: 46, textAlign: "right", fontFamily: F.display, fontSize: 17 },
  next: { backgroundColor: "#fff", borderRadius: 10, padding: 10, marginTop: 8, marginLeft: 38 },
  foot: { fontSize: 12, color: C.mute, textAlign: "center", marginTop: 14, marginHorizontal: 8, lineHeight: 18 },
});
