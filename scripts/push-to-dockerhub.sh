#!/bin/bash

set -e

GREEN='\033[0;32m' YELLOW='\033[1;33m' RED='\033[0;31m' NC='\033[0m'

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

echo "🔨 Building images..."
docker build -t "${DOCKER_USER}/firewall-backend:latest" ./backend
docker build -t "${DOCKER_USER}/firewall-frontend:latest" ./frontend
docker build -t "${DOCKER_USER}/firewall-nginx:latest" ./nginx
docker build -t "${DOCKER_USER}/firewall-grafana:latest" ./grafana
echo ""

echo "📤 Pushing to Docker Hub..."
docker push "${DOCKER_USER}/firewall-backend:latest"
docker push "${DOCKER_USER}/firewall-frontend:latest"
docker push "${DOCKER_USER}/firewall-nginx:latest"
docker push "${DOCKER_USER}/firewall-grafana:latest"
echo ""

echo -e "${GREEN}=== Done ===${NC}"
echo ""
echo "Trên máy mới:"
echo "  git clone <repo> && cd firewall-monitor"
echo "  echo 'DOCKER_USER=${DOCKER_USER}' >> .env"
echo "  sudo ./install.sh"
