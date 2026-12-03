import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setSignedOutHandler, tokenStore, type Me } from "./api";

interface Session {
  me: Me | null;
  loading: boolean;
  refresh: () => Promise<Me | null>;
  /** After login or email verification: keep the token, then load the profile. */
  signIn: (token?: string) => Promise<Me | null>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Session>(null as unknown as Session);
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try { const m = await api.get<Me>("/me"); setMe(m); return m; }
    catch { setMe(null); return null; }
    finally { setLoading(false); }
  }, []);

  useEffect(() => {
    setSignedOutHandler(() => setMe(null));
    tokenStore.load().then(refresh);
  }, [refresh]);

  const signIn = useCallback(async (token?: string) => { await tokenStore.save(token); return refresh(); }, [refresh]);
  const signOut = useCallback(async () => {
    await api.post("/auth/logout").catch(() => {});
    await tokenStore.clear();
    setMe(null);
  }, []);

  return <Ctx.Provider value={{ me, loading, refresh, signIn, signOut }}>{children}</Ctx.Provider>;
}
