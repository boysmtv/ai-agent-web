# AI-Agent Web Brief v3

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version today: `v2`
- Target version after this brief: `v3`
- Preferred stack: `web-nextjs` for frontend and `FastAPI` for the control plane

## Baseline Already Completed In v2
Do not rebuild or restate these as new work:
- multi-page Next.js dashboard
- control plane API with project/run/approval/memory/version read models
- launch workflow form
- live run detail baseline via SSE
- approval approve/reject actions
- Docker compose local stack
- frontend build verification
- Python integration tests
- Playwright browser E2E baseline
- Docker smoke baseline

## Objective
Upgrade the existing web dashboard from a strong `v2` baseline into an operationally richer `v3` control plane without changing the core `ai-agent` brain.

## Required v3 Scope

### 1. Search and Filter Usability
Add real operator-facing search/filter surfaces for:
- projects
- runs
- approvals
- memory
- versions

Expected result:
- users can quickly narrow records by text and status-like filters
- the UI remains responsive and readable on desktop and mobile

### 2. Artifact Explorer
Add a real artifact explorer surface to the web app.

Expected result:
- dedicated artifact page or module
- artifact data comes from backend/control-plane data, not only static seed text
- project and run views should link to relevant artifacts
- at minimum expose files such as briefs, README, package/build manifests, memory artifacts, and version artifacts

### 3. Richer Run Detail
The run detail screen must become more operationally useful.

Expected result:
- keep live status and log tail
- add backend-fed runtime evidence such as validation summary, artifact list, timeline/event summary, and key metadata from the run
- run detail should feel like a real execution console, not just a status card

### 4. Version Restore From The UI
The version page must support restore actions through the control plane.

Expected result:
- restore button/action from the web
- backend endpoint to restore a project version back into `final/`
- visible success/failure feedback in the UI
- use the existing project version system instead of inventing a parallel mechanism

### 5. Stronger Docker Execution Path
Keep `process` mode, but improve the `docker` path so it is represented honestly and tested more clearly.

Expected result:
- workflow launch form still supports `process` and `docker`
- control plane/runtime behavior for Docker mode is clearer
- smoke coverage continues to pass
- document current Docker execution capability and boundary

### 6. Stronger Test Coverage
Expand tests to match the new v3 functionality.

Required coverage:
- E2E for navigation/filter/search
- E2E for live run detail behavior
- E2E or integration coverage for version restore
- control-plane API tests for new artifact and version actions

## Constraints
- keep the existing `ai-agent` core as the brain
- web and control plane are adapters, not replacements for orchestration logic
- do not regress existing `v2` pages and tests
- keep `final/` as the active project folder
- after v3 is complete, `final/` must represent the actual latest state

## Out Of Scope For v3
- full authentication system
- full RBAC implementation
- billing
- full multi-workspace management
- external notification providers
- enterprise-scale distributed runtime infrastructure

## Acceptance Criteria
- `brief.v3.md` maps to project snapshot `v3`
- all items in this brief are reflected in the implementation
- no completed v2 scope remains duplicated as unresolved v3 scope
- `npm run build` passes
- `npm run test:e2e` passes
- Python web/control-plane tests pass
- Docker smoke test passes
