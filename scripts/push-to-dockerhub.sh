#!/bin/bash
# ==============================================================================
# push-to-dockerhub.sh – Build và push Docker images lên Docker Hub
# ==============================================================================
# Mục đích:
#   Build tất cả các Docker image của dự án (backend, frontend, nginx, grafana)
#   và đẩy lên Docker Hub để có thể triển khai trên các máy khác.
#
# Cách dùng:
#   DOCKER_USER=ten_docker_hub_cua_ban ./scripts/push-to-dockerhub.sh
#   Hoặc thêm DOCKER_USER=ten_cua_ban vào file .env
#
# Yêu cầu: Docker đã cài đặt và đã đăng nhập (docker login).
# ==============================================================================

set -e

GREEN='\033[0;32m' YELLOW='\033[1;33m' RED='\033[0;31m' NC='\033[0m'

# ─── Xác định tên người dùng Docker Hub ─────────────────────────────────────
DOCKER_USER="${DOCKER_USER:-}"

if [ -z "$DOCKER_USER" ]; then
  if [ -f .env ]; then
    DOCKER_USER=$(grep '^DOCKER_USER=' .env | cut -d= -f2)
  fi
fi

if [ -z "$DOCKER_USER" ]; then
  echo -e "${RED}Chưa đặt DOCKER_USER.${NC}"
  echo "Cách dùng: DOCKER_USER=ten_docker_hub_cua_ban ./scripts/push-to-dockerhub.sh"
  echo "Hoặc thêm DOCKER_USER=ten_cua_ban vào .env"
  exit 1
fi

echo -e "${GREEN}=== Push images to Docker Hub: ${DOCKER_USER} ===${NC}"
echo ""

# ─── Build tất cả các image ─────────────────────────────────────────────────
echo "🔨 Building images..."
docker build -t "${DOCKER_USER}/firewall-backend:latest" ./backend
docker build -t "${DOCKER_USER}/firewall-frontend:latest" ./frontend
docker build -t "${DOCKER_USER}/firewall-nginx:latest" ./nginx
docker build -t "${DOCKER_USER}/firewall-grafana:latest" ./grafana
echo ""

# ─── Push tất cả image lên Docker Hub ───────────────────────────────────────
echo "📤 Pushing to Docker Hub..."
docker push "${DOCKER_USER}/firewall-backend:latest"
docker push "${DOCKER_USER}/firewall-frontend:latest"
docker push "${DOCKER_USER}/firewall-nginx:latest"
docker push "${DOCKER_USER}/firewall-grafana:latest"
echo ""

# ─── Hoàn tất và hướng dẫn triển khai ───────────────────────────────────────
echo -e "${GREEN}=== Done ===${NC}"
echo ""
echo "Trên máy mới:"
echo "  git clone <repo> && cd firewall-monitor"
echo "  echo 'DOCKER_USER=${DOCKER_USER}' >> .env"
echo "  sudo ./install.sh"
