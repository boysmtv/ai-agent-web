Execution directive: generate mode. Execute implementation pipeline and not validate-only review.

# AI-Agent Web Brief v15

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v14`
- Target version after this brief: `v15`

## Core Theme
`Project Creation Intelligence, Stack Taxonomy, And Product Intake`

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
Make project creation strong enough that AI-Agent receives a clear product definition before pipeline execution starts.

## Required Scope

### 1. Rich Project Creation Form
- create project should become a stronger intake flow
- include fields such as:
  - project name
  - slug
  - workspace
  - category
  - stack
  - target platform
  - primary goal
  - what AI-Agent should do
  - initial brief summary
  - owner / reviewer
  - expected runtime artifact
- for role assignment, stay within:
  - `Owner`
  - `Admin`
  - `Reviewer`
  - `Developer`

### 2. Naming Guidance
- enforce better naming guidance so project file/folder naming stays clean and consistent
- generated slugs should be safe and predictable

### 3. Stack Catalog
- reflect the stacks AI-Agent currently knows
- allow manual stack entry for new cases
- preserve an `Other` option
- keep a path for remembering new stack requests in the platform’s memory or catalog layer
- align the default stack choices with the real AI-Agent capability surface first, then allow manual extension

### 4. Category And Capability Taxonomy
- categories and delivery capabilities should be more explicit and reusable
- examples:
  - web
  - backend
  - android
  - cli
  - architecture
  - discussion-only
- capability examples:
  - build new app
  - enhancement
  - bug fix
  - refactor
  - testing
  - documentation
  - consultation / discussion
- `Other` should be treated as a valid discussion-only or consulting-first project type when no delivery pipeline is required

### 5. Project Management Surface
- create a stronger management surface for projects
- make it easier to inspect project purpose, stack, owner, version lineage, and readiness state

## Constraints
- align with the current AI-Agent capability surface
- do not hardcode impossible or unsupported stack options without an explicit `Other` path

## Acceptance Criteria
- project creation feels like a real intake flow
- naming is more stable
- stack and category selection reflect the current AI-Agent product scope
- `Other` projects are supported without forcing a delivery pipeline
- project management view is more useful before the first run happens
