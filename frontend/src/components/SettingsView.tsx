import React, { useEffect, useState } from "react";
import { CheckCircle2, KeyRound, Loader2, Lock, Save, Sparkles, Timer, Zap } from "lucide-react";
import { api } from "../api";
import type { AppSettings } from "../types";

const LLM_PRESETS = [
  {
    name: "DeepSeek",
    base: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
  },
  {
    name: "OpenAI",
    base: "https://api.openai.com/v1",
    model: "gpt-4o-mini",
  },
  {
    name: "Google Gemini",
    base: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
  },
  {
    name: "本地 Ollama",
    base: "http://localhost:11434/v1",
    model: "qwen2.5:14b",
  },
];

export const SettingsView: React.FC<{
  canAdmin: boolean;
  onRequireLogin: () => void;
  onNotify: (msg: string) => void;
}> = ({ canAdmin, onRequireLogin, onNotify }) => {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [llmBase, setLlmBase] = useState("");
  const [llmKey, setLlmKey] = useState("");
  const [llmModel, setLlmModel] = useState("");
  const [intervalMinutes, setIntervalMinutes] = useState(60);
  const [wechatEndpoint, setWechatEndpoint] = useState("");
  const [wechatKey, setWechatKey] = useState("");
  const [wechatProvider, setWechatProvider] = useState("generic_json");

  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);

  const load = async () => {
    try {
      const data = await api.getSettings();
      setSettings(data);
      setLlmBase(data.llm_api_base);
      setLlmModel(data.llm_model);
      setIntervalMinutes(data.sync_interval_minutes);
      setWechatEndpoint(data.wechat_api_endpoint);
      setWechatProvider(data.wechat_api_provider || "generic_json");
    } catch (e) {
      onNotify(e instanceof Error ? e.message : "读取设置失败");
    }
  };

  useEffect(() => {
    if (canAdmin) {
      load();
    }
  }, [canAdmin]);

  if (!canAdmin) {
    return (
      <div className="max-w-xl bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <div>
          <h2 className="text-base font-bold text-slate-900">AI 与系统设置仅限管理员访问</h2>
          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
            为防止公网部署后大模型 API Key 与第三方采集密钥泄露或被盗刷，请先验证管理员密码以查看和修改配置。
          </p>
        </div>
        <button
          type="button"
          onClick={onRequireLogin}
          className="px-5 py-2.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-sm"
        >
          输入管理员密码解锁
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateSettings({
        llm_api_base: llmBase,
        llm_api_key: llmKey ? llmKey : undefined,
        llm_model: llmModel,
        sync_interval_minutes: intervalMinutes,
        wechat_api_endpoint: wechatEndpoint,
        wechat_api_key: wechatKey ? wechatKey : undefined,
        wechat_api_provider: wechatProvider,
      });
      setSettings(updated);
      setLlmKey("");
      setWechatKey("");
      onNotify("配置已保存并生效");
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  };

  const handleTestLlm = async () => {
    setTesting(true);
    try {
      const res = await api.testLlm();
      onNotify(`连接成功（${res.model}）：${res.reply}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "测试连接失败");
    } finally {
      setTesting(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-5">
      {/* LLM Settings */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600" />
              大模型 AI 引擎配置
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              兼容所有 OpenAI 协议接口，用于文章摘要、智驾赛道打标、arXiv 论文翻译与每日简报生成
            </p>
          </div>
          {settings?.llm_configured ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="w-3.5 h-3.5" /> 已配置 Key
            </span>
          ) : (
            <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
              未配置（当前使用本地规则引擎）
            </span>
          )}
        </div>

        {/* Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-500">一键填入常用服务商：</span>
          {LLM_PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setLlmBase(p.base);
                setLlmModel(p.model);
              }}
              className="text-xs px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 font-medium transition-colors"
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              API Base URL
            </label>
            <input
              value={llmBase}
              onChange={(e) => setLlmBase(e.target.value)}
              placeholder="https://api.deepseek.com/v1"
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              模型名称 (Model)
            </label>
            <input
              value={llmModel}
              onChange={(e) => setLlmModel(e.target.value)}
              placeholder="deepseek-chat / gpt-4o-mini / gemini-2.5-flash"
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            API Key{" "}
            {settings?.llm_api_key_masked && (
              <span className="text-slate-400 font-normal">
                （当前已保存：{settings.llm_api_key_masked}，留空表示不修改）
              </span>
            )}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={llmKey}
              onChange={(e) => setLlmKey(e.target.value)}
              placeholder="sk-..."
              className="flex-1 px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={handleTestLlm}
              disabled={testing}
              className="px-3.5 py-2.5 sm:py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-xl flex items-center justify-center gap-1.5 shrink-0"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Zap className="w-3.5 h-3.5" />
              )}
              测试连接
            </button>
          </div>
        </div>
      </div>

      {/* Scheduler Settings */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-3">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <Timer className="w-4 h-4 text-blue-600" />
          后台定时自动采集频率
        </h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 sm:gap-3">
          <select
            value={intervalMinutes}
            onChange={(e) => setIntervalMinutes(Number(e.target.value))}
            className="px-3.5 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-blue-500"
          >
            <option value={15}>每 15 分钟自动同步一次</option>
            <option value={30}>每 30 分钟自动同步一次</option>
            <option value={60}>每 1 小时自动同步一次（推荐）</option>
            <option value={180}>每 3 小时自动同步一次</option>
            <option value={360}>每 6 小时自动同步一次</option>
            <option value={720}>每 12 小时自动同步一次</option>
          </select>
          <span className="text-xs text-slate-500">
            修改后后台调度器会立即生效，无需重启服务
          </span>
        </div>
      </div>

      {/* Commercial WeChat API Adapter */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-amber-600" />
            第三方微信商业采集 API（预留扩展接口）
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            如后续购买极致了、新榜或自建商业抓取网关，在此填入接口与 Key 即可为所有「商业API」类型源统一鉴权
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              适配器协议
            </label>
            <select
              value={wechatProvider}
              onChange={(e) => setWechatProvider(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-blue-500"
            >
              <option value="generic_json">通用 JSON API (Bearer)</option>
              <option value="jizhila">极致了 (Jizhila)</option>
              <option value="newrank">新榜 (Newrank)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              接口地址 (Endpoint)
            </label>
            <input
              value={wechatEndpoint}
              onChange={(e) => setWechatEndpoint(e.target.value)}
              placeholder="https://api.example.com/wechat/articles"
              className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            商业 API Key{" "}
            {settings?.wechat_api_key_masked && (
              <span className="text-slate-400 font-normal">
                （已保存：{settings.wechat_api_key_masked}）
              </span>
            )}
          </label>
          <input
            type="password"
            value={wechatKey}
            onChange={(e) => setWechatKey(e.target.value)}
            placeholder="填写第三方服务商提供的密钥"
            className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-xl flex items-center gap-2 shadow-sm"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          保存全部配置
        </button>
      </div>
    </form>
  );
};
