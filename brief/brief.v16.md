Execution directive: generate mode. Execute implementation pipeline and not validate-only review.

# AI-Agent Web Brief v16

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v15`
- Target version after this brief: `v16`

## Core Theme
`Realtime Execution, Status Validity, And Runtime Delivery Evidence`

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
Improve runtime trust by making execution more observable, more real-time, and more project-type aware.

## Required Scope

### 1. Realtime Status And Logs
- when creating a project or running AI-Agent, the web should show realtime status and logs
- use a clearer live execution model for:
  - queued
  - running
  - waiting approval
  - failed
  - completed

### 2. Valid Testing Status
- show what testing has been run and what the result is
- do not leave testing state vague
- testing status should become part of the normal delivery evidence

### 3. Project-Type Delivery Evidence
- web projects:
  - show Docker URL if running
- android projects:
  - show built APK and download path
- backend projects:
  - show running status and exposed ports
- cli and other projects:
  - show downloadable output and/or expected run bundle

### 4. Better Run Layout
- improve spacing between run control and phase ladder
- make the execution view easier to scan while live updates are happening

### 5. Project Structure And Code View
- for stable projects, allow the web to inspect the project structure and read code files
- start with a read-only tree and file view
- keep this intentionally read-only and do not turn it into an editor in this version

## Constraints
- keep runtime evidence tied to project type
- do not overclaim execution state if no runtime proof exists

## Acceptance Criteria
- live execution feels clearer
- testing status is always visible when relevant
- each supported project type exposes the right kind of output evidence
- stable projects can be inspected structurally from the web
