#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "   智驾情报站 (DrivePulse) + WeWe-RSS 一键部署"
echo "=================================================="

# 1. Install Docker if missing (using Aliyun mirror for China Mainland servers)
if ! command -v docker >/dev/null 2>&1; then
  echo "[1/5] 未检测到 Docker，正在通过阿里云镜像源自动安装 Docker..."
  curl -fsSL https://mirrors.aliyun.com/docker-ce/linux/ubuntu/gpg | sudo gpg --dearmor -o /usr/share/keyrings/docker-archive-keyring.gpg 2>/dev/null || true
  curl -fsSL https://get.docker.com | sudo sh -s -- --mirror Aliyun
  sudo systemctl enable docker >/dev/null 2>&1 || true
  sudo systemctl start docker >/dev/null 2>&1 || true
else
  echo "[1/5] 已检测到 Docker: $(docker --version)"
fi

# 2. Configure China Docker Registry Mirrors if daemon.json not set
if [ ! -f /etc/docker/daemon.json ]; then
  echo "[2/5] 正在配置国内 Docker 镜像加速，提升拉取速度..."
  sudo mkdir -p /etc/docker
  sudo tee /etc/docker/daemon.json >/dev/null <<'JSON'
{
  "registry-mirrors": [
    "https://docker.1ms.run",
    "https://docker.xuanyuan.me",
    "https://docker.m.daocloud.io"
  ]
}
JSON
  sudo systemctl daemon-reload >/dev/null 2>&1 || true
  sudo systemctl restart docker >/dev/null 2>&1 || true
else
  echo "[2/5] 已检测到 /etc/docker/daemon.json，跳过镜像源覆盖。"
fi

if ! sudo docker compose version >/dev/null 2>&1; then
  echo "[提示] 正在补充安装 docker-compose-plugin..."
  sudo apt-get update -y && sudo apt-get install -y docker-compose-plugin
fi

# 3. Interactive .env configuration
if [ ! -f .env ]; then
  echo ""
  echo "[3/5] 请设置公网安全密码（直接输入后回车）："
  read -r -p "  - 智驾情报站管理员密码 (ADMIN_PASSWORD): " ADMIN_PASS
  while [ -z "${ADMIN_PASS}" ]; do
    read -r -p "    密码不能为空，请重新输入 ADMIN_PASSWORD: " ADMIN_PASS
  done

  read -r -p "  - WeWe-RSS 登录口令 [默认 drivepulse-wewe-2026]: " WEWE_CODE
  WEWE_CODE="${WEWE_CODE:-drivepulse-wewe-2026}"

  read -r -p "  - 对外网页端口 [国内北京服务器推荐 8080（无需备案），直接回车即用 8080]: " HOST_PORT_VAL
  HOST_PORT_VAL="${HOST_PORT_VAL:-8080}"

  cat > .env <<EOF
HOST_PORT=${HOST_PORT_VAL}
ADMIN_PASSWORD=${ADMIN_PASS}
WEWE_AUTH_CODE=${WEWE_CODE}
NPM_REGISTRY=https://registry.npmmirror.com
PIP_INDEX_URL=https://mirrors.aliyun.com/pypi/simple/
LLM_API_BASE=https://api.deepseek.com/v1
LLM_API_KEY=
LLM_MODEL=deepseek-chat
SYNC_INTERVAL_MINUTES=60
EOF
  chmod 600 .env
  echo "已安全生成 .env 配置文件（已启用国内 npm/pip 加速，权限 600）。"
else
  echo "[3/5] 检测到已有 .env 配置，直接沿用。"
fi

# 4. Build and start containers
echo "[4/5] 正在构建并启动 DrivePulse 与 WeWe-RSS 容器（首次构建约需 2~3 分钟）..."
sudo docker compose up -d --build

# 5. Print public access URLs
PUBLIC_IP="$(curl -s --max-time 5 https://ip.3322.net || curl -s --max-time 5 https://api.ipify.org || hostname -I | awk '{print $1}')"
HOST_PORT_CFG="$(grep -E '^HOST_PORT=' .env | cut -d'=' -f2 || echo 8080)"

echo ""
echo "=================================================="
echo "[5/5] 部署完成！"
if [ "${HOST_PORT_CFG}" = "80" ]; then
  echo "  智驾情报站公网地址: http://${PUBLIC_IP}"
else
  echo "  智驾情报站公网地址: http://${PUBLIC_IP}:${HOST_PORT_CFG}"
fi
echo "  WeWe-RSS 管理地址:  http://${PUBLIC_IP}:4000"
echo ""
echo "请确认在云控制台【防火墙】中放行了 TCP ${HOST_PORT_CFG} 和 TCP 4000 端口。"
echo "=================================================="
