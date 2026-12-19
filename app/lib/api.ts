import type { Role } from "./auth";

const BASE = process.env.NODE_ENV === "production"
  ? "/api"
  : process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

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
  id: string; text: string; created_at: string; analysis?: SentimentResult; posted_post_id?: string | null;
}
export interface SentimentSummary {
  total: number;
  by_sentiment: Record<string, number>;
  by_lang: Record<string, number>;
  by_mood: Record<string, number>;
  model: { scored: number; negative: number } | null;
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

  // Journal (private drafts)
  listJournal: () => get<JournalEntry[]>("/journal"),
  createJournal: (text: string) => post<JournalEntry>("/journal", { text }),
  deleteJournal: (id: string) => request<void>(`/journal/${id}`, { method: "DELETE" }),
  publishJournal: (id: string, d: { title: string; group: string; body?: string }) =>
    post<Post>(`/journal/${id}/publish`, d),

  // Community
  listGroups: () => get<Group[]>("/groups"),
  followGroup: (slug: string) => post<{ following: boolean; followers: number }>(`/groups/${slug}/follow`),
  listPosts: (p: { feed?: "all" | "following"; group?: string; offset?: number } = {}) => {
    const q = new URLSearchParams();
    if (p.feed) q.set("feed", p.feed);
    if (p.group) q.set("group", p.group);
    if (p.offset) q.set("offset", String(p.offset));
    return get<Post[]>(`/posts?${q}`);
  },
  getPost: (id: string) => get<Post>(`/posts/${id}`),
  createPost: (d: { title: string; body: string; group: string; mood?: number }) => post<Post>("/posts", d),
  deletePost: (id: string) => request<void>(`/posts/${id}`, { method: "DELETE" }),
  repost: (id: string, note: string) => post<Post>(`/posts/${id}/repost`, { note }),
  upvotePost: (id: string) => post<{ upvoted: boolean; upvotes: number }>(`/posts/${id}/upvote`),
  listComments: (id: string) => get<CommentItem[]>(`/posts/${id}/comments`),
  createComment: (id: string, body: string, parent_id?: string) =>
    post<CommentItem>(`/posts/${id}/comments`, { body, parent_id }),
  deleteComment: (id: string) => request<void>(`/comments/${id}`, { method: "DELETE" }),
  upvoteComment: (id: string) => post<{ upvoted: boolean; upvotes: number }>(`/comments/${id}/upvote`),
  report: (kind: "posts" | "comments", id: string, reason: string) =>
    post<void>(`/${kind}/${id}/report`, { reason }),
  getProfile: (u: string) => get<Profile>(`/users/${encodeURIComponent(u)}`),
  userPosts: (u: string) => get<Post[]>(`/users/${encodeURIComponent(u)}/posts`),
  followUser: (u: string) =>
    post<{ following: boolean; followers: number }>(`/users/${encodeURIComponent(u)}/follow`),

  // Staff dashboard
  sentimentSummary: () => get<SentimentSummary>("/dashboard/sentiment"),
  clusterSummary: () => get<ClusterSummary>("/dashboard/clusters"),
  modelComparison: () => get<ModelComparison>("/dashboard/models"),
};

export interface RepostOf { id: string; title: string; body: string; author: string; group_slug: string }
export interface Post {
  id: string; title: string; body: string; group_slug: string; group_name: string;
  author: string; created_at: string; upvotes: number; comments: number;
  upvoted: boolean; is_mine: boolean; mood: number | null;
  is_repost: boolean; repost_of: RepostOf | null; needs_support: boolean;
}
export interface CommentItem {
  id: string; post_id: string; parent_id: string | null; body: string; author: string;
  created_at: string; upvotes: number; upvoted: boolean; is_mine: boolean;
}
export interface Group { slug: string; name: string; description: string; followers: number; following: boolean }
export interface Profile {
  username: string; Hearts: number; joined: string; posts: number; comments: number;
  followers: number; following: number; is_me: boolean; is_following: boolean;
}
