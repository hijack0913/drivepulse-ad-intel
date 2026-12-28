import React from "react";
import {
  BookOpen,
  Bookmark,
  Clock,
  Code2,
  ExternalLink,
  FileDown,
  FileText,
  Rss,
  Sparkles,
} from "lucide-react";
import type { Article, DashboardStats, NavTab } from "../types";
import { DEFAULT_TRACKS } from "./Sidebar";

interface FeedViewProps {
  activeTab: NavTab;
  articles: Article[];
  total: number;
  loading: boolean;
  stats: DashboardStats | null;
  selectedTag: string | null;
  unreadOnly: boolean;
  onToggleUnreadOnly: () => void;
  onClearTag: () => void;
  onSelectTag: (tag: string) => void;
  onOpenArticle: (article: Article) => void;
  onToggleBookmark: (article: Article) => void;
}

const SOURCE_TYPE_LABEL: Record<string, { text: string; cls: string }> = {
  wechat_rss: { text: "公众号 · RSS", cls: "bg-emerald-50 text-emerald-700 border-emerald-200/70" },
  wechat_manual: { text: "公众号 · 链接导入", cls: "bg-teal-50 text-teal-700 border-teal-200/70" },
  wechat_api: { text: "公众号 · 商业API", cls: "bg-green-50 text-green-700 border-green-200/70" },
  arxiv: { text: "arXiv 论文", cls: "bg-violet-50 text-violet-700 border-violet-200/70" },
  industry_rss: { text: "行业媒体 RSS", cls: "bg-sky-50 text-sky-700 border-sky-200/70" },
};

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins} 分钟前`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} 小时前`;
  const days = Math.floor(hrs / 24);
  if (days < 14) return `${days} 天前`;
  return new Date(iso).toLocaleDateString("zh-CN");
}

export const FeedView: React.FC<FeedViewProps> = ({
  activeTab,
  articles,
  total,
  loading,
  stats,
  selectedTag,
  unreadOnly,
  onToggleUnreadOnly,
  onClearTag,
  onSelectTag,
  onOpenArticle,
  onToggleBookmark,
}) => {
  const viewTitle =
    activeTab === "industry"
      ? "行业与微信公众号动态"
      : activeTab === "academic"
      ? "学术前沿论文 (arXiv)"
      : activeTab === "bookmarks"
      ? "我的收藏情报"
      : "综合智驾情报流";

  const tracks = Array.from(
    new Set([...Object.keys(stats?.tag_distribution || {}), ...DEFAULT_TRACKS])
  ).slice(0, 10);

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Mobile Horizontal Track Pills */}
      <div className="lg:hidden -mx-3.5 px-3.5 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 w-max pb-0.5">
          <button
            onClick={onClearTag}
            className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors whitespace-nowrap ${
              !selectedTag
                ? "bg-blue-600 text-white border-blue-600"
                : "bg-white text-slate-600 border-slate-200"
            }`}
          >
            全部赛道
          </button>
          {tracks.map((tag) => {
            const active = selectedTag === tag;
            return (
              <button
                key={tag}
                onClick={() => (active ? onClearTag() : onSelectTag(tag))}
                className={`text-xs px-3 py-1.5 rounded-full border font-medium transition-colors whitespace-nowrap ${
                  active
                    ? "bg-blue-600 text-white border-blue-600"
                    : "bg-white text-slate-600 border-slate-200"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI strip on main overview */}
      {activeTab === "all" && stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 truncate">已收录智驾情报</div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                {stats.total_articles}
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 truncate">行业与公众号</div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                {stats.industry_count}
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 truncate">arXiv 论文</div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                {stats.academic_count}
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 sm:p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] sm:text-xs text-slate-500 truncate">已启用采集源</div>
              <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1">
                {stats.active_sources}
              </div>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <Rss className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-lg font-bold text-slate-900">{viewTitle}</h1>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200/70 text-slate-600 font-medium">
            共 {total} 条
          </span>
          {selectedTag && (
            <button
              onClick={onClearTag}
              className="text-xs px-2.5 py-0.5 rounded-full bg-blue-600 text-white font-medium hover:bg-blue-700"
            >
              赛道：{selectedTag} ×
            </button>
          )}
        </div>

        <button
          onClick={onToggleUnreadOnly}
          className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
            unreadOnly
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          {unreadOnly ? "仅看未读：开启" : "仅看未读"}
        </button>
      </div>

      {/* Article Cards */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4">
          {[1, 2, 3].map((k) => (
            <div
              key={k}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 animate-pulse space-y-3"
            >
              <div className="h-4 w-40 bg-slate-200 rounded" />
              <div className="h-5 w-3/4 bg-slate-200 rounded" />
              <div className="h-14 w-full bg-slate-100 rounded-xl" />
            </div>
          ))}
        </div>
      ) : articles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center space-y-2">
          <p className="text-slate-600 font-medium">暂无符合条件的情报条目</p>
          <p className="text-xs text-slate-400">
            你可以点击右上角「立即同步」拉取最新 arXiv 论文，或点击「粘贴公众号链接」手动导入文章。
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {articles.map((article) => {
            const badge =
              SOURCE_TYPE_LABEL[article.source_type] || SOURCE_TYPE_LABEL.industry_rss;
            return (
              <article
                key={article.id}
                onClick={() => onOpenArticle(article)}
                className={`group bg-white rounded-2xl border transition-all p-4 sm:p-5 cursor-pointer hover:shadow-md hover:border-blue-300/80 min-w-0 ${
                  article.is_read ? "border-slate-200/60 opacity-90" : "border-slate-200"
                }`}
              >
                {/* Meta row */}
                <div className="flex items-start sm:items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap min-w-0">
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${badge.cls}`}
                    >
                      {badge.text}
                    </span>
                    <span className="text-xs font-medium text-slate-600 truncate max-w-[160px] sm:max-w-none">
                      {article.source_name}
                    </span>
                    <span className="text-xs text-slate-400 flex items-center gap-1 shrink-0">
                      <Clock className="w-3 h-3" />
                      {formatRelativeTime(article.published_at)}
                    </span>
                    {!article.is_read && (
                      <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" title="未读" />
                    )}
                  </div>

                  <div className="flex items-center gap-1 sm:gap-2 shrink-0">
                    <span className="hidden sm:inline text-[11px] font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      相关度 {article.relevance_score}
                    </span>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleBookmark(article);
                      }}
                      className={`p-1.5 rounded-lg transition-colors ${
                        article.is_bookmarked
                          ? "text-amber-500 bg-amber-50"
                          : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      <Bookmark
                        className="w-4 h-4"
                        fill={article.is_bookmarked ? "currentColor" : "none"}
                      />
                    </button>
                  </div>
                </div>

                {/* Title */}
                <h2 className="text-[15px] sm:text-base font-bold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug break-words">
                  {article.translated_title || article.title}
                </h2>
                {article.translated_title && article.translated_title !== article.title && (
                  <p className="text-xs text-slate-400 mt-1 line-clamp-1">{article.title}</p>
                )}

                {/* AI Summary */}
                {article.ai_summary && (
                  <div className="mt-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-sm text-slate-700 leading-relaxed line-clamp-3">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 mr-1.5">
                      <Sparkles className="w-3 h-3" />
                      AI 提炼：
                    </span>
                    {article.ai_summary}
                  </div>
                )}

                {/* Footer: Tags + Quick links */}
                <div className="mt-3.5 flex items-center justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {article.tags.map((tag) => (
                      <button
                        key={tag}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectTag(tag);
                        }}
                        className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-blue-50/70 text-blue-700 hover:bg-blue-100"
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>

                  <div
                    className="flex items-center gap-2 text-xs"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {article.pdf_url && (
                      <a
                        href={article.pdf_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-violet-600 hover:bg-violet-50 font-medium"
                      >
                        <FileDown className="w-3.5 h-3.5" /> PDF
                      </a>
                    )}
                    {article.code_url && (
                      <a
                        href={article.code_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-emerald-600 hover:bg-emerald-50 font-medium"
                      >
                        <Code2 className="w-3.5 h-3.5" /> Code
                      </a>
                    )}
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> 原文
                    </a>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
