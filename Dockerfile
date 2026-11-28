# Portfolio image for the VPS: static Astro build + the contact API, in one small Node process.
# Built by GitHub Actions (.github/workflows/deploy-vps.yml) and pulled by the VPS. See docs/DEPLOY-VPS.md.
# No secrets are baked in: CONTACT_WEBHOOK_URL / CONTACT_WEBHOOK_SECRET are passed at runtime.

# ---- build: install deps and build the static site (glibc, so sharp's prebuilt binary works)
FROM node:24-bookworm-slim AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG SITE_URL
ARG BASE_PATH=/
ENV SITE_URL=${SITE_URL} BASE_PATH=${BASE_PATH}
RUN test -n "$SITE_URL" || (echo "SITE_URL build arg is required" && exit 1)
RUN npm run build

# ---- runtime: only what the server needs (no node_modules: the server has zero dependencies)
FROM node:24-alpine AS runtime
ARG RELEASE=unknown
ARG BASE_PATH=/
LABEL org.opencontainers.image.source="https://github.com/0marsheta/portfolio" \
      org.opencontainers.image.description="Omar Sheta portfolio: static site + contact API" \
      org.opencontainers.image.revision="${RELEASE}"
ENV NODE_ENV=production PORT=8080 HOST=0.0.0.0 TRUST_PROXY=private RELEASE=${RELEASE} BASE_PATH=${BASE_PATH}
WORKDIR /app
# Files stay owned by root and read-only for the "node" user that runs the server.
COPY package.json ./
COPY api/contact.ts ./api/contact.ts
COPY server/server.mjs server/healthcheck.mjs ./server/
COPY --from=build /src/dist ./dist
USER node
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 CMD ["node", "server/healthcheck.mjs"]
CMD ["node", "server/server.mjs"]
