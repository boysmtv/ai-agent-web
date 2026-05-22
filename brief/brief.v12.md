# AI-Agent Web Brief v12

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v11`
- Target version after this brief: `v12`

## Stack Direction
- This remains the same `web-nextjs` project and must continue the existing `Next.js + TypeScript + Tailwind CSS` frontend baseline.
- Keep the existing layered runtime direction:
  - `Next.js` frontend
  - `FastAPI` control plane
  - `Postgres` metadata
  - `MinIO/object storage`
  - Docker-first stack for review
- Do not reinterpret this brief as a new template or a different product category.

## Objective
Make the web feel more coherent, lighter to use, and easier to understand.

`v12` should focus on operator experience and information architecture, while also tightening the Docker execution direction so the product feels closer to a true containerized AI engineering platform.

## Core v12 Theme
`Auth-First, Project-First, And Simpler Operator UX`

## Required v12 Scope

### 1. Login Must Be The First Entry Surface
The first page a user sees should be login, not the dashboard.

Expected result:
- unauthenticated users are routed to `/login`
- authenticated users can reach the dashboard and operator pages
- login becomes visually cleaner, simpler, and more attractive
- login should feel lightweight and premium, not text-heavy

### 2. In-Page Loading Instead Of Full Page Replacement Feeling
Current loading still feels too much like opening a new page.

Expected result:
- keep layout and page chrome stable while data is loading
- show loading states inside panels, cards, lists, tables, and forms
- avoid the feeling of the whole page being replaced
- use polished skeletons, shimmer blocks, inline progress, pending buttons, and section placeholders

### 3. Project-First Grouping Across The Product
The current information architecture still feels too mixed.

Expected result:
- key operational surfaces should group data by project
- runs, briefs, versions, artifacts, memory, and audit should be easier to read in a project-centered way
- keep global overview pages, but make detailed operational reading clearly grouped per project
- reduce cognitive overload from mixed cross-project data

### 4. Better Create Project Flow
Create project should do more than collect a name and category.

Expected result:
- turn create project into a clearer setup flow or wizard
- ask what the user wants AI-Agent to do
- include capability choices such as:
  - build new app
  - enhancement
  - bug fix
  - refactor
  - documentation
  - testing
  - architecture improvement
  - version evolution from an existing brief
- keep the output compatible with the existing project and brief lifecycle model

### 5. Simpler Light Sidebar
The sidebar should be calmer and more aligned with the main dashboard style.

Expected result:
- remove the dark visual bias
- make navigation simpler and easier to scan
- use a lighter dashboard-aligned theme
- reduce decorative heaviness
- keep sections understandable without feeling like an admin template

### 6. Clearer AI-Agent Container Direction
The platform stack is containerized, but AI-Agent execution itself is not yet fully container-first.

Expected result:
- make the product honest and visible about what is containerized
- improve the path toward AI-Agent execution in Docker
- if full worker orchestration is still incomplete, the UI and runtime model should represent that clearly
- Docker review should remain a first-class path for promoted versions

### 7. Tighten Buttons And Search UX
Buttons and search surfaces still feel uneven.

Expected result:
- distinguish primary, secondary, neutral, and destructive actions more clearly
- improve search clarity and scope where needed
- reduce noisy or ambiguous controls
- make action surfaces feel more deliberate and trustworthy

## Constraints
- keep `brief/` as the source location for versioned brief files
- keep `final/` as the single active promoted project folder
- keep the same core `ai-agent` runtime and CLI evolution path
- do not regress existing DB-backed session and role flow
- do not regress existing Docker stack direction
- do not regress build stability, integration coverage, or runtime metadata consistency

## Acceptance Criteria
- the first unauthenticated experience is the login page
- login is cleaner and more visually focused
- loading feels in-page and smoother, not like full page replacement
- data is easier to read because detailed surfaces are grouped by project
- create project more clearly captures what AI-Agent should do
- sidebar becomes lighter, simpler, and better aligned with the dashboard
- Docker/container execution direction is clearer and more reviewable
- buttons and search feel more consistent and usable
