# AI-Agent Web Brief v4

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version today: `v3`
- Target version after this brief: `v4`
- Preferred stack: `web-nextjs` for frontend and `FastAPI` for the control plane

## Baseline Already Completed In v3
Do not restate these as unresolved work:
- multi-page dashboard
- control plane API baseline
- launch workflow form
- live run detail via SSE
- approvals queue with approve/reject
- artifact explorer
- search/filter for projects, runs, approvals, memory, artifacts, and versions
- version restore from UI
- richer run detail evidence
- frontend build verification
- Python integration/render tests
- Playwright browser E2E baseline
- Docker smoke baseline

## Objective
Turn the current web dashboard into a real `project authoring and pipeline execution surface` for AI-Agent.

V4 should move the product from:
- observing projects and runs

to:
- creating projects
- creating and updating briefs
- triggering pipeline execution from those briefs
- evolving project versions from the web in a controlled way

## Core v4 Theme
`Project Lifecycle From Web`

This means the web app must support:
1. user access
2. project creation
3. brief authoring
4. pipeline execution
5. project evolution by versioned brief

## Required v4 Scope

### 1. Login And Session Baseline
Add a minimal login/session flow.

Expected result:
- login page
- basic authenticated session
- visible active user identity in the UI
- actions such as create project, edit brief, run pipeline, approve, and restore are tied to a user identity

Note:
- full enterprise auth is not required yet
- minimal but real auth/session behavior is enough for v4

### 2. Create Project From Web
Users must be able to create a new project from the dashboard.

Expected result:
- create project form
- project type/stack selection
- project folder creation in the repo/project space
- baseline project metadata created
- baseline `brief/brief.md` generated as part of project creation

### 3. Brief Management
The web must become a real brief authoring surface.

Expected result:
- list available brief files for a project
- create `brief/brief.md`
- create `brief/brief.v2.md`, `brief/brief.v3.md`, `brief/brief.v4.md`, and later versions
- update existing brief files
- markdown editing flow
- save/update action with visible feedback

Important rule:
- the UI must respect the AI-Agent versioning model:
  - `brief/brief.md` -> `v1`
  - `brief/brief.v2.md` -> `v2`
  - `brief/brief.vN.md` -> `vN`

### 4. Run Pipeline From Brief
Users must be able to launch AI-Agent pipeline execution from the web against a selected brief.

Expected result:
- choose project
- choose brief file
- choose config/runtime mode where appropriate
- click run
- pipeline is executed against that brief
- resulting project state is promoted into `final/` only when the brief target is satisfied

### 5. Brief-Driven Project Evolution Flow
The web must make project evolution understandable.

Expected result:
- project detail shows:
  - active version
  - available briefs
  - which brief produced which version
  - run history associated with those briefs
- user can clearly follow:
  - create project
  - create `brief/brief.md`
  - run `v1`
- create `brief/brief.v2.md`
- run `v2`
- continue to newer versions

### 5a. Brief Diff And Version Compare
The web should start making version evolution visually understandable.

Expected result:
- compare one brief version against another
- show brief-to-brief change summary
- show which version is currently active
- help operators understand what changed before running or restoring

This does not need to become a full enterprise diff platform yet, but it should make brief evolution much clearer than plain file listing.

### 6. Stronger Real Runtime Integration
Continue the earlier direction toward real backend/runtime connectivity.

Expected result:
- reduce seeded/fallback dependency where possible
- project list/detail, versions, memory, artifacts, and runs should prefer real backend data
- web should behave more like the true control plane of AI-Agent, not a presentation shell

### 6a. Run Queue And Execution Control Basics
Because multiple users and multiple projects are part of the product direction, v4 should begin exposing basic run queue behavior.

Expected result:
- visible queued vs running vs completed state
- basic retry action for failed runs
- basic cancel action for queued or running runs when feasible
- clearer operator visibility into execution ordering

This should stay lightweight in v4, but the control plane should stop feeling like a single-fire demo launcher.

### 7. Real Pipeline Evidence In Run Detail
Run detail should continue to mature.

Expected result:
- show which brief triggered the run
- show project target
- show runtime mode
- show validation evidence
- show artifact evidence
- show version promotion outcome when available

### 8. Test Coverage For v4 Features
Add test coverage that proves the new product flow works.

Required coverage:
- login/session baseline tests
- create project flow tests
- brief create/update tests
- pipeline launch from selected brief tests
- versioned brief/project flow tests
- control-plane API tests for project and brief operations

### 9. Audit Trail Basics
The web should begin showing who did what.

Expected result:
- who created a project
- who created or updated a brief
- who launched a run
- who approved or restored a version
- visible timestamps for important actions

This should create a usable baseline for operator accountability and future governance.

### 10. Stronger Visual Design And Product Feel
V4 should improve the design quality of the web product, not just add more forms.

Expected result:
- more polished visual hierarchy
- better visual rhythm across overview, projects, runs, artifacts, and brief authoring surfaces
- more distinctive and attractive dashboard styling
- clearer interaction feedback for create/edit/run/restore actions
- maintain responsive behavior on desktop and mobile

Design direction:
- colorful but controlled
- information-dense but elegant
- less placeholder feel
- more product-grade control-plane feel
- avoid flat/basic admin UI patterns

## Suggested UX Flow
The ideal v4 operator flow should be:

1. login
2. create project
3. generate or write `brief/brief.md`
4. run pipeline
5. inspect `final/`
6. create `brief/brief.v2.md`
7. edit/update requirements
8. run pipeline again
9. inspect new version state
10. restore older version if needed
11. inspect audit trail and brief diff before the next evolution step

## Constraints
- keep the existing `ai-agent` core as the brain
- CLI must remain usable alongside the web
- web and control plane are adapters, not replacements for orchestrator logic
- keep `final/` as the active project folder
- one brief version must map to one project version target
- do not allow the UI to bypass the core version progression rule

## Out Of Scope For v4
- full enterprise RBAC
- billing
- organization-wide workspace administration
- Slack/email/mobile notification ecosystem
- visual workflow builder
- distributed worker cluster orchestration

These can wait because v4 should stay centered on project lifecycle and brief-driven execution, not become a full enterprise platform all at once.

## Acceptance Criteria
- `brief.v4.md` maps to project snapshot `v4`
- users can login and operate with a visible session identity
- users can create a project from the web
- users can create and update brief markdown files from the web
- users can run pipeline execution from a selected brief
- project detail clearly reflects brief-driven version evolution
- users can inspect brief/version differences at a useful baseline level
- users can see a basic audit trail for project and run actions
- users can see clearer run queue/execution control states
- the design is noticeably more polished and product-grade than the current v3 baseline
- `npm run build` passes
- `npm run test:e2e` passes
- Python web/control-plane tests pass
- Docker smoke test passes
