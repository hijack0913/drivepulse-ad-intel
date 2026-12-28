import type {
  AppSettings,
  Article,
  ArticleListResponse,
  DailyBriefing,
  DashboardStats,
  SourceItem,
  SyncReport,
  SyncResultItem,
} from "./types";

const API_BASE = "/api";
const TOKEN_STORAGE_KEY = "drivepulse_admin_token";

export class AuthRequiredError extends Error {
  constructor(message = "需要管理员登录才能执行此操作") {
    super(message);
    this.name = "AuthRequiredError";
  }
}

export function getAdminToken(): string {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

export function setAdminToken(token: string) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function clearAdminToken() {
  setAdminToken("");
}

export interface AuthStatus {
  auth_required: boolean;
  is_admin: boolean;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...((init?.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    let msg = `请求失败 (${res.status})`;
    try {
      const data = await res.json();
      if (data?.detail) msg = String(data.detail);
    } catch {
      // ignore json parse failure
    }
    if (res.status === 401) {
      throw new AuthRequiredError(msg);
    }
    throw new Error(msg);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getAuthStatus: () => request<AuthStatus>("/auth/status"),

  loginAdmin: async (password: string) => {
    const res = await request<{
      ok: boolean;
      auth_required: boolean;
      token: string;
      expires_in: number;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    });
    if (res.token) {
      setAdminToken(res.token);
    }
    return res;
  },

  getStats: () => request<DashboardStats>("/articles/stats"),

  listArticles: (params: {
    category?: string;
    source_type?: string;
    tag?: string;
    search?: string;
    bookmarked_only?: boolean;
    unread_only?: boolean;
    limit?: number;
  }) => {
    const qs = new URLSearchParams();
    if (params.category) qs.set("category", params.category);
    if (params.source_type) qs.set("source_type", params.source_type);
    if (params.tag) qs.set("tag", params.tag);
    if (params.search) qs.set("search", params.search);
    if (params.bookmarked_only) qs.set("bookmarked_only", "true");
    if (params.unread_only) qs.set("unread_only", "true");
    if (params.limit) qs.set("limit", String(params.limit));
    return request<ArticleListResponse>(`/articles?${qs.toString()}`);
  },

  updateArticle: (id: number, body: { is_bookmarked?: boolean; is_read?: boolean }) =>
    request<Article>(`/articles/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteArticle: (id: number) =>
    request<{ ok: boolean }>(`/articles/${id}`, { method: "DELETE" }),

  reanalyzeArticle: (id: number) =>
    request<Article>(`/articles/${id}/analyze`, { method: "POST" }),

  importWeChatUrl: (body: {
    url: string;
    source_name?: string;
    manual_title?: string;
    manual_content?: string;
    run_ai?: boolean;
  }) =>
    request<Article>("/articles/import-url", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  listSources: () => request<SourceItem[]>("/sources"),

  createSource: (body: {
    name: string;
    source_type: string;
    target: string;
    category: string;
    description?: string;
    config?: Record<string, unknown>;
    enabled?: boolean;
  }) =>
    request<SourceItem>("/sources", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  updateSource: (
    id: number,
    body: Partial<{
      name: string;
      target: string;
      category: string;
      description: string;
      config: Record<string, unknown>;
      enabled: boolean;
    }>
  ) =>
    request<SourceItem>(`/sources/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),

  deleteSource: (id: number) =>
    request<{ ok: boolean }>(`/sources/${id}`, { method: "DELETE" }),

  syncSource: (id: number) =>
    request<SyncResultItem>(`/sources/${id}/sync`, { method: "POST" }),

  syncAllSources: () => request<SyncReport>("/sources/sync-all", { method: "POST" }),

  listBriefings: () => request<DailyBriefing[]>("/briefings"),

  generateBriefing: (body: {
    date_str?: string;
    days_lookback?: number;
    force_regenerate?: boolean;
  }) =>
    request<DailyBriefing>("/briefings/generate", {
      method: "POST",
      body: JSON.stringify(body),
    }),

  getSettings: () => request<AppSettings>("/settings"),

  updateSettings: (body: {
    llm_api_base?: string;
    llm_api_key?: string;
    llm_model?: string;
    sync_interval_minutes?: number;
    wechat_api_endpoint?: string;
    wechat_api_key?: string;
    wechat_api_provider?: string;
  }) =>
    request<AppSettings>("/settings", {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  testLlm: () =>
    request<{ ok: boolean; model: string; reply: string }>("/settings/test-llm", {
      method: "POST",
    }),
};
