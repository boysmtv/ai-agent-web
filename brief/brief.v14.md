Execution directive: generate mode. Execute implementation pipeline and not validate-only review.

# AI-Agent Web Brief v14

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v13`
- Target version after this brief: `v14`

## Core Theme
`Approval Intelligence, Brief Governance, And Version Discipline`

## Stack Direction
- This remains the same `web-nextjs` product line and must continue the existing `Next.js + TypeScript + Tailwind CSS` frontend baseline.
- Keep the layered runtime direction already established:
  - `Next.js` frontend
  - `FastAPI` control plane
  - `Postgres` metadata
  - `Redis` support layer
  - `MinIO/object storage`
- Do not reinterpret this brief as a new backend-only, database-only, or non-web stack.

## Objective
Make the lifecycle between brief, approval, run, and version much more reviewable and controlled.

## Required Scope

### 1. Approval Detail Surface
- each approval should have its own detailed page or panel
- show:
  - approval type
  - what brief is changing
  - current version vs proposed version
  - summary of expected impact
  - linked project
  - linked artifacts or evidence if available
- cover all major approval types:
  - publish brief
  - run pipeline
  - promote version
  - restore version if policy requires it

### 2. Brief Diff Review
- before approval or execution, the reviewer should be able to compare the previous brief with the proposed new brief
- the diff should be readable and operator-friendly

### 3. Version Gate Rules
- version promotion must be stricter and reflect actual lifecycle state
- do not promote a version unless:
  - brief is in the correct status
  - approval requirements are satisfied
  - run evidence exists
  - testing status exists

### 4. Detailed Version Pages
- versions should not only show summary rows
- each version should have a detail page with:
  - version metadata
  - related brief
  - approval history
  - run history
  - artifacts
  - testing status

### 5. Version Pagination And Filtering
- if versions become many, the list must stay manageable
- add better filtering and pagination for version history

### 6. Better Download And Review Actions
- buttons like `Download snapshot` should be clearer and feel more deliberate
- improve the wording and layout of these actions

## Constraints
- keep version mapping tied to brief versioning rules
- do not reintroduce editable completed briefs
- keep data and review flow centered on project lineage

## Acceptance Criteria
- approvals can be reviewed in detail
- reviewers can see what will change before approving any governed action
- versions have detail pages
- version list supports richer filtering and pagination
- promotion rules feel stricter and more trustworthy
