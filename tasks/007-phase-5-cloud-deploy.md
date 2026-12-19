# Task 007: Phase 5 Production Cloud Deployment Configs & Runbook
- **Status:** done
- **Phase:** 5 (Production Cloud Setup)
- **Branch:** `feat/phase-1-2-stitch-and-backend`

## Objective
Provide production-ready deployment configurations and step-by-step cloud setup documentation for Vercel (Frontend PWA), Render (Docker NestJS API), Neon PostgreSQL (`DATABASE_URL` + `DIRECT_URL`), and Cloudflare R2 (CORS + Presigned PUT uploads).

## Acceptance Criteria
- [x] `apps/web/vercel.json` configured with SPA fallback rewrites and PWA/asset cache headers.
- [x] `render.yaml` configured for Docker deployment of `apps/api/Dockerfile` with `/health` check and production env schema.
- [x] `docs/deploy/r2-cors.json` and `docs/deploy/CLOUD_DEPLOY_GUIDE.md` document exact Neon, R2, Render, Vercel, `bootstrap:admin`, `seed:questions`, and iPad/Desktop smoke test steps.
