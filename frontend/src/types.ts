export type NavTab =
  | "all"
  | "industry"
  | "academic"
  | "briefings"
  | "bookmarks"
  | "sources"
  | "settings";

export interface Article {
  id: number;
  source_id: number | null;
  source_name: string;
  source_type: string;
  category: "industry" | "academic" | string;
  title: string;
  translated_title: string;
  url: string;
  author: string;
  published_at: string;
  raw_content: string;
  ai_summary: string;
  ai_translation: string;
  ai_highlights: string[];
  tags: string[];
  relevance_score: number;
  ai_processed: boolean;
  arxiv_id: string;
  pdf_url: string;
  code_url: string;
  is_bookmarked: boolean;
  is_read: boolean;
  created_at: string;
}

export interface ArticleListResponse {
  total: number;
  items: Article[];
}

export interface SourceItem {
  id: number;
  name: string;
  source_type: "wechat_rss" | "wechat_api" | "arxiv" | "industry_rss" | string;
  target: string;
  category: "industry" | "academic" | string;
  description: string;
  config: Record<string, unknown>;
  enabled: boolean;
  last_synced_at: string | null;
  last_status: string;
  created_at: string;
  article_count: number;
}

export interface DailyBriefing {
  id: number;
  date_str: string;
  title: string;
  content_md: string;
  article_count: number;
  academic_count: number;
  industry_count: number;
  generated_by: string;
  created_at: string;
}

export interface DashboardStats {
  total_articles: number;
  industry_count: number;
  academic_count: number;
  bookmarked_count: number;
  unread_count: number;
  active_sources: number;
  tag_distribution: Record<string, number>;
  latest_briefing_date: string | null;
}

export interface AppSettings {
  llm_api_base: string;
  llm_api_key_masked: string;
  llm_configured: boolean;
  llm_model: string;
  sync_interval_minutes: number;
  wechat_api_endpoint: string;
  wechat_api_key_masked: string;
  wechat_api_provider: string;
}

export interface SyncResultItem {
  source_id: number;
  source_name: string;
  added: number;
  skipped: number;
  status: string;
}

export interface SyncReport {
  total_added: number;
  total_skipped: number;
  results: SyncResultItem[];
}
