# AI-Agent Web Brief v9

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v8`
- Target version after this brief: `v9`

## Objective
Turn the current AI-Agent web into a more real multi-user control plane with database-backed identity, stricter role-aware access, and a stronger navigation experience.

`v9` should make the platform feel less like a demo shell and more like a real product surface that operators can trust for actual project work.

## Core v9 Theme
`Database-Backed Identity, Real Roles, And Stronger Navigation UX`

## Required v9 Scope

### 1. Dedicated Login Experience Backed By Postgres
The login flow must become a real first-class product flow, not just a lightweight session surface.

Expected result:
- a fully separated login page and login journey
- login/session data must come from real persisted database records
- Postgres must be treated as required for this flow, not optional
- operator records, session records, and role records must be stored in Postgres
- the web must read real role and session state from Postgres-backed control-plane data

Required behavior:
- the app must fail clearly when Postgres is unavailable for auth/session flows
- fake or fallback session state must not be used for the v9 login experience
- role-aware routing and permissions must continue to work from persisted DB state

### 2. Sidebar Redesign
The current sidebar should be replaced with a stronger product-grade navigation design.

Expected result:
- cleaner visual hierarchy
- better section grouping
- less template/admin feel
- stronger active state and hover state
- navigation that feels more premium, dynamic, and AI-product specific

Design intent:
- avoid generic admin-dashboard feel
- make the sidebar look more like an AI engineering runtime control plane
- use the richer color/token language introduced in v8, but with a more refined structure
- adopt the cleaner navigation rhythm, section labeling, and menu-row clarity from the local dashboard reference in `brief/assets/free-nextjs-admin-dashboard`
- use the reference as a structural/design cue, not as a wholesale clone

## Constraints
- keep `brief/` as the source location for markdown brief files
- keep `final/` as the active promoted project folder
- all auth/session/role metadata for v9 must be stored in Postgres
- do not downgrade existing run, artifact, version, approval, or memory visibility
- do not regress current governance and DB metadata behavior already delivered in v7/v8

## Acceptance Criteria
- v9 introduces a dedicated login flow that depends on real Postgres-backed data
- role/session state is persisted and read from Postgres, not lightweight fallback session files
- the sidebar is visibly redesigned and feels more premium and less generic
- current route and integration coverage remain green
