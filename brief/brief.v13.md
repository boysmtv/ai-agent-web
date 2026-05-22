Execution directive: generate mode. Execute implementation pipeline and not validate-only review.

# AI-Agent Web Brief v13

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v12`
- Target version after this brief: `v13`

## Core Theme
`Structured Data Foundation, Auth Management, And Governance Baseline`

## Stack Direction
- This remains the same `web-nextjs` project and must continue the existing `Next.js + TypeScript + Tailwind CSS` frontend baseline.
- Keep the layered runtime direction already established:
  - `Next.js` frontend
  - `FastAPI` control plane
  - `Postgres` metadata
  - `MinIO/object storage`
- Do not reinterpret this brief as a standalone database template or a new non-web product category.

## Objective
Turn the existing AI-Agent web platform into a more structured product system before the AI pipeline runs.

`v13` should focus on Postgres-backed metadata discipline inside the current web platform, account management, brief lifecycle structure, approval foundation, and project creation foundations.

## Required Scope

### 1. Stronger Database Modeling
- move important operational state away from loose file or JSON-first handling
- use a more normalized PostgreSQL model for:
  - users
  - roles
  - sessions
  - projects
  - briefs
  - brief status
  - approvals
  - runs
  - versions
  - artifacts
  - test results
- add Redis as a supporting runtime layer for session caching, queue support, and realtime fanout where it helps
- keep Postgres as the source of truth for structured metadata
- keep the architecture Dockerized around `Postgres + Redis + service/schema separation`, not a simulated multi-node database cluster yet
- avoid long free-form strings as the main source of truth where structured columns make more sense
- use relations and indexes that fit the current control-plane flows

### 2. Final Role Model
- the web should standardize on these roles only:
  - `Owner`
  - `Admin`
  - `Reviewer`
  - `Developer`
- remove drift toward other role labels in the normal management flow

### 3. Account Management Page
- add a simple account management surface
- show current operator account information
- show role and session information from the database
- allow basic account state inspection for the current platform user
- keep it aligned with the existing runtime/project model

### 4. Approval Foundation
- make approvals easier to inspect and act on
- approval list should have:
  - status
  - requester
  - related project
  - related brief/version
  - clear action buttons
- approval detail should show what is being reviewed before a decision is made
- approval should be modeled as applying to all major governance actions:
  - publish brief
  - run pipeline
  - promote version
  - restore version if policy requires it

### 5. Project Management Hierarchy Before Pipeline Execution
- make the hierarchy clearer before AI-Agent runs a pipeline
- expected hierarchy:
  - workspace
  - project
  - brief
  - approval
  - run
  - version
  - artifact
- the web should make this flow easier to understand

### 6. Immutable Completed Briefs
- once a brief version has been completed, promoted, or executed, it should not remain editable in the web UI
- only drafts should be editable
- completed brief records should still be viewable

### 7. Sequential Brief Versioning
- when creating a new brief, the proposed version should continue from the current project version
- do not allow random or out-of-order brief version creation from the normal UI flow

### 8. Formal Brief Status
- add clearer brief status handling such as:
  - `draft`
  - `ready_for_review`
  - `approved`
  - `published`
  - `executed`
  - `superseded`
- show these statuses in the web product clearly

### 9. Create Project As A Dedicated Page
- create project should have its own page and not rely on inline creation as the main flow
- the form should be more complete and more useful for AI-Agent
- collect the information needed so the product being created is more directed

### 10. Stack And Category Alignment
- stack and category options should reflect what AI-Agent can currently support
- also allow manual input for new or unknown stack/category cases
- keep a path for remembering new stack/category patterns that appear through usage

## Constraints
- do not break the current `brief/` and `final/` folder discipline
- keep Docker review flow working
- keep login-first behavior
- do not regress current project grouping and detail views

## Acceptance Criteria
- core metadata feels more structured in Postgres, with Redis only as a supporting speed layer
- the role model is clearly limited to `Owner`, `Admin`, `Reviewer`, and `Developer`
- account management page exists and reads from DB-backed state
- approval page is more actionable and shows related brief/project context for every governed action type
- completed briefs cannot be edited from the normal web flow
- new briefs follow the next logical project version
- brief statuses are visible and meaningful
- create project is its own stronger page
- stack/category flow reflects current AI-Agent capability plus manual fallback
