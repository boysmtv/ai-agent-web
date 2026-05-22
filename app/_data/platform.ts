export type NavItem = {
  href: string;
  label: string;
  badge?: string;
  section?: string;
};

export type ProjectRecord = {
  id: string;
  slug?: string;
  name: string;
  workspace?: string;
  category: string;
  owner: string;
  reviewer?: string;
  status: string;
  readinessState?: string;
  version: string;
  summary: string;
  memorySignals: string[];
  path?: string;
  briefRoot?: string;
  finalRoot?: string;
  artifactCount?: number;
  stackId?: string;
  stackLabel?: string;
  targetPlatform?: string;
  primaryGoal?: string;
  expectedArtifact?: string;
  discussionOnly?: boolean;
  pipelineRequired?: boolean;
  capabilities?: string[];
  initialBriefSummary?: string;
  briefCount?: number;
  createdAt?: string;
};

export type RunRecord = {
  id: string;
  name: string;
  workflow: string;
  phase: string;
  risk: string;
  status: string;
  startedAt: string;
  owner: string;
  projectId?: string;
  runnerMode?: string;
  projectDir?: string;
  problemFile?: string;
  configFile?: string;
  queuePosition?: number;
};

export type ApprovalRecord = {
  id: string;
  approvalType?: string;
  title: string;
  reason: string;
  policy: string;
  requestedBy: string;
  projectId?: string;
  briefName?: string;
  targetVersion?: string;
  changeSummary?: string;
  testingStatus?: string;
  projectName?: string;
  projectSummary?: string;
  projectPath?: string;
  briefRoot?: string;
  briefStatus?: string;
  briefExcerpt?: string;
  briefPath?: string;
  briefContent?: string;
  briefDiff?: {
    from: string;
    to: string;
    summary: {
      additions: number;
      removals: number;
      changed: number;
    };
    diff: string[];
  } | null;
  activeProjectVersion?: string;
  relatedArtifacts?: {
    id: string;
    name: string;
    path: string;
    kind: string;
  }[];
  versionState?: string;
  versionSummary?: string;
  reviewChecklist?: string[];
  status: string;
};

export type MemoryRecord = {
  title: string;
  scope: string;
  detail: string;
  tags: string[];
};

export type VersionRecord = {
  projectId?: string;
  version: string;
  project: string;
  source: string;
  summary: string;
  state: string;
  completionStatus?: string;
  createdAt?: string;
  snapshotObjectKey?: string;
  snapshotObjectUri?: string;
  storageStatus?: string;
};

export type ArtifactRecord = {
  id: string;
  name: string;
  path: string;
  projectId: string;
  project: string;
  kind: string;
  source: string;
  objectKey?: string;
  objectUri?: string;
  storageStatus?: string;
};

export type WorkspaceMember = {
  name: string;
  role: string;
  presence: string;
};

export const navItems: NavItem[] = [
  { href: "/", label: "Dashboard", section: "Control Plane" },
  { href: "/workspace", label: "Workspace", section: "Control Plane" },
  { href: "/account", label: "Account", section: "Control Plane" },
  { href: "/projects", label: "Projects", badge: "3", section: "Delivery" },
  { href: "/runs", label: "Runs", badge: "3", section: "Delivery" },
  { href: "/artifacts", label: "Artifacts", section: "Evidence" },
  { href: "/approvals", label: "Approvals", badge: "2", section: "Evidence" },
  { href: "/memory", label: "Memory", section: "Context" },
  { href: "/versions", label: "Versions", section: "Context" },
  { href: "/settings", label: "Settings", section: "Governance" },
];

export const heroStats = [
  { label: "Active Workspaces", value: "1", detail: "One shared engineering runtime with Docker-backed control-plane services." },
  { label: "Tracked Projects", value: "3", detail: "Android, backend, and web platforms are the only active project baselines tracked by AI-Agent." },
  { label: "Workflow Runs", value: "3", detail: "Only current relevant runs and promoted project histories stay visible." },
  { label: "Artifacts", value: "20+", detail: "Briefs, manifests, memory documents, and version evidence grouped by project." },
];

export const projects: ProjectRecord[] = [
  {
    id: "android-banking-apps",
    name: "Android Banking Apps",
    category: "Android App",
    owner: "Mobile Studio",
    status: "Stable",
    version: "v1",
    summary: "Android banking baseline imported into AI-Agent tracking with a bootstrapped v1 snapshot.",
    memorySignals: ["project manifest", "change log"],
    path: "project/android/banking-apps",
    briefRoot: "project/android/banking-apps/brief",
    finalRoot: "project/android/banking-apps/final",
  },
  {
    id: "backend-banking-apps",
    name: "Backend Banking Apps",
    category: "Backend Platform",
    owner: "Platform Team",
    status: "Stable",
    version: "v1",
    summary: "Backend banking services baseline imported into AI-Agent tracking with a bootstrapped v1 snapshot.",
    memorySignals: ["project manifest", "change log"],
    path: "project/backend/banking-apps",
    briefRoot: "project/backend/banking-apps/brief",
    finalRoot: "project/backend/banking-apps/final",
  },
  {
    id: "ai-agent-web",
    name: "AI-Agent Web Frontend",
    category: "Web Platform",
    owner: "Product Studio",
    status: "Build Verified",
    version: "v17",
    summary: "Docker-backed control plane with Postgres metadata, MinIO mirrors, and a light operator dashboard.",
    memorySignals: ["brief.v17", "object storage", "pgvector index"],
    path: "project/web/ai-agent-web",
    briefRoot: "project/web/ai-agent-web/brief",
    finalRoot: "project/web/ai-agent-web/final",
  },
];

export const runs: RunRecord[] = [
  {
    id: "run-web-v17",
    name: "AI-Agent web frontend v17",
    workflow: "feature_generation",
    phase: "Ui Review",
    risk: "Low",
    status: "Completed",
    startedAt: "09:10",
    owner: "Product Studio",
  },
  {
    id: "run-backend-v1",
    name: "Backend Banking Apps bootstrap",
    workflow: "baseline_registration",
    phase: "Snapshot Ready",
    risk: "Low",
    status: "Completed",
    startedAt: "07:48",
    owner: "Platform Team",
  },
  {
    id: "run-android-v1",
    name: "Android Banking Apps bootstrap",
    workflow: "feature_generation",
    phase: "Snapshot Ready",
    risk: "Low",
    status: "Completed",
    startedAt: "06:15",
    owner: "Mobile Studio",
  },
];

export const approvals: ApprovalRecord[] = [
  {
    id: "appr-1",
    title: "AI-Agent Web v17 review",
    reason: "Final sidebar and loading review before the next brief is promoted.",
    policy: "Reviewer + Owner",
    requestedBy: "Product Studio",
    status: "Waiting",
  },
];

export const memoryCards: MemoryRecord[] = [
  {
    title: "Project Manifest",
    scope: "Project",
    detail: "Defines stack, baseline source, package identity, and current active version.",
    tags: ["manifest", "stack", "baseline"],
  },
  {
    title: "Feature Catalog",
    scope: "Project",
    detail: "Tracks implemented capabilities so enhancement requests target the right area first.",
    tags: ["features", "enhancement", "scope"],
  },
  {
    title: "Flow Map",
    scope: "Project",
    detail: "Maps commands, pages, APIs, and related functions for change impact analysis.",
    tags: ["flow", "symbol", "impact"],
  },
  {
    title: "Change Log",
    scope: "Versioned",
    detail: "Stores what changed, which files moved, and which brief/version produced the delta.",
    tags: ["history", "brief", "snapshot"],
  },
];

export const versions: VersionRecord[] = [
  {
    version: "v1",
    projectId: "android-banking-apps",
    project: "Android Banking Apps",
    source: "brief.md",
    summary: "Imported Android baseline snapshot tracked by AI-Agent.",
    state: "Stable",
    completionStatus: "completed",
  },
  {
    version: "v1",
    projectId: "backend-banking-apps",
    project: "Backend Banking Apps",
    source: "brief.md",
    summary: "Imported backend baseline snapshot tracked by AI-Agent.",
    state: "Stable",
    completionStatus: "completed",
  },
  {
    version: "v17",
    projectId: "ai-agent-web",
    project: "AI-Agent Web Frontend",
    source: "brief.v17.md",
    summary: "Performance and operational scale baseline with Redis-backed read caching, lighter read paths, and broader list pagination.",
    state: "Active",
    completionStatus: "completed",
  },
];

export const timeline = [
  { time: "09:10", event: "AI-Agent Web v17 review baseline refreshed for Docker review." },
  { time: "09:14", event: "Android Banking Apps imported into the tracked project registry." },
  { time: "09:18", event: "Backend Banking Apps imported into the tracked project registry." },
  { time: "09:21", event: "CLI challenge baselines were intentionally cleared so future CLI projects can be recreated from the web." },
];

export const artifactFeed = [
  "brief.v17.md",
  "project_manifest.json",
  "feature_catalog.json",
  "flow_map.json",
  "version_manifest.json"
];

export const artifacts: ArtifactRecord[] = [
  {
    id: "artifact-ai-agent-brief",
    name: "brief.v17.md",
    path: "project/web/ai-agent-web/brief/brief.v17.md",
    projectId: "ai-agent-web",
    project: "AI-Agent Web Frontend",
    kind: "brief",
    source: "project",
  },
  {
    id: "artifact-ai-agent-manifest",
    name: "project_manifest.json",
    path: "project/web/ai-agent-web/.ai-agent/memory/project_manifest.json",
    projectId: "ai-agent-web",
    project: "AI-Agent Web Frontend",
    kind: "memory",
    source: ".ai-agent",
  },
  {
    id: "artifact-backend-version",
    name: "version_manifest.json",
    path: "project/backend/banking-apps/.ai-agent/version_manifest.json",
    projectId: "backend-banking-apps",
    project: "Backend Banking Apps",
    kind: "version",
    source: ".ai-agent",
  },
];

export const searchScopes = ["Symbol search", "Workflow history", "Architecture decisions", "Semantic project memory"];
