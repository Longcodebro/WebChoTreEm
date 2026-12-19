# Multi-stage Dockerfile cho NestJS API (pin Node 22 LTS theo ADR-009)
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/shared-types/package.json packages/shared-types/
COPY apps/api/package.json apps/api/

RUN npm install --workspaces --include-workspace-root

COPY packages/shared-types packages/shared-types
COPY apps/api apps/api

RUN npm --workspace @webchotreem/shared-types run build \
  && npm --workspace @webchotreem/api run prisma:generate \
  && npm --workspace @webchotreem/api run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Cài openssl để Prisma query engine hoạt động ổn định trên Alpine
RUN apk add --no-cache openssl wget

COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared-types/package.json ./packages/shared-types/
COPY --from=builder /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

EXPOSE 3000
WORKDIR /app/apps/api
CMD ["node", "dist/main.js"]
