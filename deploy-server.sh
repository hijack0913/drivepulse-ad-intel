#!/usr/bin/env bash
set -euo pipefail

echo "=================================================="
echo "   智驾情报站 (DrivePulse) + WeWe-RSS 一键部署"
echo "=================================================="

# 1. Install Docker if missing
if ! command -v docker >/dev/null 2>&1; then
  echo "[1/4] 未检测到 Docker，正在自动安装..."
  curl -fsSL https://get.docker.com | sh
  systemctl enable docker >/dev/null 2>&1 || true
  systemctl start docker >/dev/null 2>&1 || true
else
  echo "[1/4] 已检测到 Docker: $(docker --version)"
fi

if ! docker compose version >/dev/null 2>&1; then
  echo "[错误] 未检测到 docker compose 插件，请安装 docker-compose-plugin 后重试。"
  exit 1
fi

# 2. Interactive .env configuration
if [ ! -f .env ]; then
  echo ""
  echo "[2/4] 请设置公网安全密码（直接输入后回车）："
  read -r -p "  - 智驾情报站管理员密码 (ADMIN_PASSWORD): " ADMIN_PASS
  while [ -z "${ADMIN_PASS}" ]; do
    read -r -p "    密码不能为空，请重新输入 ADMIN_PASSWORD: " ADMIN_PASS
  done

  read -r -p "  - WeWe-RSS 登录口令 [默认 drivepulse-wewe-2026]: " WEWE_CODE
  WEWE_CODE="${WEWE_CODE:-drivepulse-wewe-2026}"

  read -r -p "  - 对外网页端口 [默认 80，直接用 IP 访问无需加端口号]: " HOST_PORT_VAL
  HOST_PORT_VAL="${HOST_PORT_VAL:-80}"

  cat > .env <<EOF
HOST_PORT=${HOST_PORT_VAL}
ADMIN_PASSWORD=${ADMIN_PASS}
WEWE_AUTH_CODE=${WEWE_CODE}
LLM_API_BASE=https://api.deepseek.com/v1
LLM_API_KEY=
LLM_MODEL=deepseek-chat
SYNC_INTERVAL_MINUTES=60
EOF
  chmod 600 .env
  echo "已安全生成 .env 配置文件（权限 600）。"
else
  echo "[2/4] 检测到已有 .env 配置，直接沿用。"
fi

# 3. Build and start containers
echo "[3/4] 正在构建并启动 DrivePulse 与 WeWe-RSS 容器（首次构建约需 2~3 分钟）..."
docker compose up -d --build

# 4. Print public access URLs
PUBLIC_IP="$(curl -s --max-time 5 https://api.ipify.org || hostname -I | awk '{print $1}')"
HOST_PORT_CFG="$(grep -E '^HOST_PORT=' .env | cut -d'=' -f2 || echo 80)"

echo ""
echo "=================================================="
echo "[4/4] 部署完成！"
if [ "${HOST_PORT_CFG}" = "80" ]; then
  echo "  智驾情报站公网地址: http://${PUBLIC_IP}"
else
  echo "  智驾情报站公网地址: http://${PUBLIC_IP}:${HOST_PORT_CFG}"
fi
echo "  WeWe-RSS 管理地址:  http://${PUBLIC_IP}:4000"
echo ""
echo "请确认在阿里云/腾讯云控制台【防火墙】中放行了 TCP ${HOST_PORT_CFG} 和 TCP 4000 端口。"
echo "=================================================="
