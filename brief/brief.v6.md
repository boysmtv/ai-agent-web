# AI-Agent Web Brief v6

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version today: `v5`
- Target version after this brief: `v6`
- Preferred stack: `web-nextjs` for frontend and `FastAPI` for the control plane

## Baseline Already Completed In v5
Do not restate these as unresolved work:
- multi-page Next.js dashboard and control-plane API
- login/session baseline
- create project from web
- brief studio for create, update, compare, and run
- project registration/import
- version compare center
- artifact explorer and artifact preview
- approvals UI with approve/reject
- run detail with SSE-backed live status and log tail
- retry/cancel run controls
- workspace page, memory page, versions page, settings page
- Python integration tests, Playwright E2E tests, and Docker smoke baseline

## Objective
Move the product from a strong file-backed web control plane into a more production-shaped `runtime operations platform`.

V6 must make the web more informative, more stateful, and more faithful to what the `ai-agent` runtime is currently doing, has already done, and is expected to do next.

## Core v6 Theme
`Dockerized Runtime Coordination With Persistent Metadata And Realtime Sync`

## Required v6 Scope

### 1. PostgreSQL Metadata Store
The web stack must stop depending only on local JSON files for operational metadata.

Expected result:
- add PostgreSQL to the stack
- persist users/session state, projects, briefs, runs, approvals, versions, audit trail, and artifact index in Postgres
- keep compatibility with the existing project structure and runtime concepts

Important boundary:
- database stores metadata and operational state
- source project files stay in the filesystem

### 2. Filesystem-As-Project-Source Model
Project code and project state must remain understandable and inspectable as files.

Expected result:
- keep `brief/`, `final/`, `.ai-agent/memory/`, `.ai-agent/snapshots/`, and generated artifacts on disk
- treat filesystem as source-of-truth for project content
- treat Postgres as source-of-truth for platform metadata and indexing
- keep project registration and project creation aligned with this hybrid model

### 3. Realtime Runtime Sync
The web must always know what the runtime is doing right now.

Expected result:
- real-time event stream or polling layer for active runs
- dashboard, run detail, approvals, and timeline surfaces update from runtime events
- show what is:
  - queued
  - running
  - waiting approval
  - failed
  - completed
  - restored

The web should answer:
- what is being worked on now
- what was completed
- what is blocked
- what is next

### 4. Worker / Job Execution Model
The web should not directly perform long execution work inline.

Expected result:
- control plane creates a run/job record
- worker execution path is explicit
- web submits work to the control plane
- worker executes `ai-agent`
- state transitions are persisted and streamed back to the UI

This can begin with a local/single-worker implementation, but the model must be explicit.

### 5. Dockerized Full Stack
The final architecture should run together in Docker.

Expected result:
- web runs in Docker
- control plane runs in Docker
- PostgreSQL runs in Docker
- AI-agent execution path has a Docker-aware worker/runtime mode
- shared project volume strategy is clearly defined

The stack should reflect the intended final topology, not just isolated local commands.

### 6. Informative Project And Runtime Timeline
The platform must become more useful as an operations console.

Expected result:
- project timeline shows what happened across brief, run, version, restore, approval, and artifact events
- run timeline shows phase and status transitions clearly
- dashboard can summarize:
  - current work
  - recent completions
  - pending approvals
  - latest promoted versions

### 7. Audit, Health, And Sync Monitoring
Operators should be able to trust the state shown by the platform.

Expected result:
- clearer audit trail for create/update/run/approve/restore actions
- health surface for web/control-plane/db/worker integration
- visible sync posture between runtime state, DB metadata, and project files

### 8. Stronger Test Coverage For v6
Expand tests to prove the new model.

Required coverage:
- control-plane tests for Postgres-backed metadata behavior
- integration tests for project creation and brief persistence in the hybrid DB + filesystem model
- tests for realtime run state updates
- tests for Docker-oriented runtime integration boundaries
- frontend/E2E coverage for informative timeline and sync status surfaces

## Constraints
- keep the existing `ai-agent` core as the brain
- do not replace workflow, memory, versioning, or policy logic with a separate web-only implementation
- keep `brief/` as the location for project brief files
- keep `final/` as the active promoted project folder
- one brief version still maps to one project version
- `v5` must remain fully complete while moving toward `v6`

## Out Of Scope For v6
- enterprise billing
- full organization admin suite
- complex external notification ecosystem
- visual workflow builder
- distributed multi-node scheduler

## Acceptance Criteria
- `brief.v6.md` maps to project snapshot `v6`
- Postgres is part of the platform metadata story
- project files remain stored as files
- web shows more real-time, more informative runtime state
- Dockerized stack direction is implemented more honestly
- build, tests, and runtime verification remain green after the change
