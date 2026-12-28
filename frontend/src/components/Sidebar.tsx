import React from "react";
import {
  BookOpen,
  Bookmark,
  Cpu,
  FileText,
  Layers,
  Radar,
  Rss,
  Settings,
  Sparkles,
} from "lucide-react";
import type { DashboardStats, NavTab } from "../types";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  stats: DashboardStats | null;
}

const DEFAULT_TRACKS = [
  "端到端",
  "VLA",
  "世界模型",
  "BEV/占用网络",
  "城市NOA",
  "算力芯片",
  "量产与法规",
  "仿真与数据",
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  selectedTag,
  onSelectTag,
  stats,
}) => {
  const navItems: {
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: "all",
      label: "综合情报流",
      icon: <Layers className="w-4 h-4" />,
      badge: stats?.total_articles,
    },
    {
      id: "industry",
      label: "行业与公众号",
      icon: <FileText className="w-4 h-4" />,
      badge: stats?.industry_count,
    },
    {
      id: "academic",
      label: "学术前沿 (arXiv)",
      icon: <BookOpen className="w-4 h-4" />,
      badge: stats?.academic_count,
    },
    {
      id: "briefings",
      label: "每日 AI 简报",
      icon: <Sparkles className="w-4 h-4" />,
    },
    {
      id: "bookmarks",
      label: "我的收藏",
      icon: <Bookmark className="w-4 h-4" />,
      badge: stats?.bookmarked_count,
    },
  ];

  const systemItems: {
    id: NavTab;
    label: string;
    icon: React.ReactNode;
    badge?: number;
  }[] = [
    {
      id: "sources",
      label: "源与采集管理",
      icon: <Rss className="w-4 h-4" />,
      badge: stats?.active_sources,
    },
    {
      id: "settings",
      label: "AI 与系统设置",
      icon: <Settings className="w-4 h-4" />,
    },
  ];

  const tracks = Array.from(
    new Set([...Object.keys(stats?.tag_distribution || {}), ...DEFAULT_TRACKS])
  ).slice(0, 10);

  return (
    <aside className="w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col h-screen sticky top-0">
      {/* Brand */}
      <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white shadow-sm">
          <Radar className="w-5 h-5" />
        </div>
        <div>
          <div className="font-bold text-slate-900 text-sm tracking-tight flex items-center gap-1.5">
            智驾情报站
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-600">
              DrivePulse
            </span>
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">行业动态 · 学术前沿</p>
        </div>
      </div>

      {/* Main Navigation */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <nav className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            情报视图
          </div>
          {navItems.map((item) => {
            const active = activeTab === item.id && !selectedTag;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTag(null);
                  onSelectTab(item.id);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {typeof item.badge === "number" && (
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full ${
                      active
                        ? "bg-blue-100 text-blue-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Track Tag Filters */}
        <div>
          <div className="px-2.5 pb-2 flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
              <Cpu className="w-3 h-3" /> 细分技术赛道
            </span>
            {selectedTag && (
              <button
                onClick={() => onSelectTag(null)}
                className="text-[11px] text-blue-600 hover:underline"
              >
                清除
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5 px-2">
            {tracks.map((tag) => {
              const count = stats?.tag_distribution?.[tag] || 0;
              const isSelected = selectedTag === tag;
              return (
                <button
                  key={tag}
                  onClick={() => {
                    if (
                      activeTab === "briefings" ||
                      activeTab === "sources" ||
                      activeTab === "settings"
                    ) {
                      onSelectTab("all");
                    }
                    onSelectTag(isSelected ? null : tag);
                  }}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-all flex items-center gap-1 ${
                    isSelected
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-700"
                  }`}
                >
                  <span>{tag}</span>
                  {count > 0 && (
                    <span
                      className={`text-[10px] ${
                        isSelected ? "text-blue-100" : "text-slate-400"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* System Navigation */}
        <nav className="space-y-1">
          <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            采集与配置
          </div>
          {systemItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTag(null);
                  onSelectTab(item.id);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {typeof item.badge === "number" && (
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded-full ${
                      active
                        ? "bg-blue-100 text-blue-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Footer note */}
      <div className="px-4 py-3 border-t border-slate-100 text-[11px] text-slate-400">
        支持微信公众号多模式采集 · arXiv 追踪
      </div>
    </aside>
  );
};
