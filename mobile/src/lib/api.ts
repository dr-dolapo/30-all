import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import type { FormatKey, SetScore, Side } from "@shared/rules";
import { API_COMPAT, COMPAT_HEADER } from "@shared/version";

/**
 * The live 30-All API (`extra.apiUrl` in app.json). For testing against another server, set
 * EXPO_PUBLIC_API_URL when starting or building, e.g. EXPO_PUBLIC_API_URL=http://192.168.1.20:8787.
 */
export const API_URL: string = process.env.EXPO_PUBLIC_API_URL
  || (Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl
  || "https://thirtyall.app";

/* ---------- types (same shapes as the web app's src/api.ts) ---------- */

export interface PublicUser {
  id: string; pid: string; first: string; last: string; nationality: string | null;
  hand: string | null; backhand: string | null; shot: string | null; avatar: number; photoUrl: string | null;
  homeCourt?: string | null;
}
export interface CourtRef { id: string; name: string; area: string | null; status: string; role?: string; state?: string; address?: string | null; players?: number }
export interface Racquet { brand: string; model: string; custom: boolean; primary: boolean }
export interface Me extends PublicUser {
  email: string; status: "onboarding" | "active" | "suspended"; isAdmin: boolean; isUmpire?: boolean; gender: string | null; dob: string | null;
  whatsapp: string | null; heightCm: number | null; heightUnit: "metric" | "imperial";
  courts: CourtRef[]; racquets: Racquet[]; unread: number; favourites: string[];
}
export interface Match {
  id: string; type: "singles" | "doubles"; date: string; format: FormatKey; sets: SetScore[]; winner: Side;
  status: "pending" | "confirmed" | "rejected" | "expired"; court: { id: string; name: string } | null;
  submittedBy: string; submittedAt: number; resolvedAt: number | null; teamA: PublicUser[]; teamB: PublicUser[]; expiresAt?: number;
}
export interface PlayerProfile extends PublicUser {
  courts: CourtRef[]; racquets: Racquet[]; record: { played: number; won: number; lost: number; form: string[] };
  isFavourite: boolean; activity: { days: Record<string, number>; since: string }; h2h: { played: number; myWins: number; matches: Match[] };
}
export interface Notification { id: string; text: string; matchId: string | null; at: number; readAt: number | null }
export interface LbRow extends PublicUser { rank: number; pts: number; won: number; lost: number; streak: number }

/* ---------- session token (kept in the phone's secure storage) ---------- */

const KEY = "thirtyall.session";
let token: string | null = null;

export const tokenStore = {
  async load() {
    try { token = Platform.OS === "web" ? localStorage.getItem(KEY) : await SecureStore.getItemAsync(KEY); }
    catch { token = null; }
    return token;
  },
  async save(t: string | undefined) {
    if (!t) return;
    token = t;
    try { if (Platform.OS === "web") localStorage.setItem(KEY, t); else await SecureStore.setItemAsync(KEY, t); } catch { /* keeps working for this launch */ }
  },
  async clear() {
    token = null;
    try { if (Platform.OS === "web") localStorage.removeItem(KEY); else await SecureStore.deleteItemAsync(KEY); } catch { /* nothing to clear */ }
  },
};

/** Headers for anything that needs the session, such as profile photos. */
export const authHeaders = (): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {});

/** Profile photos come back as /api/photos/… paths on the 30-All server. */
export const absoluteUrl = (path: string) => (/^https?:/.test(path) ? path : API_URL + path);

/* ---------- requests ---------- */

export class ApiError extends Error {
  constructor(public status: number, message: string, public data?: any) { super(message); }
}

let onSignedOut: (() => void) | null = null;
/** The session provider listens for a 401 so an expired session goes back to the welcome screen. */
export const setSignedOutHandler = (fn: () => void) => { onSignedOut = fn; };

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { "X-Client": "mobile", [COMPAT_HEADER]: String(API_COMPAT), Accept: "application/json", ...authHeaders() };
  const init: RequestInit = { method, headers, credentials: "include" };
  if (body instanceof FormData) init.body = body;
  else if (body !== undefined) { init.body = JSON.stringify(body); headers["Content-Type"] = "application/json"; }
  let res: Response;
  try { res = await fetch(API_URL + "/api" + path, init); }
  catch { throw new ApiError(0, "Can't reach 30-All. Check your connection."); }
  const data = await res.json().catch(() => ({}));
  if (res.status === 426) throw new ApiError(426, "30-All has been updated. Update the app to keep going.", data);
  if (res.status === 401 && token && !path.startsWith("/auth/")) { await tokenStore.clear(); onSignedOut?.(); }
  if (!res.ok) throw new ApiError(res.status, data.error || "That didn't go through. Try again in a moment.", data);
  return data as T;
}

export const api = {
  get: <T>(p: string) => request<T>("GET", p),
  post: <T>(p: string, b?: unknown) => request<T>("POST", p, b ?? {}),
  put: <T>(p: string, b?: unknown) => request<T>("PUT", p, b ?? {}),
  del: <T>(p: string) => request<T>("DELETE", p),
};
