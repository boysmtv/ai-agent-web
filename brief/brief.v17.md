Execution directive: generate mode. Execute implementation pipeline and not validate-only review.

# AI-Agent Web Brief v17

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v16`
- Target version after this brief: `v17`

## Core Theme
`Performance, Caching, And Operational Scale`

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
Make the platform feel lighter and more scalable as project and version volume grows.

## Required Scope

### 1. Performance Review
- identify why the web feels heavy even with a small number of projects
- reduce unnecessary query weight, payload size, and rendering cost

### 2. Redis Integration
- evaluate and introduce Redis where it helps:
  - session caching
  - read caching
  - realtime fanout
  - queue support
- do not use Redis as a replacement for structured Postgres metadata
- keep the persistence model centered on Dockerized `Postgres + Redis` with domain/schema separation, not a simulated multi-node database cluster

### 3. Better Query And Read Models
- improve read paths for dashboard, approvals, projects, versions, and runs
- keep operator-facing queries efficient and explicit

### 4. Pagination And Filtering Expansion
- ensure long lists do not become too tall or too noisy
- add pagination where data sets can grow:
  - versions
  - approvals
  - runs
  - artifacts

### 5. Clearer Account And Project Management Surfaces
- keep hierarchy understandable even as more users and projects appear
- make management pages feel more deliberate and less crowded

## Constraints
- preserve correctness of structured DB state
- do not turn Redis into the primary source of truth

## Acceptance Criteria
- web feels lighter under normal usage
- Redis improves targeted runtime behavior where it actually helps
- long lists are manageable
- management surfaces remain usable as project history grows
