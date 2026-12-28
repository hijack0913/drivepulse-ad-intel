import React, { useState } from "react";
import { AlertCircle, Link2, Loader2, Sparkles, X } from "lucide-react";
import { api } from "../api";
import type { Article } from "../types";

interface ImportWeChatModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (article: Article) => void;
}

export const ImportWeChatModal: React.FC<ImportWeChatModalProps> = ({
  open,
  onClose,
  onImported,
}) => {
  const [url, setUrl] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [showManualFallback, setShowManualFallback] = useState(false);
  const [manualTitle, setManualTitle] = useState("");
  const [manualContent, setManualContent] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    try {
      const article = await api.importWeChatUrl({
        url: url.trim(),
        source_name: sourceName.trim() || undefined,
        manual_title: showManualFallback && manualTitle.trim() ? manualTitle.trim() : undefined,
        manual_content:
          showManualFallback && manualContent.trim() ? manualContent.trim() : undefined,
        run_ai: true,
      });
      setUrl("");
      setSourceName("");
      setManualTitle("");
      setManualContent("");
      setShowManualFallback(false);
      onImported(article);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "导入失败";
      setError(msg);
      if (msg.includes("验证") || msg.includes("手动粘贴")) {
        setShowManualFallback(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Link2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">
                导入微信公众号 / 行业文章链接
              </h3>
              <p className="text-xs text-slate-400">
                自动解析标题与正文，并调用 AI 生成摘要与赛道标签
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              文章链接 <span className="text-rose-500">*</span>
            </label>
            <input
              type="url"
              required
              placeholder="https://mp.weixin.qq.com/s/..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              公众号名称（可选，留空将自动识别）
            </label>
            <input
              type="text"
              placeholder="例如：自动驾驶之心 / 量子位 / 车东西"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <div>{error}</div>
            </div>
          )}

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => setShowManualFallback(!showManualFallback)}
              className="text-xs text-blue-600 hover:underline"
            >
              {showManualFallback ? "隐藏手动粘贴正文" : "遇到微信验证？展开手动粘贴正文"}
            </button>
          </div>

          {showManualFallback && (
            <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  手动标题
                </label>
                <input
                  type="text"
                  placeholder="粘贴文章标题"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  手动正文（直接全选复制粘贴）
                </label>
                <textarea
                  rows={5}
                  placeholder="粘贴公众号文章正文内容，系统将自动去重、提炼要点并归档..."
                  value={manualContent}
                  onChange={(e) => setManualContent(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl flex items-center gap-2 shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> 解析与 AI 提炼中...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" /> 解析并入库
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
