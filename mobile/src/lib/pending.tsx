import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { AppState } from "react-native";
import { api, type Match } from "./api";
import { useSession } from "./session";

/** Pending scores, shared by the Matches tab and the tab-bar badge. Refreshed when the app comes back to the front. */
interface Pending { pending: Match[]; toAnswer: number; reload: () => Promise<void> }
const Ctx = createContext<Pending>({ pending: [], toAnswer: 0, reload: async () => {} });
export const usePending = () => useContext(Ctx);

export function PendingProvider({ children }: { children: ReactNode }) {
  const { me, refresh } = useSession();
  const [pending, setPending] = useState<Match[]>([]);
  const reload = useCallback(async () => { try { setPending(await api.get<Match[]>("/matches/pending")); } catch { /* keep the last list */ } }, []);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") { reload(); refresh(); } });
    return () => sub.remove();
  }, [reload, refresh]);
  const toAnswer = me ? pending.filter((m) => m.teamB.some((p) => p.id === me.id)).length : 0;
  return <Ctx.Provider value={{ pending, toAnswer, reload }}>{children}</Ctx.Provider>;
}
