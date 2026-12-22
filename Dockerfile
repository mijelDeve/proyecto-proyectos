# syntax=docker/dockerfile:1
# Imagen de producción de Proyectos. Se levanta junto con PostgreSQL con `docker compose up -d --build`.

# ---- 1. Dependencias ----
FROM node:22-alpine AS deps
WORKDIR /app
RUN npm install -g pnpm@12.28.0 --no-audit --no-fund
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# ---- 2. Build ----
FROM node:22-alpine AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 \
    NEXT_OUTPUT=standalone
RUN npm install -g pnpm@12.28.0 --no-audit --no-fund
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# El build no necesita la base de datos; el script de preparación se empaqueta en un solo archivo
RUN pnpm build && pnpm build:setup

# ---- 3. Imagen final: solo el servidor autónomo, las migraciones y el script de preparación ----
FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    MIGRATIONS_DIR=/app/drizzle
RUN addgroup -S -g 1001 proyectos && adduser -S -u 1001 -G proyectos proyectos

COPY --from=builder --chown=proyectos:proyectos /app/.next/standalone ./
COPY --from=builder --chown=proyectos:proyectos /app/.next/static ./.next/static
COPY --from=builder --chown=proyectos:proyectos /app/public ./public
COPY --from=builder --chown=proyectos:proyectos /app/drizzle ./drizzle
COPY --from=builder --chown=proyectos:proyectos /app/dist/setup.cjs ./setup.cjs
COPY --chown=proyectos:proyectos docker/entrypoint.sh ./entrypoint.sh

USER proyectos
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/robots.txt" > /dev/null || exit 1
ENTRYPOINT ["sh", "/app/entrypoint.sh"]
