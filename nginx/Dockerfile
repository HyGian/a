# ==============================================================================
# Dockerfile – Nginx Reverse Proxy
# ==============================================================================
# Mục đích:
#   Sử dụng Nginx Alpine (1.25) làm reverse proxy chính, phân phối request
#   đến backend, frontend và grafana dựa trên URL path.
#
# Cấu hình được copy từ file nginx.conf trong cùng thư mục.
# ==============================================================================

# ─── Base image: Nginx 1.25 Alpine (nhẹ, ổn định) ─────────────────────────────
FROM nginx:1.25-alpine

# ─── Copy cấu hình nginx chính ────────────────────────────────────────────────
COPY nginx.conf /etc/nginx/nginx.conf
