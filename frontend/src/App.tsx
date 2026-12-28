import React, { useCallback, useEffect, useState } from "react";
import { Link2, Loader2, Lock, LogOut, RefreshCw, Search, ShieldCheck, X } from "lucide-react";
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

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        selectedTag={selectedTag}
        onSelectTag={setSelectedTag}
        stats={stats}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Action Bar */}
        <header className="sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-6 py-3 flex items-center justify-between gap-4">
          <div className="relative flex-1 max-w-xl">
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

          <div className="flex items-center gap-2 shrink-0">
            {authRequired && (
              isAdmin ? (
                <button
                  onClick={handleLogoutAdmin}
                  title="点击退出管理员模式"
                  className="px-3 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                  管理员
                  <LogOut className="w-3 h-3 text-slate-400 ml-0.5" />
                </button>
              ) : (
                <button
                  onClick={() => setLoginModalOpen(true)}
                  className="px-3 py-2 text-xs font-medium text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl flex items-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5" />
                  管理员登录
                </button>
              )
            )}

            <button
              onClick={() => (canAdmin ? setImportModalOpen(true) : setLoginModalOpen(true))}
              className="px-3.5 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl flex items-center gap-1.5 transition-colors"
            >
              <Link2 className="w-3.5 h-3.5" />
              粘贴公众号链接
            </button>

            <button
              onClick={handleSyncAll}
              disabled={syncingAll}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl flex items-center gap-1.5 shadow-sm transition-colors"
            >
              {syncingAll ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> 正在同步...
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" /> 立即同步
                </>
              )}
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">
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

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-3 rounded-xl shadow-lg flex items-center gap-3 max-w-md">
          <span>{toast}</span>
          <button
            onClick={() => setToast(null)}
            className="text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
