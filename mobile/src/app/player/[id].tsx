import { router, useLocalSearchParams } from "expo-router";
import { Star } from "phosphor-react-native";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { ProfileSections } from "@/components/Profile";
import { ScoreCard } from "@/components/ScoreCard";
import { Avatar, Btn, Card, ErrorText, H2, Loading, Row, Screen, T, TopBar } from "@/components/ui";
import { api, type PlayerProfile } from "@/lib/api";
import { useSession } from "@/lib/session";
import { C, F } from "@/lib/theme";

export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { me, refresh } = useSession();
  const [p, setP] = useState<PlayerProfile | null>(null); const [err, setErr] = useState("");
  const load = useCallback(() => api.get<PlayerProfile>(`/players/${id}`).then(setP).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { if (id === me?.id) router.replace("/me"); else load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (err) return <><TopBar title="Player" back /><Screen><ErrorText msg={err} /></Screen></>;
  if (!p || !me) return <><TopBar title="Player" back /><Loading /></>;
  const toggle = async () => {
    setP({ ...p, isFavourite: !p.isFavourite });
    try { if (p.isFavourite) await api.del(`/favourites/${p.id}`); else await api.put(`/favourites/${p.id}`); }
    finally { load(); refresh(); }
  };
  return (
    <>
      <TopBar title={p.first} back />
      <Screen>
        <View style={{ alignItems: "flex-end" }}>
          <Btn small kind={p.isFavourite ? "primary" : "ghost"} title={p.isFavourite ? "Favourite" : "Add to favourites"} onPress={toggle}
            icon={<Star size={16} weight={p.isFavourite ? "fill" : "regular"} color={C.ink} />} />
        </View>
        <ProfileSections u={p} courts={p.courts} racquets={p.racquets} record={p.record} activity={p.activity} />
        <H2>Head-to-head: you vs {p.first}</H2>
        <Card>
          <Row style={{ justifyContent: "space-around" }}>
            <View style={{ alignItems: "center" }}><Avatar u={me} size={44} /><T style={{ fontSize: 28, fontFamily: F.heavy }}>{p.h2h.myWins}</T><T style={{ fontSize: 12.5, color: C.mute }}>{me.first}</T></View>
            <T style={{ fontSize: 12.5, color: C.mute }}>{p.h2h.played} match{p.h2h.played === 1 ? "" : "es"}</T>
            <View style={{ alignItems: "center" }}><Avatar u={p} size={44} /><T style={{ fontSize: 28, fontFamily: F.heavy }}>{p.h2h.played - p.h2h.myWins}</T><T style={{ fontSize: 12.5, color: C.mute }}>{p.first}</T></View>
          </Row>
        </Card>
        {p.h2h.matches.map((m) => <ScoreCard key={m.id} m={m} showDate />)}
      </Screen>
    </>
  );
}
