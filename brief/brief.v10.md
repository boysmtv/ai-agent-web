# AI-Agent Web Brief v10

## Target
- Baseline: `project/web/ai-agent-web/final`
- Active version before this brief: `v9`
- Target version after this brief: `v10`

## Objective
Upgrade the platform storage model into a production-ready layered architecture so the web, control plane, and `ai-agent` runtime all work against real persistent metadata and durable artifact storage.

`v10` should make storage and memory handling feel deliberate and operationally trustworthy, not just file-backed convenience.

## Core v10 Theme
`Postgres Metadata, Object Storage, And Real Memory Indexing`

## Required v10 Scope

### 1. Final Storage Architecture
Adopt the final storage pattern:
- `Postgres` for metadata
- `Object storage` for snapshots, artifact mirrors, reports, and large evidence
- `Ephemeral workspace filesystem` for in-flight execution

Expected result:
- the control plane exposes the health and sync posture of all three layers
- filesystem remains the working source during execution
- promoted snapshots and tracked artifacts are mirrored into object storage
- metadata about object locations is stored in Postgres-backed records

### 2. Object Storage Integration
The stack must provide real object storage support for local full-stack runs.

Expected result:
- Docker stack includes local object storage service
- control plane writes artifact/snapshot mirrors into object storage
- artifact and version metadata include object-storage references
- the dashboard surfaces object-storage health and sync state

### 3. Memory Index With PostgreSQL pgvector
The platform should begin treating memory retrieval as a real indexed system.

Expected result:
- Docker database stack supports `pgvector`
- control plane maintains a `memory index` built from project memory + briefs
- index entries are stored in Postgres
- a searchable memory API exists for operator-facing retrieval

### 4. No Regression To Existing v9 Capabilities
The following must remain intact:
- dedicated login page
- Postgres-backed role/session flow
- grouped premium sidebar
- brief lifecycle and RBAC
- runs, versions, approvals, artifacts, workspace, and audit surfaces

## Constraints
- keep `brief/` as the source location for versioned brief files
- keep `final/` as the single active promoted project folder
- do not move source project working copies fully into the database
- do not regress current route coverage or integration tests
- keep CLI evolution of the same core `ai-agent` runtime possible

## Acceptance Criteria
- local full stack includes Postgres with `pgvector` and object storage service
- control plane reports database, filesystem, and object storage health
- artifacts and version snapshots expose mirrored object-storage metadata
- memory index is persisted in PostgreSQL and searchable from the API
- web surfaces reflect the new storage posture without breaking current operator flows
