import { Platform } from "react-native";

import { tokenNow } from "@/state/extras";

import { build, update } from "./errorReport";

/*
  An idea or a problem, written inside Durus and sent to the Durus server
  (owner, 1 Jan: "I don't like having to go to email"). It goes with the
  build, the update and the kind of phone, and nothing about the person.
  The owner reads them in Settings, on their own account only.
*/
const API = (process.env.EXPO_PUBLIC_QURAN_API ?? "").replace(/\/$/, "");
const KEY = process.env.EXPO_PUBLIC_DURUS_KEY ?? "";
const WAIT_MS = 15_000;

export type FeedbackKind = "idea" | "problem";
export const FEEDBACK_MOST = 2000;

async function ask(init: RequestInit): Promise<Response | null> {
  if (!API) return null;
  const stop = new AbortController();
  const id = setTimeout(() => stop.abort(), WAIT_MS);
  try {
    return await fetch(`${API}/feedback`, { ...init, signal: stop.signal });
  } catch {
    return null;
  } finally {
    clearTimeout(id);
  }
}

/* False when it did not arrive, so the words stay on the page to send again. */
export async function sendFeedback(kind: FeedbackKind, text: string): Promise<boolean> {
  const r = await ask({
    method: "POST",
    headers: { "content-type": "application/json", ...(KEY ? { "x-durus-key": KEY } : {}) },
    body: JSON.stringify({ kind, text: text.trim().slice(0, FEEDBACK_MOST), build: build(), update: update(), os: `${Platform.OS} ${String(Platform.Version)}` }),
  });
  return r?.ok === true;
}

export type FeedbackNote = { id: string; at: string; kind: FeedbackKind; text: string; build: string; os: string };

/* The newest first; null when they could not be had. The server gives them to the owner's account alone. */
export async function readFeedback(): Promise<FeedbackNote[] | null> {
  const token = await tokenNow();
  if (!token) return null;
  const r = await ask({ headers: { authorization: `Bearer ${token}` } });
  if (!r?.ok) return null;
  const rows = ((await r.json().catch(() => null)) as { rows?: FeedbackNote[] } | null)?.rows;
  return Array.isArray(rows) ? rows : null;
}
