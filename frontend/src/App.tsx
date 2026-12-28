import React, { useCallback, useEffect, useState } from "react";
import {
  BookOpen,
  FileText,
  Layers,
  Link2,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Radar,
  RefreshCw,
  Rss,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { api, AuthRequiredError, clearAdminToken } from "./api";
import { AdminLoginModal } from "./components/AdminLoginModal";
import { ArticleDrawer } from "./components/ArticleDrawer";
import { BriefingView } from "./components/BriefingView";
import { FeedView } from "./components/FeedView";
import { ImportWeChatModal } from "./components/ImportWeChatModal";
import { SettingsView } from "./components/SettingsView";
import { Sidebar } from "./components/Sidebar";
import { SourcesView } from "./components/SourcesView";
import type { Article, DashboardStats, NavTab } from "./types";

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>("all");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [authRequired, setAuthRequired] = useState(false);
  const [isAdmin, setIsAdmin] = useState(true);
  const [loginModalOpen, setLoginModalOpen] = useState(false);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [totalArticles, setTotalArticles] = useState(0);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const [drawerArticle, setDrawerArticle] = useState<Article | null>(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const canAdmin = !authRequired || isAdmin;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadAuthStatus = useCallback(async () => {
    try {
      const status = await api.getAuthStatus();
      setAuthRequired(status.auth_required);
      setIsAdmin(status.is_admin);
    } catch {
      // backend might be warming up
    }
  }, []);

  const loadStats = useCallback(async () => {
    try {
      const s = await api.getStats();
      setStats(s);
    } catch {
      // backend might be warming up
    }
  }, []);

  const loadFeed = useCallback(async () => {
    if (activeTab === "briefings" || activeTab === "sources" || activeTab === "settings") {
      return;
    }
    setLoadingFeed(true);
    try {
      const res = await api.listArticles({
        category:
          activeTab === "industry" || activeTab === "academic" ? activeTab : undefined,
        bookmarked_only: activeTab === "bookmarks",
        unread_only: unreadOnly,
        tag: selectedTag || undefined,
        search: searchQuery || undefined,
        limit: 80,
      });
      setArticles(res.items);
      setTotalArticles(res.total);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "加载情报流失败，请确认后端已启动");
    } finally {
      setLoadingFeed(false);
    }
  }, [activeTab, unreadOnly, selectedTag, searchQuery, showToast]);

  useEffect(() => {
    loadAuthStatus();
    loadStats();
  }, [loadAuthStatus, loadStats]);

  useEffect(() => {
    loadFeed();
  }, [loadFeed]);

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => setSearchQuery(searchInput.trim()), 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const handleActionError = useCallback(
    (e: unknown, fallback: string) => {
      if (e instanceof AuthRequiredError) {
        setIsAdmin(false);
        setLoginModalOpen(true);
        showToast(e.message);
        return;
      }
      showToast(e instanceof Error ? e.message : fallback);
    },
    [showToast]
  );

  const handleSyncAll = async () => {
    if (!canAdmin) {
      setLoginModalOpen(true);
      return;
    }
    setSyncingAll(true);
    try {
      const report = await api.syncAllSources();
      showToast(
        `全源同步完成：新增 ${report.total_added} 条情报（去重跳过 ${report.total_skipped} 条）`
      );
      await Promise.all([loadStats(), loadFeed()]);
    } catch (e) {
      handleActionError(e, "同步失败");
    } finally {
      setSyncingAll(false);
    }
  };

  const handleOpenArticle = async (article: Article) => {
    setDrawerArticle(article);
    if (!article.is_read && canAdmin) {
      try {
        const updated = await api.updateArticle(article.id, { is_read: true });
        setDrawerArticle(updated);
        setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
        loadStats();
      } catch {
        // non-blocking
      }
    }
  };

  const handleToggleBookmark = async (article: Article) => {
    if (!canAdmin) {
      setLoginModalOpen(true);
      return;
    }
    try {
      const updated = await api.updateArticle(article.id, {
        is_bookmarked: !article.is_bookmarked,
      });
      setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      if (drawerArticle?.id === updated.id) {
        setDrawerArticle(updated);
      }
      loadStats();
      showToast(updated.is_bookmarked ? "已加入收藏" : "已取消收藏");
    } catch (e) {
      handleActionError(e, "操作失败");
    }
  };

  const handleReanalyze = async (article: Article) => {
    if (!canAdmin) {
      setLoginModalOpen(true);
      return;
    }
    try {
      const updated = await api.reanalyzeArticle(article.id);
      setArticles((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setDrawerArticle(updated);
      loadStats();
      showToast(
        updated.ai_processed
          ? "大模型重新研读完成"
          : "已使用本地规则引擎刷新（如需大模型深度研读请配置 API Key）"
      );
    } catch (e) {
      handleActionError(e, "AI 研读失败");
    }
  };

  const handleDeleteArticle = async (article: Article) => {
    if (!canAdmin) {
      setLoginModalOpen(true);
      return;
    }
    if (!window.confirm(`确认删除「${article.title}」吗？`)) return;
    try {
      await api.deleteArticle(article.id);
      setDrawerArticle(null);
      setArticles((prev) => prev.filter((a) => a.id !== article.id));
      setTotalArticles((n) => Math.max(0, n - 1));
      loadStats();
      showToast("已删除该条情报");
    } catch (e) {
      handleActionError(e, "删除失败");
    }
  };

  const handleImportedWeChat = (article: Article) => {
    showToast(`成功导入：《${article.title}》`);
    loadStats();
    loadFeed();
    setDrawerArticle(article);
  };

  const handleLogoutAdmin = () => {
    clearAdminToken();
    setIsAdmin(false);
    showToast("已退出管理员模式，当前为访客只读浏览");
  };

  const mobileBottomTabs: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: "all", label: "情报", icon: <Layers className="w-5 h-5" /> },
    { id: "industry", label: "公众号", icon: <FileText className="w-5 h-5" /> },
    { id: "academic", label: "论文", icon: <BookOpen className="w-5 h-5" /> },
    { id: "briefings", label: "简报", icon: <Sparkles className="w-5 h-5" /> },
    { id: "sources", label: "采集源", icon: <Rss className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedTag={selectedTag}
        onSelectTag={setSelectedTag}
        stats={stats}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Action Bar (Mobile & Desktop responsive) */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 sm:px-6 py-2.5 sm:py-3 space-y-2.5 lg:space-y-0">
          <div className="flex items-center justify-between gap-2 sm:gap-4">
            {/* Mobile Hamburger + Brand */}
            <div className="flex items-center gap-2 lg:hidden min-w-0">
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="打开导航菜单"
                className="p-2 -ml-1 rounded-xl text-slate-600 hover:bg-slate-100 active:bg-slate-200"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-blue-600 to-cyan-500 flex items-center justify-center text-white shrink-0">
                <Radar className="w-4 h-4" />
              </div>
              <span className="font-bold text-slate-900 text-sm truncate">智驾情报站</span>
            </div>

            {/* Desktop Search */}
            <div className="hidden lg:block relative flex-1 max-w-xl">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (
                    activeTab === "briefings" ||
                    activeTab === "sources" ||
                    activeTab === "settings"
                  ) {
                    setActiveTab("all");
                  }
                }}
                placeholder="搜索端到端、VLA、世界模型、车企动态、arXiv 论文标题或作者..."
                className="w-full pl-10 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              {searchInput && (
                <button
                  onClick={() => setSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Right Action Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {authRequired &&
                (isAdmin ? (
                  <button
                    onClick={handleLogoutAdmin}
                    title="点击退出管理员模式"
                    className="px-2.5 sm:px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="hidden sm:inline">管理员</span>
                    <LogOut className="w-3 h-3 text-slate-400" />
                  </button>
                ) : (
                  <button
                    onClick={() => setLoginModalOpen(true)}
                    className="px-2.5 sm:px-3 py-2 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl flex items-center gap-1"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span className="hidden xs:inline sm:inline">登录</span>
                  </button>
                ))}

              <button
                onClick={() => (canAdmin ? setImportModalOpen(true) : setLoginModalOpen(true))}
                title="粘贴公众号链接"
                className="px-2.5 sm:px-3.5 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl flex items-center gap-1.5 transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">粘贴公众号链接</span>
                <span className="sm:hidden">导入</span>
              </button>

              <button
                onClick={handleSyncAll}
                disabled={syncingAll}
                className="px-3 sm:px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
              >
                {syncingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">
                  {syncingAll ? "正在同步..." : "立即同步"}
                </span>
                <span className="sm:hidden">{syncingAll ? "同步中" : "同步"}</span>
              </button>
            </div>
          </div>

          {/* Mobile Search Bar (shown on feed tabs) */}
          {(activeTab === "all" ||
            activeTab === "industry" ||
            activeTab === "academic" ||
            activeTab === "bookmarks") && (
            <div className="lg:hidden relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="搜索端到端、VLA、世界模型、论文..."
                className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
              />
              {searchInput && (
                <button
                  onClick={() => setSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </header>

        {/* Main Content */}
        <main className="flex-1 p-3.5 sm:p-6 pb-24 lg:pb-6 max-w-6xl w-full mx-auto min-w-0">
          {activeTab === "briefings" ? (
            <BriefingView
              canAdmin={canAdmin}
              onRequireLogin={() => setLoginModalOpen(true)}
              onNotify={showToast}
            />
          ) : activeTab === "sources" ? (
            <SourcesView
              canAdmin={canAdmin}
              onRequireLogin={() => setLoginModalOpen(true)}
              onOpenImportModal={() =>
                canAdmin ? setImportModalOpen(true) : setLoginModalOpen(true)
              }
              onDataChanged={() => {
                loadStats();
                loadFeed();
              }}
              onNotify={showToast}
            />
          ) : activeTab === "settings" ? (
            <SettingsView
              canAdmin={canAdmin}
              onRequireLogin={() => setLoginModalOpen(true)}
              onNotify={showToast}
            />
          ) : (
            <FeedView
              activeTab={activeTab}
              articles={articles}
              total={totalArticles}
              loading={loadingFeed}
              stats={stats}
              selectedTag={selectedTag}
              unreadOnly={unreadOnly}
              onToggleUnreadOnly={() => setUnreadOnly((v) => !v)}
              onClearTag={() => setSelectedTag(null)}
              onSelectTag={(t) => setSelectedTag(t)}
              onOpenArticle={handleOpenArticle}
              onToggleBookmark={handleToggleBookmark}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur border-t border-slate-200 safe-area-pb">
        <div className="grid grid-cols-5 h-14">
          {mobileBottomTabs.map((tab) => {
            const active = activeTab === tab.id && !selectedTag;
            return (
              <button
                key={tab.id}
                onClick={() => {
                  setSelectedTag(null);
                  setActiveTab(tab.id);
                }}
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  active ? "text-blue-600" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Drawers & Modals */}
      <ArticleDrawer
        article={drawerArticle}
        canAdmin={canAdmin}
        onRequireLogin={() => setLoginModalOpen(true)}
        onClose={() => setDrawerArticle(null)}
        onToggleBookmark={handleToggleBookmark}
        onReanalyze={handleReanalyze}
        onDelete={handleDeleteArticle}
      />

      <ImportWeChatModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImported={handleImportedWeChat}
      />

      <AdminLoginModal
        open={loginModalOpen}
        onClose={() => setLoginModalOpen(false)}
        onLoggedIn={() => {
          setIsAdmin(true);
          showToast("管理员验证成功，已解锁全部管理功能");
        }}
      />

      {/* Toast Notification (positioned above mobile bottom nav) */}
      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center justify-between gap-3 sm:max-w-md">
          <span className="leading-snug">{toast}</span>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
