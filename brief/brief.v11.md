# AI-Agent Web Brief v11

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v10`
- Target version after this brief: `v11`

## Stack Direction
- This remains the same `web-nextjs` project and must continue the existing `Next.js + TypeScript + Tailwind CSS` web frontend baseline.
- Keep the current web control plane architecture in place:
  - `Next.js` frontend
  - `FastAPI` control plane
  - `Postgres` metadata
  - `MinIO/object storage` mirror direction
- Do not reinterpret this brief as a new AI/data backend template.
- This brief is a web UX and lightweight runtime improvement delta on top of the existing dashboard product.

## Objective
Keep `v11` intentionally lighter.

The goal is not to add every advanced platform feature at once, but to make the current product feel faster, clearer, and more dependable without making the stack too heavy.

`v11` should improve operator experience first, and only add backend/runtime changes that are directly needed by the current UI.

## Core v11 Theme
`Responsive Operator UX With Lightweight Runtime Improvements`

## Required v11 Scope

### 1. Responsive Loading And API Feedback
The current web can feel slow when opening menus, changing pages, or waiting on API responses.

Expected result:
- add route-level loading states for important pages
- add component-level loading states for key API actions
- add clearer pending, success, and error feedback
- use skeletons, inline spinners, optimistic/pending button states, or section placeholders where appropriate
- the UI should feel responsive even when the backend is still processing

### 2. Memory Search UI Backed By Existing Index
The backend already has the shape of a memory index, so the web should use it in a practical way.

Expected result:
- add a usable memory search surface in the UI
- query results come from the existing backend memory index
- show result scope, project, path, and short content excerpt
- make this useful before launching or revising a run

### 3. Simpler Storage Actions
Do not over-complicate storage orchestration yet.

Expected result:
- artifact detail may expose a simple download action
- version history may expose a simple download action
- restore should remain understandable, but does not need a fully advanced storage orchestration model yet

### 4. Clearer Execution Mode Visibility
Keep the runtime model understandable without making it heavier than necessary.

Expected result:
- run detail should clearly show whether a run used `process` or `docker`
- web launch flows should keep supporting both modes
- Docker remains an important direction, but `v11` does not need a full worker orchestration leap yet

### 5. No Regression To Existing v10 Capabilities
The following must remain intact:
- dedicated login page
- Postgres-backed role/session flow
- grouped premium sidebar
- brief lifecycle and RBAC
- runs, versions, approvals, artifacts, workspace, audit, and storage health surfaces
- object storage mirror metadata
- pgvector-backed memory indexing on the backend

## Constraints
- keep `brief/` as the source location for versioned brief files
- keep `final/` as the single active promoted project folder
- keep CLI evolution of the same core `ai-agent` runtime possible
- avoid introducing heavy new infrastructure unless the current UI truly needs it
- Docker should remain available, but `v11` should stay lightweight and operator-focused
- do not regress existing route coverage, integration tests, or build stability

## Acceptance Criteria
- loading/pending states are visible and make the web feel more responsive
- memory search UI uses the real backend index in a practical way
- artifacts and versions expose simple, understandable download/restore actions
- run detail makes execution mode visible
- the platform feels lighter and clearer, not heavier
