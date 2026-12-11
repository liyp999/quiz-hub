#!/usr/bin/env bash
# 在阿里云 ECS 上以 root 执行：sudo bash setup.sh
# 前置条件：已把 quiz-hub-release.tar.gz 解压到 /var/www/quiz-hub
set -euo pipefail

APP_DIR=/var/www/quiz-hub
BACKEND="$APP_DIR/backend"

echo "[1/6] 安装系统依赖..."
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq python3 python3-venv python3-pip nginx curl

echo "[2/6] 创建 Python 虚拟环境并安装依赖..."
python3 -m venv "$BACKEND/.venv"
"$BACKEND/.venv/bin/pip" install -q --upgrade pip
"$BACKEND/.venv/bin/pip" install -q -r "$APP_DIR/deploy/requirements.server.txt"

echo "[3/6] 创建运行用户与目录权限..."
id -u quizhub >/dev/null 2>&1 || useradd -r -s /usr/sbin/nologin quizhub
chown -R quizhub:quizhub "$BACKEND"

echo "[4/6] 注册后端服务..."
cp "$APP_DIR/deploy/quizhub.service" /etc/systemd/system/quizhub.service
systemctl daemon-reload
systemctl enable quizhub >/dev/null
systemctl restart quizhub

echo "[5/6] 配置 Nginx..."
cp "$APP_DIR/deploy/nginx.conf" /etc/nginx/sites-available/quizhub
ln -sfn /etc/nginx/sites-available/quizhub /etc/nginx/sites-enabled/quizhub
rm -f /etc/nginx/sites-enabled/default
nginx -t
systemctl restart nginx

echo "[6/6] 验证..."
sleep 2
printf '后端健康检查: '
curl -fsS http://127.0.0.1:27342/api/health || echo "（失败，请 journalctl -u quizhub 排查）"
printf '\n前端首页状态: '
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8080/
echo "-------------------------------------------"
echo "完成！浏览器访问 http://<公网IP>:8080"
echo "查看后端日志：sudo journalctl -u quizhub -f"
echo "重启后端：sudo systemctl restart quizhub"
