# BRIEF v1 — AI-Agent Runtime Core Baseline

## Product
- Name: `AI-Agent`
- Positioning: `AI Engineering Runtime`
- Baseline form: `CLI-first engineering orchestration runtime`
- Primary interface in v1: `CLI`, config files, local project workspace

## What v1 Already Has
AI-Agent pada baseline v1 sudah berupa runtime engineering yang bisa menjalankan alur software delivery dari brief sampai hasil implementasi, validasi, review, dan project evolution.

Kemampuan inti yang sudah ada pada baseline v1:
- workflow engine berbasis `YAML`
- phase-based orchestration
- `DAG-aware scheduling`
- `state machine`
- `policy engine`
- `artifact lineage`
- `event stream`
- `project memory`
- `project versioning / snapshots`
- code generation
- test generation
- validation, review, dan security pass

## v1 Core Capabilities
- memahami brief dan problem statement
- memilih stack/template yang sesuai
- membuat scaffold project
- menghasilkan dan memperbarui source code
- menghasilkan dan memperbarui test
- menjalankan validation, review, dan security checks
- menyimpan memory per project
- menyimpan snapshot versi project
- membantu enhancement, bug fix, dan project evolution dari baseline yang sudah ada

## v1 Workflow Model
- workflow didefinisikan secara `declarative`
- execution berjalan per phase
- beberapa phase sudah dapat berjalan paralel
- ada approval/policy boundary
- ada retry/review loop

Contoh phase baseline:
- `discovery`
- `product_planning`
- `planner`
- `database_design`
- `api_contract`
- `coder`
- `tester`
- `security`
- `reviewer`
- `release`

## v1 Memory Model
Memory baseline v1 berfokus pada `per project`, mencakup:
- `project_manifest`
- `feature_catalog`
- `flow_map`
- `symbol_index`
- `architecture_map`
- `change_log`
- `version_manifest`

## v1 Versioning Model
- `final/` tetap satu folder aktif
- snapshot versi disimpan di `.ai-agent/snapshots`
- rollback ke versi sebelumnya dimungkinkan
- `brief/brief.md`, `brief/brief.v2.md`, dan seterusnya dipetakan ke versi project

## v1 Execution Model
- runtime utama berjalan dari `CLI`
- AI dapat menjalankan command, memodifikasi filesystem, dan menjalankan test sesuai policy/approval boundary
- deployment otomatis `tidak` dilakukan
- Docker sudah relevan sebagai target runtime/infrastructure support, tetapi v1 belum menjadi full web product layer

## v1 LLM Strategy
- jalur utama memakai `OpenAI-compatible provider`
- provider abstraction sudah ada
- local model support masih arah pengembangan, bukan baseline utama

## What v1 Is Not
Bagian berikut bukan baseline v1:
- web dashboard product layer
- control plane API untuk operator web
- browser-based approval action
- run detail UI dengan live status/log tail
- Playwright browser E2E tests
- Docker full-stack smoke test

Bagian-bagian tersebut menjadi ruang kerja `v2`.

## v1 Goal
V1 harus dipahami sebagai `engineering runtime backend + CLI system` yang sudah kuat untuk:
- membuat aplikasi baru
- memperbaiki aplikasi
- menambahkan enhancement
- menjaga traceability perubahan project

Tetapi belum menjadi web platform product layer.
