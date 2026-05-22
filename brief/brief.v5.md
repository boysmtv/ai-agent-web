# AI-Agent Web Brief v5

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version today: `v4`
- Target version after this brief: `v5`

## Baseline Already Completed In v4
Do not restate these as unresolved work:
- login and visible session identity
- create project from web
- brief studio for create, update, compare, and run
- project detail with versions, runs, artifacts, and audit trail
- retry/cancel queue controls
- approvals, artifacts, memory, versions, and settings pages
- build, API tests, render tests, E2E browser tests, and Docker smoke baseline

## Objective
Move the product from a single-project control plane into a clearer `workspace operations surface`.

V5 should improve:
- workspace awareness
- project registration/import
- artifact inspection depth
- version comparison clarity

## Core v5 Theme
`Workspace Coordination And Evidence Inspection`

## Required v5 Scope

### 1. Workspace Surface
Add a real workspace page.

Expected result:
- workspace summary
- members/operators overview
- policy/runtime posture overview
- project counts, run counts, queue posture

### 2. Register Existing Project
Users must be able to register/import an existing project path into the control plane.

Expected result:
- form to provide a repo-relative or absolute path
- metadata entry for the imported project
- version manifest compatibility if missing
- project becomes visible in project inventory

### 3. Artifact Detail Preview
Artifact explorer should go deeper than listing files.

Expected result:
- artifact detail route
- preview basic text artifact content
- show source, path, project, and size metadata
- keep evidence readable from the web

### 4. Version Compare Center
Improve snapshot understanding at the versions level.

Expected result:
- choose two versions from the same project
- compare metadata and source brief relationship
- show concise diff summary
- make it easier to understand what changed between promoted versions

### 5. Test Coverage For v5
Add coverage for:
- workspace endpoint and workspace page
- existing project registration
- artifact detail API and UI render
- version compare API and UI

## Constraints
- keep CLI and core ai-agent runtime unchanged as the brain
- keep `final/` as the active project folder
- one brief version still maps to one project version
- `v5` must be complete before `v6`

## Acceptance Criteria
- `brief.v5.md` maps to project snapshot `v5`
- workspace page exists and renders real backend data
- existing projects can be registered/imported from the web
- artifact detail preview exists and works
- version compare exists and works
- tests and build pass again
