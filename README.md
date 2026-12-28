---
title: DrivePulse 智驾情报站
emoji: 🚗
colorFrom: blue
colorTo: indigo
sdk: docker
app_port: 7860
pinned: false
---

# 智驾情报站 (DrivePulse) — 智能驾驶行业与学术前沿自动搜集系统

面向智能驾驶工程师与研究者的全栈情报聚合平台（**FastAPI + React + TypeScript + SQLite**），支持微信公众号多模式采集、arXiv 学术前沿追踪，以及大模型自动摘要、赛道分类、论文翻译与每日简报生成。

## 核心能力

1. **微信公众号多模式采集（组合方案）**
   - **RSS 桥接自动订阅**：无缝对接开源 [WeWe-RSS](https://github.com/cooderl/wewe-rss) / [RSSHub](https://docs.rsshub.app/)，按定时任务自动拉取目标智驾公众号（如自动驾驶之心、机器之心、量子位、车东西等）。
   - **手动粘贴链接解析**：直接粘贴 `mp.weixin.qq.com` 文章链接，一键提取标题、公众号名、发布时间与正文并入库。
   - **商业采集 API 预留接口**：内置适配器架构，支持在界面中配置第三方商业采集服务（如极致了 / 新榜 / 自定义 Webhook API）的 Endpoint 与 API Key，一键接入。
2. **arXiv 智驾前沿论文自动追踪**
   - 自动按关键词（End-to-End、VLA、World Model、BEV/Occupancy、Trajectory Planning 等）定时抓取 `cs.CV` / `cs.RO` / `cs.AI` 最新论文，保留作者、PDF 链接、代码仓库提取与原始英文摘要。
3. **AI 智能研读与每日简报（兼容 DeepSeek / OpenAI / Gemini / 本地 Ollama）**
   - 自动生成中文核心摘要、提炼核心创新点 / 行业影响。
   - 自动打标归类到智驾细分赛道（`端到端`、`VLA`、`世界模型`、`BEV/占用网络`、`城市NOA`、`算力芯片`、`量产与法规`、`仿真与数据`）。
   - 论文英文摘要自动中译与要点结构化。
   - 一键生成《智驾每日情报简报》，按行业动态与学术前沿结构化归档。
   - 未配置大模型 API Key 时，自动启用本地规则引擎进行基础关键词打标与摘要截取，开箱即用。

## 快速启动

### 方式一：Windows 一键启动脚本
在项目根目录运行 PowerShell：
```powershell
.\start.ps1
```

### 方式二：手动分别启动

#### 1. 启动后端（FastAPI）
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
后端接口文档：`http://localhost:8000/docs`

#### 2. 启动前端（React + Vite）
```powershell
cd frontend
npm install
npm run dev
```
前端访问地址：`http://localhost:5173`

## 微信公众号 RSS 桥接配置说明

由于微信官方没有公开 RSS，推荐本地或服务器使用 Docker 运行开源项目 **WeWe-RSS**：
1. 部署 WeWe-RSS 后，扫码订阅你想追踪的智驾公众号。
2. 复制每个公众号对应的 `.atom` / `.xml` 订阅地址（如 `http://localhost:4000/feeds/MP_WXS_xxxx.atom`）。
3. 在本系统「**源与采集管理**」页面点击「**新增信息源**」，选择类型 `微信公众号 (RSS桥接)`，粘贴地址即可自动定时同步。
