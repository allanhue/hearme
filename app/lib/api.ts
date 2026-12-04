import type { Role } from "./auth";

const BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    credentials: "include", // session cookie
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new ApiError(res.status, body.message ?? res.statusText);
  }
  return res.status === 204 ? (undefined as T) : res.json();
}

const get = <T,>(p: string) => request<T>(p);
const post = <T,>(p: string, body?: unknown) =>
  request<T>(p, { method: "POST", body: JSON.stringify(body ?? {}) });

/* ---------- Types ---------- */
export interface Me { id: string; username: string; role: Role }
export interface SentimentResult {
  lang: "en" | "sw" | "sheng" | "mixed";
  sentiment: "positive" | "neutral" | "negative";
  emotion_probs: Record<string, number>;
  distress_flag: boolean;
}
export interface JournalEntry {
  id: string; text: string; created_at: string; analysis?: SentimentResult;
}
export interface SentimentSummary {
  total: number;
  by_sentiment: Record<string, number>;
  by_lang: Record<string, number>;
  by_emotion: Record<string, number>;
  weekly: { week: string; positive: number; neutral: number; negative: number }[];
}
export interface ClusterSummary {
  k: number;
  silhouette: number;
  davies_bouldin: number;
  clusters: {
    id: number; size: number; avg_posts_per_week: number;
    late_night_ratio: number; avg_negative: number; sample_texts: string[];
  }[];
}
export interface ModelComparison {
  models: { name: string; accuracy: number; precision: number; recall: number; f1: number }[];
}

/* ---------- Calls ---------- */
export const api = {
  // Auth
  login: (identifier: string, password: string) => post<Me>("/auth/login", { identifier, password }),
  register: (data: {
    username: string; email: string; password: string; age_band: string;
    consent: boolean; guardian_consent?: boolean;
  }) => post<Me>("/auth/register", data),
  logout: () => post<void>("/auth/logout"),
  me: () => get<Me>("/auth/me"),
  deactivate: (password: string) => post<void>("/auth/deactivate", { password }),
  deleteAccount: (password: string) => post<void>("/auth/delete", { password }),

  // Youth
  submitCheckin: (mood: number, text?: string) =>
    post<{ analysis?: SentimentResult; support_message: string }>("/checkins", { mood, text }),
  listJournal: () => get<JournalEntry[]>("/journal"),
  createJournal: (text: string) => post<JournalEntry>("/journal", { text }),

  // Staff dashboard
  sentimentSummary: () => get<SentimentSummary>("/dashboard/sentiment"),
  clusterSummary: () => get<ClusterSummary>("/dashboard/clusters"),
  modelComparison: () => get<ModelComparison>("/dashboard/models"),
};