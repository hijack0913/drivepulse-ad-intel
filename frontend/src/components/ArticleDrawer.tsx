import React, { useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  Code2,
  ExternalLink,
  FileDown,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { Article } from "../types";

interface ArticleDrawerProps {
  article: Article | null;
  canAdmin: boolean;
  onRequireLogin: () => void;
  onClose: () => void;
  onToggleBookmark: (article: Article) => void;
  onReanalyze: (article: Article) => Promise<void>;
  onDelete: (article: Article) => Promise<void>;
}

export const ArticleDrawer: React.FC<ArticleDrawerProps> = ({
  article,
  canAdmin,
  onRequireLogin,
  onClose,
  onToggleBookmark,
  onReanalyze,
  onDelete,
}) => {
  const [analyzing, setAnalyzing] = useState(false);

  if (!article) return null;

  const isAcademic = article.category === "academic";

  const handleAnalyze = async () => {
    setAnalyzing(true);
    try {
      await onReanalyze(article);
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
      <div className="hidden sm:block flex-1" onClick={onClose} />
      <div className="w-full sm:max-w-2xl bg-white h-full shadow-2xl sm:border-l border-slate-200 flex flex-col">
        {/* Top bar */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`text-xs font-medium px-2.5 py-0.5 rounded-full shrink-0 ${
                isAcademic
                  ? "bg-violet-50 text-violet-700"
                  : "bg-emerald-50 text-emerald-700"
              }`}
            >
              {isAcademic ? "arXiv 学术论文" : "行业 / 公众号"}
            </span>
            <span className="text-xs text-slate-500 truncate">{article.source_name}</span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={canAdmin ? handleAnalyze : onRequireLogin}
              disabled={analyzing}
              title={canAdmin ? "使用当前大模型配置重新生成摘要与要点" : "需要管理员登录"}
              className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg flex items-center gap-1.5 disabled:opacity-60"
            >
              {analyzing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              AI 重新研读
            </button>
            <button
              onClick={() => (canAdmin ? onToggleBookmark(article) : onRequireLogin())}
              className={`p-2 rounded-lg transition-colors ${
                article.is_bookmarked
                  ? "text-amber-500 bg-amber-50"
                  : "text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              }`}
              title={article.is_bookmarked ? "取消收藏" : "收藏"}
            >
              <Bookmark
                className="w-4 h-4"
                fill={article.is_bookmarked ? "currentColor" : "none"}
              />
            </button>
            {canAdmin && (
              <button
                onClick={() => onDelete(article)}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                title="删除该条情报"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 pb-10 space-y-5">
          {/* Titles */}
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug break-words">
              {article.translated_title || article.title}
            </h2>
            {article.translated_title && article.translated_title !== article.title && (
              <p className="text-xs sm:text-sm text-slate-500 mt-1.5 font-medium break-words">
                {article.title}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-3 text-xs text-slate-500">
              {article.author && <span>作者：{article.author}</span>}
              <span>
                发布时间：{new Date(article.published_at).toLocaleString("zh-CN")}
              </span>
              {article.arxiv_id && (
                <span className="font-mono text-violet-600">arXiv:{article.arxiv_id}</span>
              )}
              <span className="text-blue-600 font-medium">
                智驾相关度 {article.relevance_score}%
              </span>
            </div>

            {/* Tags */}
            {article.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {article.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-xs px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Action links */}
          <div className="flex flex-wrap gap-2">
            <a
              href={article.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-slate-900 text-white hover:bg-slate-800"
            >
              <ExternalLink className="w-3.5 h-3.5" /> 阅读原文
            </a>
            {article.pdf_url && (
              <a
                href={article.pdf_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-violet-50 text-violet-700 hover:bg-violet-100 border border-violet-200"
              >
                <FileDown className="w-3.5 h-3.5" /> 下载 PDF 论文
              </a>
            )}
            {article.code_url && (
              <a
                href={article.code_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200"
              >
                <Code2 className="w-3.5 h-3.5" /> 开源代码仓库
              </a>
            )}
          </div>

          {/* AI Summary */}
          {article.ai_summary && (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-50/90 to-cyan-50/60 border border-blue-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-blue-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  AI 核心摘要
                </span>
                <span className="text-[11px] text-blue-500">
                  {article.ai_processed ? "大模型精读" : "本地规则提炼"}
                </span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed">{article.ai_summary}</p>
            </div>
          )}

          {/* AI Highlights */}
          {article.ai_highlights.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                关键要点与技术信号
              </h3>
              <ul className="space-y-2">
                {article.ai_highlights.map((pt, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2.5 text-sm text-slate-700 bg-slate-50 p-3 rounded-xl border border-slate-100"
                  >
                    <CheckCircle2 className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Paper Chinese translation */}
          {article.ai_translation && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                论文摘要中文翻译
              </h3>
              <div className="p-4 rounded-xl bg-violet-50/40 border border-violet-100 text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                {article.ai_translation}
              </div>
            </div>
          )}

          {/* Raw Content / English Abstract */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              {isAcademic ? "原始英文摘要 (Abstract)" : "采集正文内容"}
            </h3>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-sm text-slate-700 leading-relaxed whitespace-pre-line max-h-96 overflow-y-auto">
              {article.raw_content || "暂无正文内容，请点击上方「阅读原文」查看完整页面。"}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
