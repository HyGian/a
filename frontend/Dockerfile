# ==============================================================================
# Dockerfile – Frontend React App (multi-stage build)
# ==============================================================================
# Giai đoạn 1 (builder): Build React app bằng Vite trong môi trường Node.js
# Giai đoạn 2 (runtime):  Chạy static files trên Nginx Alpine (nhẹ, nhanh)
# ==============================================================================

# ─── Giai đoạn 1: Build React + Vite ──────────────────────────────────────────
FROM node:18-alpine AS builder
WORKDIR /app

# Cài dependencies (cache layer)
COPY package*.json ./
RUN npm install

# Copy toàn bộ source code và build production
COPY . .
RUN npm run build

# ─── Giai đoạn 2: Runtime với Nginx ───────────────────────────────────────────
FROM nginx:alpine

# Copy static files đã build từ giai đoạn 1 vào thư mục serve của nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Copy cấu hình nginx riêng cho frontend (SPA routing, API proxy)
COPY nginx.conf /etc/nginx/conf.d/default.conf

# ─── Expose port 3000 ─────────────────────────────────────────────────────────
EXPOSE 3000

# ─── Chạy nginx foreground (không chạy daemon) ────────────────────────────────
CMD ["nginx", "-g", "daemon off;"]
