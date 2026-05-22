# AI-Agent Web Brief v7

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version today: `v6`
- Target version after this brief: `v7`

## Objective
Strengthen the web control plane into a more collaborative and governed delivery surface.

`v7` should make it clearer who can do what, which brief is allowed to run, and what important activity needs human attention next.

## Core v7 Theme
`Collaboration, Governance, And Controlled Delivery`

## Required v7 Scope

### 1. Lightweight RBAC
Add lightweight role-aware behavior for:
- `Owner`
- `Admin`
- `Reviewer`
- `Developer`
- `Observer`

The control plane must enforce role checks for:
- create project
- create/update brief
- publish brief
- run pipeline
- approve/reject
- restore version

### 2. Draft / Publish Brief Lifecycle
Briefs must no longer be treated as immediately executable by default.

Expected lifecycle:
- `draft`
- `published`
- `executed`
- `superseded`

Required behavior:
- newly created or edited briefs become `draft`
- only `published` briefs can be executed from the web
- after a successful run, the brief can be shown as `executed`
- previous published briefs can become `superseded`

### 3. Activity Inbox
Operators need a central place to see what needs attention.

Expected result:
- a control-plane notification or activity inbox
- items for:
  - approval pending
  - run failed
  - run completed
  - brief published
  - version restored

### 4. All Governance Metadata Saved In DB
The v7 governance surfaces must be persisted in the metadata DB story, not just derived in memory.

Expected result:
- brief lifecycle metadata saved in DB
- permissions / assignment metadata saved in DB
- activity inbox records saved in DB
- audit trail and run actions continue to be stored in DB

### 5. UI Surfaces For Governance
Update the web so operators can actually use the new model.

Expected result:
- brief studio shows brief lifecycle state
- brief studio allows publish action
- dashboard shows activity/inbox information
- settings or project detail shows role / permission posture

## Constraints
- keep `brief/` as the source location for markdown brief files
- keep `final/` as the active promoted project folder
- project content stays on disk
- governance metadata must still be mirrored or stored in DB
- do not regress v6 runtime sync and health visibility

## Acceptance Criteria
- v7 introduces working RBAC checks
- only published briefs can be run
- activity inbox exists and is informative
- all new governance metadata is stored in the DB metadata layer
- tests cover role behavior, brief lifecycle, and inbox visibility
