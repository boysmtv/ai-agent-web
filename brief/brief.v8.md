# AI-Agent Web Brief v8

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v7`
- Target version after this brief: `v8`

## Objective
Elevate the AI-Agent web surface from a capable operator dashboard into a more distinctive, colorful, and dynamic product experience.

`v8` should not replace the runtime brain or governance model. It should make the existing system easier to read, more expressive in motion and status, and more attractive as an AI engineering control plane.

## Core v8 Theme
`Design System Uplift, Dynamic Operator Surfaces, And Product-Grade Runtime UX`

## Required v8 Scope

### 1. Richer Design Tokens
Adopt a stronger visual system for:
- semantic status colors
- shadows
- emphasis surfaces
- command/search surfaces
- badges and pills
- card density and hierarchy

Expected result:
- the UI uses clearer success/warning/error/running colors
- cards feel more product-grade than placeholder admin shells
- spacing, contrast, and emphasis feel intentional

### 2. Better Global Shell
Upgrade the app shell so it feels like a serious runtime product.

Expected result:
- stronger sidebar treatment
- better top command/search surface
- more useful quick-action context in the header
- more polished navigation states

### 3. Dynamic Dashboard Presentation
The dashboard should more clearly communicate:
- what is running now
- what is blocked
- what needs approval
- what changed recently

Expected result:
- more expressive metric cards
- stronger activity/inbox styling
- clearer runtime sync posture
- more visual execution pulse

### 4. Stronger Page-Level Visual Language
Upgrade the main operational pages so they share the same product-quality style.

Priority surfaces:
- projects
- runs
- approvals
- versions
- artifacts
- project detail
- run detail

Expected result:
- search and filter surfaces feel unified
- cards, rows, and action buttons feel consistent
- status chips use semantic colors

### 5. Run Detail Maturity
Run detail should feel more alive and easier to inspect.

Expected result:
- more visual execution step or phase treatment
- richer validation and event sections
- clearer artifact presentation
- better log viewing surface

### 6. Preserve Existing Runtime Behavior
This brief is a design and product-surface uplift, not a rewrite.

Required behavior:
- keep brief lifecycle
- keep RBAC behavior
- keep DB metadata storage
- keep project files on disk
- keep Docker-oriented runtime direction
- do not regress current tests or route coverage

## Constraints
- keep `brief/` as the source location for markdown brief files
- keep `final/` as the active promoted project folder
- all version, run, and governance metadata must remain stored in the metadata DB layer
- do not remove existing control-plane functionality to achieve the visual uplift

## Acceptance Criteria
- v8 introduces a visibly stronger and more colorful design system
- app shell, dashboard, and core operational pages are noticeably more polished
- status surfaces are more expressive and semantically colored
- run detail is easier to inspect visually
- current API, web, and integration tests still pass
