# 智驾情报站（DrivePulse）一键上云部署指南

本项目已完成**单容器全栈打包**（内置前端 React 静态资源 + 后端 FastAPI + SQLite + 定时采集调度器）以及**访客只读 + 管理员密码保护**，可直接零运维部署到 **Zeabur**、**Railway** 等一键容器云，或使用 `docker-compose.yml` 同步上线 **DrivePulse + WeWe-RSS**。

---

## 第一步：把代码推送到 GitHub（只需 1 分钟）

如果你还没有把代码托管到 GitHub，先在 [GitHub](https://github.com/new) 新建一个仓库（例如 `drivepulse-ad-intel`，公开或私有均可），然后在本机项目目录 `F:\Antigravity\ad-intel-hub` 打开终端执行：

```powershell
git init
git add .
git commit -m "feat: DrivePulse cloud-ready release"
git branch -M main
git remote add origin https://github.com/<你的GitHub用户名>/drivepulse-ad-intel.git
git push -u origin main
```

> 说明：项目已配置 `.gitignore`，你的 `.env` 密钥、本地 `.venv`、`node_modules` 和本地测试数据库都不会上传到 GitHub。

---

## 第二步：推荐部署方案 —— Zeabur（中文界面，一键上云 + 免费 HTTPS 域名）

Zeabur 对国内开发者非常友好，支持直接导入 GitHub 仓库与同项目内一键添加 **WeWe-RSS** 服务：

### 1. 部署智驾情报站主服务（DrivePulse）
1. 登录 [Zeabur](https://zeabur.com/)，点击 **创建新项目（Create Project）**，选择离国内较近的节点（如香港 / 东京 / 新加坡）。
2. 点击 **添加服务（Add Service）→ Git**，授权并选择你的 `drivepulse-ad-intel` 仓库。Zeabur 会自动识别根目录的 `Dockerfile` 并开始构建。
3. **配置环境变量（Variables）**：在服务页点击「环境变量」，添加以下关键配置：
   | 变量名 | 必填 | 示例值 | 说明 |
   | :--- | :--- | :--- | :--- |
   | `ADMIN_PASSWORD` | **强烈建议** | `你的强密码` | 开启公网只读保护；访客可免费浏览，管理需输密码 |
   | `DATA_DIR` | 建议 | `/app/data` | SQLite 数据持久化目录 |
   | `LLM_API_BASE` | 可选 | `https://api.deepseek.com/v1` | 大模型接口地址（也可上线后在网页后台填写） |
   | `LLM_API_KEY` | 可选 | `sk-xxxx` | 大模型密钥 |
   | `LLM_MODEL` | 可选 | `deepseek-chat` | 模型名称 |
   | `TZ` | 建议 | `Asia/Shanghai` | 确保每日简报按北京时间生成 |
4. **挂载持久化硬盘（Volumes，防重启丢数据）**：
   - 在服务页找到 **硬盘 / Storage (Volumes)**，新增挂载路径 `/app/data`。这样以后每次更新代码重新部署，数据库里的文章、收藏与配置都会永久保留！
5. **绑定公网域名（Networking）**：
   - 点击「网络 / Domains」→ **生成免费域名**（例如 `drivepulse.zeabur.app`），等待几秒即可通过 `https://你的域名` 向全世界开放访问！

### 2. （可选）同项目添加微信公众号自动采集（WeWe-RSS）
1. 在同一个 Zeabur 项目中点击 **添加服务 → 模板市场（Prebuilt / Marketplace）** 或 **Docker 镜像**：
   - 镜像填：`cooderl/wewe-rss-sqlite:latest`
   - 端口：`4000`
   - 环境变量：`DATABASE_TYPE=sqlite`、`AUTH_CODE=你自定义的登录口令`、`MAX_REQUEST_PER_MINUTE=60`
   - 持久化硬盘挂载：`/app/data`
2. 给 WeWe-RSS 生成一个域名（如 `wewe-xxx.zeabur.app`），打开后输入 `AUTH_CODE` 登录，扫码添加你想追踪的智驾公众号。
3. 复制每个公众号的 `.atom` 订阅链接，回到你的智驾情报站网页 → 点击右上角「**管理员登录**」→「**源与采集管理**」→ 新增/编辑公众号 RSS 源并启用，即可全自动定时抓取！

---

## 备选方案 A：部署到 Railway

1. 登录 [Railway](https://railway.app/) → **New Project → Deploy from GitHub Repo**，选择你的仓库（项目内置 `railway.toml`，自动按 `Dockerfile` 构建并配置 `/api/health` 健康检查）。
2. 在 **Variables** 中填入 `ADMIN_PASSWORD`、`DATA_DIR=/app/data`、`TZ=Asia/Shanghai` 等环境变量。
3. 在 **Volumes** 中挂载一个磁盘到 `/app/data`。
4. 在 **Settings → Networking → Generate Domain** 生成免费 HTTPS 公网域名即可访问。

---

## 备选方案 B：任意云服务器（阿里云 / 腾讯云）Docker Compose 一键部署

如果你有自己的 Linux 服务器（已装 Docker），只需一行命令同时拉起 **DrivePulse + WeWe-RSS**：

```bash
git clone https://github.com/<你的GitHub用户名>/drivepulse-ad-intel.git
cd drivepulse-ad-intel
cp .env.example .env
# 编辑 .env，务必修改 ADMIN_PASSWORD 和 WEWE_AUTH_CODE
nano .env
docker compose up -d --build
```

启动后：
- 智驾情报站：`http://<服务器公网IP>:8000`
- WeWe-RSS 后台：`http://<服务器公网IP>:4000`（在 DrivePulse 里填公众号 Feed 地址时，可直接用容器内网地址 `http://wewe-rss:4000/feeds/MP_WXS_xxx.atom`）

---

## 上线后的安全自检清单

1. 用浏览器无痕模式打开你的公网域名：
   - 可以正常浏览情报流、搜索、看每日简报、点开文章看 AI 摘要。
   - 点击「AI 与系统设置」会显示锁定提示，点击「立即同步 / 粘贴公众号链接」会弹出管理员密码框。
2. 点击右上角「**管理员登录**」输入 `ADMIN_PASSWORD`：
   - 解锁全部管理能力（支持 7 天免重复登录），可随时点击右上角「管理员」按钮退出。
