# ==============================================================================
# Dockerfile – Backend API Server (Node.js + Express)
# ==============================================================================
# Image: node:18-alpine (nhẹ, bảo mật)
# Cài thêm: iptables (thao tác tường lửa), libnotify (gửi desktop notification)
# Build libxcrypt từ source để hỗ trợ xác minh mật khẩu yescrypt ($y$)
# ==============================================================================

# ─── Stage 1: Build libxcrypt ──────────────────────────────────────────────────
FROM node:18-alpine AS builder
RUN apk add --no-cache git autoconf automake libtool build-base linux-headers gettext-dev python3
RUN git clone --depth 1 https://github.com/besser82/libxcrypt.git /tmp/libxcrypt \
    && cd /tmp/libxcrypt \
    && autoreconf -i \
    && ./configure --prefix=/usr/local --disable-obsolete-api \
    && make -j$(nproc) \
    && make install DESTDIR=/tmp/libxcrypt-install

# ─── Stage 2: Final image ──────────────────────────────────────────────────────
FROM node:18-alpine

# ─── Cài đặt packages hệ thống ────────────────────────────────────────────────
# iptables: thao tác firewall rules trên host
# libnotify: hỗ trợ gửi desktop notification qua notify-send
# python3: dùng để xác minh mật khẩu yescrypt qua ctypes + libxcrypt
RUN apk add --no-cache iptables libnotify python3

# ─── Copy libxcrypt từ stage builder ───────────────────────────────────────────
COPY --from=builder /tmp/libxcrypt-install/usr/local/lib/ /usr/local/lib/
COPY --from=builder /tmp/libxcrypt-install/usr/local/include/ /usr/local/include/
RUN ldconfig /usr/local/lib 2>/dev/null || true

# ─── Thiết lập thư mục làm việc ───────────────────────────────────────────────
WORKDIR /app

# ─── Cài đặt dependencies (tận dụng Docker layer cache) ───────────────────────
COPY package*.json ./
RUN npm install

# ─── Copy source code và build (nếu có TypeScript) ────────────────────────────
COPY . .
RUN npm run build 2>/dev/null || true

# ─── Expose port 5000 (API server) ────────────────────────────────────────────
EXPOSE 5000

# ─── Khởi động ứng dụng ───────────────────────────────────────────────────────
CMD ["npm", "start"]
