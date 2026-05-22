# BRIEF v2 — AI-Agent Web Frontend And Control Plane Baseline

## Target
- Baseline core: `project/web/ai-agent-web/brief/brief.v1.md`
- Product target: `web frontend + lightweight control plane` untuk AI-Agent
- Scope utama: `product layer`, bukan rewrite orchestrator core

## Stack
- Frontend: `TypeScript`, `Next.js`, `Tailwind CSS`
- Control plane: `Python`, `FastAPI`
- Runtime direction: `Docker`

## What v2 Already Has
V2 sekarang bukan lagi target aspirasi. V2 sudah berupa baseline implementasi yang benar-benar ada di project ini.

Komponen yang sudah ada:
- multi-page web dashboard
- lightweight control plane API
- workflow launch form
- run list dan run detail page
- project list dan project detail page
- approvals page dengan action `approve` dan `reject`
- memory page
- versions page
- settings page
- SSE live run status + log tail
- Docker compose stack untuk `web + control plane`

## Current Information Architecture
Halaman yang sudah ada di v2:
- `/`
- `/projects`
- `/projects/[projectId]`
- `/runs`
- `/runs/[runId]`
- `/approvals`
- `/memory`
- `/versions`
- `/settings`

## Current Control Plane Capabilities
Control plane saat ini sudah menyediakan:
- project discovery dari repo
- run discovery dari `runs/` dan control-plane initiated runs
- memory read model
- version read model
- approval records
- `POST /api/runs`
- `GET /api/runs/{runId}`
- `GET /api/runs/{runId}/events`
- `GET /api/dashboard`
- `GET /api/projects`
- `GET /api/approvals`
- `POST /api/approvals/{approvalId}`

## Current Product Capabilities
Yang sudah berjalan di v2:
- melihat daftar project
- melihat detail project
- melihat daftar run
- melihat detail run
- melihat live execution summary
- melihat live log tail
- menjalankan workflow baru dari form
- mengubah approval state dari UI
- melihat memory cards
- melihat version ledger

## Runtime Alignment
Frontend v2 sudah selaras dengan konsep engine AI-Agent yang ada sekarang:
- workflow declarative
- phase-based execution
- DAG-aware runtime
- event stream
- project memory
- artifact lineage
- snapshot versioning
- policy-aware execution

V2 bukan chatbot wrapper. V2 adalah product layer di atas runtime AI-Agent yang sudah ada.

## Current Testing Baseline
V2 sekarang sudah memiliki beberapa lapis verifikasi:
- Python integration tests untuk control plane
- Python render/integration tests untuk halaman frontend penting
- Playwright browser E2E untuk:
  - approve approval
  - reject approval
  - launch workflow dari dashboard
- Docker full-stack smoke test

## Current Docker / Infra Baseline
- ada `docker-compose.yml`
- ada `Dockerfile` frontend
- ada `Dockerfile` control plane
- control plane sudah bisa boot di container
- frontend container sudah bisa bind ke `0.0.0.0`

## Current Constraints
- web layer tidak mengganti otak AI-Agent
- orchestrator core, workflow engine, memory, versioning, dan policy tetap milik runtime utama
- deployment otomatis tetap `tidak` dilakukan
- OpenAI-compatible provider tetap jalur utama
- fallback seeded data masih dipakai bila control plane lambat/tidak tersedia

## What v2 Is Not Yet
Bagian berikut belum menjadi baseline v2:
- full multi-user workspace and organization model
- production-grade RBAC
- billing
- notification center
- workflow builder UI
- artifact explorer detail yang lengkap
- persistent chat/discussion panel
- full realtime observability graph
- full production sandbox orchestration per user session

Bagian-bagian ini menjadi kandidat kerja untuk `v3`.

## v2 Goal
V2 harus dipahami sebagai:
- `AI-Agent runtime core` dari v1
- ditambah `web product layer`
- ditambah `control plane`
- ditambah `browser-level operability`

Sehingga AI-Agent sekarang tidak hanya usable dari CLI, tetapi juga sudah usable dari web dashboard untuk operator flow dasar.
