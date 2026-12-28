import React, { useEffect, useState } from "react";
import {
  BookOpen,
  Check,
  KeyRound,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Rss,
  Trash2,
} from "lucide-react";
import { api } from "../api";
import type { SourceItem } from "../types";

interface SourcesViewProps {
  canAdmin: boolean;
  onRequireLogin: () => void;
  onOpenImportModal: () => void;
  onDataChanged: () => void;
  onNotify: (msg: string) => void;
}

const TYPE_META: Record<string, { label: string; color: string }> = {
  wechat_rss: { label: "微信公众号 · RSS桥接", color: "bg-emerald-50 text-emerald-700" },
  wechat_api: { label: "微信公众号 · 商业API", color: "bg-amber-50 text-amber-700" },
  arxiv: { label: "arXiv 学术检索", color: "bg-violet-50 text-violet-700" },
  industry_rss: { label: "行业科技媒体 RSS", color: "bg-sky-50 text-sky-700" },
};

export const SourcesView: React.FC<SourcesViewProps> = ({
  canAdmin,
  onRequireLogin,
  onOpenImportModal,
  onDataChanged,
  onNotify,
}) => {
  const [sources, setSources] = useState<SourceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncingId, setSyncingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);

  // Add source form state
  const [name, setName] = useState("");
  const [sourceType, setSourceType] = useState<string>("wechat_rss");
  const [target, setTarget] = useState("");
  const [category, setCategory] = useState<string>("industry");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadSources = async () => {
    setLoading(true);
    try {
      const list = await api.listSources();
      setSources(list);
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "加载信息源失败");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSources();
  }, []);

  const handleToggleEnabled = async (src: SourceItem) => {
    if (!canAdmin) {
      onRequireLogin();
      return;
    }
    try {
      await api.updateSource(src.id, { enabled: !src.enabled });
      await loadSources();
      onDataChanged();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "更新失败");
    }
  };

  const handleSyncSingle = async (src: SourceItem) => {
    if (!canAdmin) {
      onRequireLogin();
      return;
    }
    setSyncingId(src.id);
    try {
      const res = await api.syncSource(src.id);
      onNotify(`${res.source_name}：${res.status}`);
      await loadSources();
      onDataChanged();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "同步失败");
    } finally {
      setSyncingId(null);
    }
  };

  const handleDelete = async (src: SourceItem) => {
    if (!canAdmin) {
      onRequireLogin();
      return;
    }
    if (!window.confirm(`确定删除信息源「${src.name}」吗？（已采集的文章会保留）`)) return;
    try {
      await api.deleteSource(src.id);
      onNotify(`已删除信息源：${src.name}`);
      await loadSources();
      onDataChanged();
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "删除失败");
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !target.trim()) return;
    setSubmitting(true);
    try {
      await api.createSource({
        name: name.trim(),
        source_type: sourceType,
        target: target.trim(),
        category: sourceType === "arxiv" ? "academic" : category,
        description: description.trim(),
        enabled: true,
      });
      setName("");
      setTarget("");
      setDescription("");
      setShowForm(false);
      onNotify("信息源创建成功");
      await loadSources();
      onDataChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "创建失败");
    } finally {
      setSubmitting(false);
    }
  };

  const applyTemplate = (preset: "wewe" | "arxiv_occ" | "commercial") => {
    setShowForm(true);
    if (preset === "wewe") {
      setSourceType("wechat_rss");
      setCategory("industry");
      setName("微信公众号 · 量子位");
      setTarget("http://localhost:4000/feeds/MP_WXS_xxxxxx.atom");
      setDescription("WeWe-RSS 订阅源地址（部署 WeWe-RSS 后替换为真实 Feed URL）");
    } else if (preset === "arxiv_occ") {
      setSourceType("arxiv");
      setCategory("academic");
      setName("arXiv · 智驾轨迹规划与强化学习");
      setTarget('(cat:cs.RO OR cat:cs.CV) AND ("autonomous driving" AND ("planning" OR "reinforcement learning" OR "diffusion"))');
      setDescription("自动抓取自动驾驶规划决策与扩散/RL 方向最新论文");
    } else {
      setSourceType("wechat_api");
      setCategory("industry");
      setName("商业接口 · 智驾头条号");
      setTarget("自动驾驶之心");
      setDescription("通过「AI与系统设置」中配置的商业采集 API 按公众号名/biz 拉取");
    }
  };

  return (
    <div className="space-y-5">
      {/* Architecture Guide Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-bold text-slate-900">多源采集管理</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              组合支持微信公众号三种接入方案 + arXiv 学术前沿自动定时追踪
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenImportModal}
              className="px-3.5 py-2 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl flex items-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5" /> 粘贴公众号链接
            </button>
            <button
              onClick={() => (canAdmin ? setShowForm(!showForm) : onRequireLogin())}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center gap-1.5 shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" /> 新增信息源
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <Rss className="w-3.5 h-3.5" /> 方案1：WeWe-RSS / RSSHub 桥接
            </div>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              最推荐的自动化方式。自建开源 WeWe-RSS 后填入公众号 `.atom` 地址，后台按设定频率全自动抓新文章。
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-sky-50/50 border border-sky-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-800">
              <Link2 className="w-3.5 h-3.5" /> 方案2：手动粘贴公众号链接
            </div>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              日常在微信看到好文章，点顶部「粘贴公众号链接」即可自动解析正文、入库、AI 总结并归档。
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
              <KeyRound className="w-3.5 h-3.5" /> 方案3：商业采集 API 预留口
            </div>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              已内置极致了 / 新榜 / 通用 JSON API 适配器，后续在「AI 与系统设置」填入 API Key 即可无缝启用。
            </p>
          </div>
        </div>
      </div>

      {/* Add Source Form */}
      {showForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-2xl border border-blue-200 p-5 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">新建自动采集信息源</h2>
            <div className="flex items-center gap-1.5 text-[11px]">
              <span className="text-slate-400">快速填模板：</span>
              <button
                type="button"
                onClick={() => applyTemplate("wewe")}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                公众号 RSS
              </button>
              <button
                type="button"
                onClick={() => applyTemplate("arxiv_occ")}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                arXiv 论文
              </button>
              <button
                type="button"
                onClick={() => applyTemplate("commercial")}
                className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700"
              >
                商业 API
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                信息源名称 *
              </label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：微信公众号 · 自动驾驶之心"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                采集类型 *
              </label>
              <select
                value={sourceType}
                onChange={(e) => {
                  setSourceType(e.target.value);
                  setCategory(e.target.value === "arxiv" ? "academic" : "industry");
                }}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-blue-500"
              >
                <option value="wechat_rss">微信公众号 (WeWe-RSS / RSSHub 桥接)</option>
                <option value="wechat_api">微信公众号 (第三方商业 API)</option>
                <option value="arxiv">arXiv 智驾学术论文检索</option>
                <option value="industry_rss">行业科技媒体 RSS</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {sourceType === "arxiv"
                ? "arXiv 检索表达式 *"
                : sourceType === "wechat_api"
                ? "目标公众号名称或 biz 标识 *"
                : "RSS / Atom 订阅 URL *"}
            </label>
            <input
              required
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder={
                sourceType === "arxiv"
                  ? '(cat:cs.CV OR cat:cs.RO) AND "autonomous driving"'
                  : sourceType === "wechat_api"
                  ? "填写公众号名称或 biz ID"
                  : "http://localhost:4000/feeds/MP_WXS_xxxx.atom"
              }
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              备注说明（可选）
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="记录该源覆盖的细分领域或维护备注"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-xl"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl flex items-center gap-1.5"
            >
              {submitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              保存信息源
            </button>
          </div>
        </form>
      )}

      {/* Sources List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-6 text-center text-sm text-slate-400">正在加载信息源...</div>
        ) : (
          sources.map((src) => {
            const meta = TYPE_META[src.source_type] || TYPE_META.industry_rss;
            const isSyncing = syncingId === src.id;
            return (
              <div
                key={src.id}
                className={`bg-white rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                  src.enabled ? "border-slate-200" : "border-slate-200/60 opacity-75"
                }`}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${meta.color}`}
                    >
                      {meta.label}
                    </span>
                    <h3 className="font-semibold text-sm text-slate-900">{src.name}</h3>
                    <span className="text-[11px] text-slate-400">
                      已收录 {src.article_count} 条
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-500 bg-slate-50 px-2.5 py-1 rounded-lg break-all sm:truncate">
                    {src.target}
                  </div>
                  {src.description && (
                    <p className="text-xs text-slate-500">{src.description}</p>
                  )}
                  <div className="text-[11px] text-slate-400 flex items-center gap-3 flex-wrap">
                    <span>状态：{src.last_status}</span>
                    {src.last_synced_at && (
                      <span>
                        上次同步：{new Date(src.last_synced_at).toLocaleString("zh-CN")}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleToggleEnabled(src)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                      src.enabled
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
                        : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    {src.enabled ? "已启用" : "已停用"}
                  </button>
                  <button
                    onClick={() => handleSyncSingle(src)}
                    disabled={isSyncing}
                    className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isSyncing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5" />
                    )}
                    同步
                  </button>
                  <button
                    onClick={() => handleDelete(src)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                    title="删除"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Tip Box */}
      <div className="p-4 rounded-2xl bg-slate-100/80 border border-slate-200/80 text-xs text-slate-600 flex items-start gap-2.5">
        <BookOpen className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong>新手提示：</strong>上方两个 <span className="font-semibold">arXiv 智驾前沿论文</span> 源已默认启用，直接点击「同步」即可联网拉取最新论文。微信公众号的 RSS 模板默认处于「已停用」状态，等你部署好 WeWe-RSS 或拿到商业 API Key 后再开启即可。
        </div>
      </div>
    </div>
  );
};
