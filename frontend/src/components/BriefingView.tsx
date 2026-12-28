import React, { useEffect, useState } from "react";
import { Calendar, Loader2, RefreshCw, Sparkles } from "lucide-react";
import { api } from "../api";
import type { DailyBriefing } from "../types";

function renderInline(text: string): React.ReactNode[] {
  // Parse markdown links [label](url), **bold**, and `code` safely
  const tokens: React.ReactNode[] = [];
  const pattern = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|`([^`]+)`)/g;
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIdx) {
      tokens.push(text.slice(lastIdx, match.index));
    }
    if (match[2] && match[3]) {
      tokens.push(
        <a
          key={key++}
          href={match[3]}
          target="_blank"
          rel="noreferrer"
          className="text-blue-600 hover:underline font-medium"
        >
          {match[2]}
        </a>
      );
    } else if (match[4]) {
      tokens.push(
        <strong key={key++} className="font-semibold text-slate-900">
          {match[4]}
        </strong>
      );
    } else if (match[5]) {
      tokens.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 text-xs font-mono"
        >
          {match[5]}
        </code>
      );
    }
    lastIdx = pattern.lastIndex;
  }

  if (lastIdx < text.length) {
    tokens.push(text.slice(lastIdx));
  }
  return tokens;
}

const MarkdownView: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (idxKey: number) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`ul-${idxKey}`} className="list-disc pl-5 space-y-1.5 text-sm text-slate-700">
        {listItems.map((item, i) => (
          <li key={i} className="leading-relaxed">
            {renderInline(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }
    if (line.startsWith("- ") || line.startsWith("* ")) {
      listItems.push(line.slice(2));
      return;
    }
    if (/^\d+\.\s+/.test(line)) {
      listItems.push(line.replace(/^\d+\.\s+/, ""));
      return;
    }

    flushList(idx);

    if (line.startsWith("## ")) {
      blocks.push(
        <h2
          key={idx}
          className="text-base font-bold text-slate-900 pt-3 pb-1 border-b border-slate-100"
        >
          {renderInline(line.slice(3))}
        </h2>
      );
    } else if (line.startsWith("### ")) {
      blocks.push(
        <h3 key={idx} className="text-sm font-semibold text-slate-900 pt-2">
          {renderInline(line.slice(4))}
        </h3>
      );
    } else if (line.startsWith("> ")) {
      blocks.push(
        <blockquote
          key={idx}
          className="border-l-4 border-blue-400 bg-blue-50/50 px-3.5 py-2 rounded-r-lg text-xs text-slate-600"
        >
          {renderInline(line.slice(2))}
        </blockquote>
      );
    } else {
      blocks.push(
        <p key={idx} className="text-sm text-slate-700 leading-relaxed">
          {renderInline(line)}
        </p>
      );
    }
  });

  flushList(lines.length);
  return <div className="space-y-3">{blocks}</div>;
};

export const BriefingView: React.FC<{
  canAdmin: boolean;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}> = ({ canAdmin, onRequireLogin, onNotify }) => {
  const [briefings, setBriefings] = useState<DailyBriefing[]>([]);
  const [selected, setSelected] = useState<DailyBriefing | null>(null);
  const [daysLookback, setDaysLookback] = useState(3);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  const loadBriefings = async () => {
    setLoading(true);
    try {
      const list = await api.listBriefings();
      setBriefings(list);
      if (list.length > 0 && !selected) {
        setSelected(list[0]);
      }
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "加载简报失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBriefings();
  }, []);

  const handleGenerate = async () => {
    if (!canAdmin) {
      onRequireLogin();
      return;
    }
    setGenerating(true);
    try {
      const created = await api.generateBriefing({
        days_lookback: daysLookback,
        force_regenerate: true,
      });
      onNotify(`已生成今日简报（模型：${created.generated_by}）`);
      const list = await api.listBriefings();
      setBriefings(list);
      setSelected(created);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "生成简报失败");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
        <div>
          <h1 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-blue-600 shrink-0" />
            智驾每日 AI 情报简报
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            自动汇总近期公众号行业资讯与 arXiv 学术论文，生成结构化高层速览与技术趋势研判
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={daysLookback}
            onChange={(e) => setDaysLookback(Number(e.target.value))}
            className="text-xs px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:outline-none focus:border-blue-500"
          >
            <option value={1}>近 1 天情报</option>
            <option value={3}>近 3 天情报</option>
            <option value={7}>近 7 天情报</option>
          </select>
          <button
            onClick={handleGenerate}
            disabled={generating}
            className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl flex items-center gap-1.5 shadow-sm"
          >
            {generating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> 正在生成...
              </>
            ) : (
              <>
                <RefreshCw className="w-3.5 h-3.5" /> 生成 / 刷新简报
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Archive List (horizontal scroll on mobile, vertical on desktop) */}
        <div className="lg:col-span-1 space-y-2">
          <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider px-1">
            历史简报归档
          </div>
          {loading ? (
            <div className="p-4 text-xs text-slate-400">加载中...</div>
          ) : briefings.length === 0 ? (
            <div className="p-4 text-xs text-slate-400 bg-white rounded-xl border border-slate-200">
              尚未生成简报
            </div>
          ) : (
            <div className="flex lg:flex-col gap-2 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
              {briefings.map((b) => {
                const active = selected?.id === b.id;
                return (
                  <button
                    key={b.id}
                    onClick={() => setSelected(b)}
                    className={`shrink-0 lg:shrink w-44 lg:w-full text-left p-3 sm:p-3.5 rounded-xl border transition-all ${
                      active
                        ? "bg-blue-50 border-blue-300 shadow-sm"
                        : "bg-white border-slate-200 hover:border-blue-200"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                      <Calendar className="w-3.5 h-3.5 text-blue-600" />
                      {b.date_str}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      共 {b.article_count} 条（行业 {b.industry_count} · 学术{" "}
                      {b.academic_count}）
                    </div>
                    <div className="text-[10px] text-slate-400 mt-1 truncate">
                      引擎：{b.generated_by}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Briefing Content */}
        <div className="lg:col-span-3 min-w-0">
          {selected ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 md:p-8 space-y-4 break-words">
              <div className="border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2 text-xs text-blue-600 font-medium flex-wrap">
                  <span>{selected.date_str}</span>
                  <span>·</span>
                  <span>生成引擎：{selected.generated_by}</span>
                </div>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-1">
                  {selected.title}
                </h2>
                <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2 text-xs text-slate-500">
                  <span>覆盖情报：{selected.article_count} 条</span>
                  <span>行业/公众号：{selected.industry_count} 条</span>
                  <span>学术前沿：{selected.academic_count} 篇</span>
                </div>
              </div>
              <MarkdownView content={selected.content_md} />
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center text-sm text-slate-500">
              点击右上角「生成今日简报」开始创建你的第一份智驾情报简报
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
