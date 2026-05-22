# AI-Agent Web Frontend

`v10` web frontend baseline for `AI-Agent`, built with:
- `TypeScript`
- `Next.js`
- `Tailwind CSS`

This project adds a lightweight Python `control plane` so the web app can operate as a real dashboard for the existing `ai-agent` runtime instead of a static mock.

## What Exists

The web app currently includes:
- login and visible operator session
- project creation from the web
- workspace operations page
- register/import existing project path
- automatic project-memory bootstrap when an existing project is registered
- brief studio for create, update, compare, and run
- workspace overview
- project listing and project detail pages
- workflow run listing and run detail pages
- artifact explorer page
- artifact detail preview page
- approval visibility
- project memory visibility
- version visibility
- version compare surface
- launch workflow form
- live run status + log tail via SSE
- search and filter surfaces for projects, runs, approvals, memory, artifacts, and versions
- version restore action from the UI
- richer run detail evidence including validation summary, artifacts, and event timeline
- retry and cancel queue controls
- project audit trail
- richer design tokens, command-surface shell, and more expressive status language
- dedicated login page with Postgres-backed operator session flow
- redesigned sidebar with stronger grouped navigation
- object-storage mirrors for tracked artifacts and version snapshots
- pgvector-backed memory indexing for briefs and project memory
- storage health surface for database, filesystem, and object storage

The control plane currently provides:
- session login state
- project creation in workspace storage
- existing project registration
- existing project registration that now bootstraps architecture, flow, symbol, API-contract, and guidance memory from the real repo
- brief CRUD and brief diff
- workspace summary
- project discovery from the repo
- run discovery from `runs/` and control-plane initiated runs
- memory and version read models
- artifact read model
- approval records
- `POST /api/runs` to launch new runs
- `GET /api/runs/{runId}/events` for live event streaming
- `GET /api/artifacts`
- `GET /api/projects/{projectId}/artifacts`
- `GET /api/artifacts/{artifactId}`
- `GET /api/projects/{projectId}/briefs`
- `POST /api/projects/{projectId}/briefs`
- `PUT /api/projects/{projectId}/briefs/{briefName}`
- `GET /api/projects/{projectId}/briefs/diff`
- `GET /api/audit`
- `GET /api/workspace`
- `POST /api/projects/register`
- `GET /api/versions/compare`
- `POST /api/runs/{runId}/retry`
- `POST /api/runs/{runId}/cancel`
- `POST /api/versions/restore`
- `/health` with platform health, runner posture, database mode, and sync posture
- lightweight RBAC checks for create/edit/publish/run/approve/restore actions
- brief lifecycle metadata for `draft`, `published`, `executed`, and `superseded`
- activity inbox metadata for approvals, brief publishing, run outcomes, and restores

The metadata layer now supports a hybrid model:
- `Postgres` for operational metadata and indexing when `DATABASE_URL` / `AI_AGENT_DATABASE_URL` is configured
- `filesystem` for project source-of-truth content such as `brief/`, `final/`, `.ai-agent/memory/`, snapshots, and generated artifacts
- `object storage` for durable artifact and snapshot mirrors, exposed locally through `MinIO`

## Current Routes

- `/`
- `/workspace`
- `/projects`
- `/projects/new`
- `/projects/[projectId]`
- `/login`
- `/runs`
- `/runs/[runId]`
- `/artifacts`
- `/artifacts/[artifactId]`
- `/approvals`
- `/memory`
- `/versions`
- `/settings`

## Architecture

The integration is intentionally layered:

1. `Web frontend`
   Renders the dashboard and form-based operator experience.
2. `Control plane`
   Exposes API endpoints, approval state, read models, and run launch actions.
3. `Execution runner`
   Starts the existing `ai-agent` runtime in `process` mode today and can evolve to `docker` mode.
4. `AI-Agent core`
   Keeps the existing orchestrator, workflow engine, policy engine, memory, retrieval, and versioning logic.

This means the web layer does **not** replace the `ai-agent` brain. It only adds a control plane and operator experience on top of it.

## Run Locally

Frontend only:

```bash
npm install
npm run dev
```

Control plane only:

```bash
cd control-plane
pip install -r requirements.txt
uvicorn app.main:app --host 0.0.0.0 --port 8081
```

## Full Stack Run

Frontend + control plane via Docker:

```bash
docker compose up --build
```

Services:
- web: `http://localhost:3000`
- control plane: `http://localhost:8081`
- postgres: `localhost:5432`
- minio api: `http://localhost:9000`
- minio console: `http://localhost:9001`

Health check:

```bash
curl http://localhost:8081/health
```

## Test

From the repo root:

```bash
python3 -m unittest tests.test_ai_agent_web_control_plane
python3 -m unittest tests.test_ai_agent_web_frontend
```

From the frontend project:

```bash
npm run test:e2e
```

`npm run test:e2e` runs the stable repo integration/E2E suite:
- control-plane API coverage
- server-render verification for important web routes
- live stack render checks when the environment permits local loopback sockets

Optional Playwright browser specs still live in `tests/e2e/` and can be run separately with:

```bash
npx playwright test
```

Optional Docker smoke test from the repo root:

```bash
AI_AGENT_ENABLE_DOCKER_SMOKE=1 python3 -m unittest tests.test_ai_agent_web_docker_smoke
```

## Execution Flow

The intended flow is:

1. User opens the web dashboard.
2. User starts an operator session.
3. User creates, imports, or opens a project.
4. If the project is imported, control plane bootstraps `.ai-agent/memory/` from the real codebase before later briefs run.
5. User authors `brief/brief.md` or `brief/brief.vN.md` in the brief studio.
6. User compares versions or inspects artifacts when needed.
7. User launches the pipeline from the selected brief.
8. Web sends `POST /api/runs` to the control plane.
9. Control plane starts the existing `ai-agent` runtime.
10. Run state and log output are persisted in `control-plane/data/` and mirrored into Postgres metadata when configured.
11. Memory documents are indexed into PostgreSQL with `pgvector` for operator search and retrieval.
12. Tracked artifacts and snapshots are mirrored into object storage.
13. Run detail page subscribes to `GET /api/runs/{runId}/events`.
14. UI updates live until the run is `Completed`, `Failed`, or `Cancelled`.

## Notes

- Automatic deployment is intentionally out of scope.
- The frontend reads from the control plane when available and falls back to local seeded data when it is not.
- The control plane is designed so CLI-based evolution of the same `ai-agent` core still remains possible.
- The current runner supports `process` and also exposes a clearer `docker` mode path for sandbox execution evolution.
- Existing project registration is now expected to produce rich `.ai-agent/memory/` artifacts immediately, not just shallow metadata.
