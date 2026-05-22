import {
  approvals as fallbackApprovals,
  artifacts as fallbackArtifacts,
  artifactFeed as fallbackArtifactFeed,
  heroStats as fallbackHeroStats,
  memoryCards as fallbackMemoryCards,
  projects as fallbackProjects,
  runs as fallbackRuns,
  searchScopes as fallbackSearchScopes,
  timeline as fallbackTimeline,
  versions as fallbackVersions,
  type ApprovalRecord,
  type ArtifactRecord,
  type MemoryRecord,
  type ProjectRecord,
  type RunRecord,
  type VersionRecord,
  type WorkspaceMember,
} from "../_data/platform";

type HeroStat = {
  label: string;
  value: string;
  detail: string;
};

type PlatformHealth = {
  web: { status: string };
  controlPlane: { status: string };
  database: { status: string; mode: string; lastError?: string };
  cache: {
    status: string;
    configured: boolean;
    available: boolean;
    mode: string;
    url?: string;
    lastPingAt?: string;
    lastError?: string;
  };
  filesystem: { status: string; projectRoot?: string; workspaceRoot?: string };
  objectStorage: {
    status: string;
    available?: boolean;
    bucket?: string;
    root?: string;
    publicBaseUrl?: string;
    lastSyncAt?: string;
    lastError?: string;
  };
  sync: {
    mode: string;
    databaseAvailable: boolean;
    redisAvailable?: boolean;
    filesystemSource: boolean;
    objectStorageAvailable?: boolean;
    lastMetadataSyncAt?: string;
    lastObjectSyncAt?: string;
    lastCachePingAt?: string;
    lastRunObserved?: string;
    state: string;
    detail: string;
  };
};

export type RunnerHealthPayload = {
  status: string;
  defaultMode: string;
  maxActiveRuns: number;
  sandboxImage: string;
  executionTarget: string;
  coreServiceUrl: string;
  activeRuns: string[];
  activeCount: number;
  queuedRuns: string[];
  queuedCount: number;
  workerAlive: boolean;
  activeProjectIds: string[];
  queueDetails: Array<{
    id: string;
    projectId: string;
    name: string;
    status: string;
    queuePosition: number;
    runnerMode: string;
  }>;
  policies: {
    projectMutualExclusion: boolean;
    retryAllowed: boolean;
    cancelAllowed: boolean;
    maxActiveRuns: number;
  };
};

type RuntimeSummary = {
  currentWork: RunRecord[];
  blockedRuns: RunRecord[];
  recentCompletions: RunRecord[];
  pendingApprovals: ApprovalRecord[];
  latestPromotions: VersionRecord[];
  nextActions: string[];
};

type DashboardPayload = {
  heroStats: HeroStat[];
  projects: ProjectRecord[];
  runs: RunRecord[];
  approvals: ApprovalRecord[];
  memoryCards: MemoryRecord[];
  versions: VersionRecord[];
  artifactFeed: string[];
  timeline: { time: string; event: string }[];
  searchScopes: string[];
  runtimeSummary: RuntimeSummary;
  syncStatus: PlatformHealth["sync"];
  platformHealth: PlatformHealth;
  notifications: NotificationRecord[];
};

type ApiProjectResponse = {
  project: ProjectRecord | null;
};

type ApiRunResponse = {
  run: RunRecord | null;
};

type ApiSessionResponse = {
  session: SessionRecord;
};

export type AccountPayload = {
  account: SessionRecord;
  operator: {
    id: string;
    name: string;
    role: string;
    active: boolean;
    lastLoginAt?: string;
  };
  allowedRoles: string[];
  accounts: AccountRecord[];
  ownedProjects: ProjectRecord[];
  pendingApprovals: ApprovalRecord[];
  recentAudit: AuditRecord[];
};

type ApiBriefResponse = {
  brief: BriefRecord | null;
};

export type SessionRecord = {
  userId: string;
  name: string;
  role: string;
  loggedIn: boolean;
  lastUpdatedAt: string;
};

export type AccountRecord = {
  id: string;
  username: string;
  name: string;
  role: string;
  active: boolean;
  lastLoginAt?: string;
};

export type BriefRecord = {
  name: string;
  path: string;
  targetVersion: string;
  status: string;
  updatedAt: string;
  excerpt: string;
  content: string;
  updatedBy: string;
};

export type NotificationRecord = {
  id: string;
  kind: string;
  title: string;
  detail: string;
  projectId: string;
  severity: string;
  createdAt: string;
  status: string;
};

export type AuditRecord = {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  projectId: string;
  summary: string;
  details: Record<string, string | number | boolean | null | undefined>;
};

export type BriefDiffPayload = {
  from: string;
  to: string;
  summary: {
    additions: number;
    removals: number;
    changed: number;
  };
  diff: string[];
};

export type WorkspacePayload = {
  workspace: {
    id: string;
    name: string;
    projectCount: number;
    runCount: number;
    approvalCount: number;
    queue: {
      queued: number;
      running: number;
      completed: number;
      failed: number;
    };
  };
  members: WorkspaceMember[];
  projects: ProjectRecord[];
  policies: string[];
  timeline: { time: string; event: string }[];
  syncStatus: PlatformHealth["sync"];
  platformHealth: PlatformHealth;
};

export type CatalogPayload = {
  stacks: { id: string; label: string; category: string }[];
  categories: string[];
  capabilities: string[];
  targetPlatforms: { id: string; label: string }[];
  roles: string[];
};

export type ProjectIntakeAnalysis = {
  name: string;
  slug: string;
  category: string;
  stackId: string;
  stackLabel: string;
  targetPlatform: string;
  primaryGoal: string;
  expectedArtifact: string;
  discussionOnly: boolean;
  capabilities: string[];
  summary: string;
  analysisSummary: string;
  requirementsAnalysis: Record<string, unknown>;
  openQuestions: string[];
  readyForApproval: boolean;
  intent: string;
  masterBrief: string;
};

export type ArtifactDetailPayload = {
  artifact: ArtifactRecord;
  preview: string;
  size: number;
  downloadUrl?: string;
  storage?: {
    objectKey?: string;
    objectUri?: string;
    status?: string;
  };
};

export type DeliveryEvidenceRecord = {
  id: string;
  projectId: string;
  kind: string;
  title: string;
  status: string;
  summary: string;
  url: string;
  path: string;
  ports: string[];
  downloadUrl: string;
};

export type ProjectStructureNode = {
  name: string;
  path: string;
  type: "directory" | "file";
  children?: ProjectStructureNode[];
};

export type ProjectStructurePayload = {
  projectId: string;
  root: string;
  tree: ProjectStructureNode[];
};

export type ProjectFilePayload = {
  projectId: string;
  path: string;
  relativePath: string;
  content: string;
  size: number;
};

export type ProjectContextPayload = {
  status: string;
  projectDir: string;
  finalProjectRoot: string;
  briefPath: string;
  effectiveStackId: string;
  projectProfile: Record<string, unknown>;
  intelligence: Record<string, unknown>;
  snapshotSummary: {
    projectName: string;
    stackId: string;
    platform: string;
    domain: string;
    features: string[];
    flowNames: string[];
    entrypoints: string[];
    contracts: string[];
    languages: string[];
    frameworkHints: string[];
    documentationTopics: string[];
    nextChecks: string[];
    hotspots: Array<Record<string, unknown>>;
    driftRisks: string[];
    blastRadius: Array<Record<string, unknown>>;
    sourceFingerprintDigest: string;
  };
  context: string;
  persisted: boolean;
};

export type ProjectChangeSummaryPayload = {
  status: string;
  projectDir: string;
  finalProjectRoot: string;
  hasChanges: boolean;
  changeSet: {
    has_changes?: boolean;
    added: string[];
    removed: string[];
    modified: string[];
    changed_files: string[];
    previous_digest: string;
    current_digest: string;
    previous_count: number;
    current_count: number;
    current_fingerprint?: Record<string, unknown>;
  };
  impactAnalysis: {
    changedFileCount: number;
    changedFiles: string[];
    impactedFlows: string[];
    impactedEntrypoints: string[];
    impactedContracts: string[];
    hotspotMatches?: Array<Record<string, unknown>>;
  };
  refreshed?: ProjectContextPayload;
};

export type MemorySearchResult = {
  docId: string;
  projectId: string;
  scope: string;
  title: string;
  content: string;
  path: string;
};

export type VersionComparePayload = {
  projectId: string;
  fromVersion: string;
  toVersion: string;
  fromEntry: VersionRecord & Record<string, unknown>;
  toEntry: VersionRecord & Record<string, unknown>;
  summary: {
    additions: number;
    removals: number;
    changed: number;
  };
  diff: string[];
};

export type ApprovalDetailPayload = {
  approval: ApprovalRecord | null;
  actions: {
    id: string;
    approvalId: string;
    decision: string;
    actor: string;
    note?: string;
    createdAt?: string;
  }[];
};

export type VersionDetailPayload = {
  project: ProjectRecord | null;
  version: VersionRecord & Record<string, unknown>;
  manifestEntry: Record<string, unknown>;
  brief: BriefRecord | null;
  approvals: ApprovalRecord[];
  approvalActions: {
    id: string;
    approvalId: string;
    decision: string;
    actor: string;
    note?: string;
    createdAt?: string;
  }[];
  runs: RunRecord[];
  artifacts: ArtifactRecord[];
  testResults: {
    id: string;
    projectId: string;
    runId: string;
    status: string;
    summary: string;
    source: string;
    checkedAt: string;
  }[];
  promotionGate: {
    projectId: string;
    version: string;
    briefName: string;
    briefStatus: string;
    approvalsRequired: boolean;
    promotable: boolean;
    checks: { id: string; label: string; passed: boolean; detail: string }[];
    runCount: number;
    testResultCount: number;
  };
  downloadUrl: string;
  manifestActiveVersion: string;
  projectId: string;
};

export type RunDetailPayload = {
  run: RunRecord | null;
  logTail: string[];
  artifacts: ArtifactRecord[];
  timeline: { time: string; event: string }[];
  validation: { status: string; summary: string; gaps: string[] };
  testing: {
    status: string;
    records: {
      id: string;
      projectId: string;
      runId: string;
      status: string;
      summary: string;
      source: string;
      checkedAt: string;
    }[];
  };
  deliveryEvidence: DeliveryEvidenceRecord[];
};

export type RunCreatePayload = {
  run: RunRecord | null;
};

const CONTROL_PLANE_BASE_URL =
  process.env.CONTROL_PLANE_BASE_URL ??
  process.env.NEXT_PUBLIC_CONTROL_PLANE_URL ??
  "http://127.0.0.1:8081";
const CONTROL_PLANE_INTERNAL_TOKEN = process.env.CONTROL_PLANE_INTERNAL_TOKEN ?? "ai-agent-internal-token";

async function fetchWithFallback<T>(path: string, fallback: T, timeoutMs = 5000): Promise<T> {
  try {
    const response = await fetch(`${CONTROL_PLANE_BASE_URL}${path}`, {
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
      headers: {
        Accept: "application/json",
        [ "x-ai-agent-service-token" ]: CONTROL_PLANE_INTERNAL_TOKEN,
      },
    });

    if (!response.ok) {
      throw new Error(`Request failed: ${response.status}`);
    }

    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

export async function getDashboardData(): Promise<DashboardPayload> {
  return fetchWithFallback<DashboardPayload>("/api/dashboard", {
    heroStats: fallbackHeroStats,
    projects: fallbackProjects,
    runs: fallbackRuns,
    approvals: fallbackApprovals,
    memoryCards: fallbackMemoryCards,
    versions: fallbackVersions,
    artifactFeed: fallbackArtifactFeed,
    timeline: fallbackTimeline,
    searchScopes: fallbackSearchScopes,
    runtimeSummary: {
      currentWork: fallbackRuns.filter((item) => item.status === "Running" || item.status === "Queued").slice(0, 4),
      blockedRuns: fallbackRuns.filter((item) => item.status === "Failed").slice(0, 4),
      recentCompletions: fallbackRuns.filter((item) => item.status === "Completed").slice(0, 4),
      pendingApprovals: fallbackApprovals.filter((item) => item.status === "Waiting").slice(0, 4),
      latestPromotions: fallbackVersions.filter((item) => item.state === "Active").slice(0, 4),
      nextActions: [
        "Review pending approvals before promoting new versions.",
        "Keep filesystem snapshots, object storage mirrors, and metadata records aligned after each run.",
        "Prefer Docker worker mode when validating the final runtime topology.",
      ],
    },
    syncStatus: {
      mode: "file",
      databaseAvailable: false,
      redisAvailable: false,
      filesystemSource: true,
      objectStorageAvailable: false,
      lastMetadataSyncAt: "",
      lastObjectSyncAt: "",
      lastCachePingAt: "",
      lastRunObserved: "",
      state: "Fallback",
      detail: "Running in file-backed fallback mode while keeping project files as the source of truth.",
    },
    platformHealth: {
      web: { status: "ok" },
      controlPlane: { status: "ok" },
      database: { status: "disabled", mode: "file" },
      cache: { status: "disabled", configured: false, available: false, mode: "disabled" },
      filesystem: { status: "ok" },
      objectStorage: { status: "disabled", available: false, bucket: "ai-agent" },
      sync: {
        mode: "file",
        databaseAvailable: false,
        redisAvailable: false,
        filesystemSource: true,
        objectStorageAvailable: false,
        lastMetadataSyncAt: "",
        lastObjectSyncAt: "",
        lastCachePingAt: "",
        lastRunObserved: "",
        state: "Fallback",
        detail: "Running in file-backed fallback mode while keeping project files as the source of truth.",
      },
    },
    notifications: [],
  });
}

export async function getWorkspace(): Promise<WorkspacePayload> {
  return fetchWithFallback<WorkspacePayload>("/api/workspace", {
    workspace: {
      id: "core-runtime",
      name: "Engineering Factory / Core Runtime",
      projectCount: fallbackProjects.length,
      runCount: fallbackRuns.length,
      approvalCount: fallbackApprovals.length,
      queue: {
        queued: fallbackRuns.filter((item) => item.status === "Queued").length,
        running: fallbackRuns.filter((item) => item.status === "Running").length,
        completed: fallbackRuns.filter((item) => item.status === "Completed").length,
        failed: fallbackRuns.filter((item) => item.status === "Failed").length,
      },
    },
    members: [{ name: "Guest Operator", role: "Reviewer", presence: "Active" }],
    projects: fallbackProjects,
    policies: [
      "Brief version progression is enforced in the core ai-agent runtime.",
      "Deployment remains manual and approval-aware.",
      "Docker review should be preferred when runtime simulation matters, while process mode stays available as fallback.",
    ],
    timeline: fallbackTimeline,
    syncStatus: {
      mode: "file",
      databaseAvailable: false,
      redisAvailable: false,
      filesystemSource: true,
      objectStorageAvailable: false,
      lastMetadataSyncAt: "",
      lastObjectSyncAt: "",
      lastCachePingAt: "",
      lastRunObserved: "",
      state: "Fallback",
      detail: "Running in file-backed fallback mode while keeping project files as the source of truth.",
    },
    platformHealth: {
      web: { status: "ok" },
      controlPlane: { status: "ok" },
      database: { status: "disabled", mode: "file" },
      cache: { status: "disabled", configured: false, available: false, mode: "disabled" },
      filesystem: { status: "ok" },
      objectStorage: { status: "disabled", available: false, bucket: "ai-agent" },
      sync: {
        mode: "file",
        databaseAvailable: false,
        redisAvailable: false,
        filesystemSource: true,
        objectStorageAvailable: false,
        lastMetadataSyncAt: "",
        lastObjectSyncAt: "",
        lastCachePingAt: "",
        lastRunObserved: "",
        state: "Fallback",
        detail: "Running in file-backed fallback mode while keeping project files as the source of truth.",
      },
    },
  });
}

export async function getCatalogs(): Promise<CatalogPayload> {
  return fetchWithFallback<CatalogPayload>("/api/catalogs", {
    stacks: [
      { id: "web-nextjs", label: "Web / Next.js", category: "Web Platform" },
      { id: "backend-fastapi", label: "Backend / FastAPI", category: "Backend Platform" },
      { id: "android-kotlin-compose", label: "Android / Kotlin Compose", category: "Android App" },
      { id: "kotlin-cli", label: "CLI / Kotlin", category: "CLI Tooling" },
      { id: "other", label: "Other / Manual input", category: "Other" },
    ],
    categories: ["Web Platform", "Backend Platform", "Android App", "CLI Tooling", "Architecture", "Discussion Only", "Other"],
    capabilities: [
      "Build new app",
      "Enhancement",
      "Bug fix",
      "Refactor",
      "Testing",
      "Documentation",
      "Architecture improvement",
      "Consultation / discussion",
    ],
    targetPlatforms: [
      { id: "web", label: "Web" },
      { id: "backend", label: "Backend Service" },
      { id: "android", label: "Android App" },
      { id: "cli", label: "CLI Tool" },
      { id: "architecture", label: "Architecture / Planning" },
      { id: "other", label: "Other" },
    ],
    roles: ["Owner", "Admin", "Reviewer", "Developer"],
  });
}

export async function getAccounts(): Promise<AccountRecord[]> {
  return fetchWithFallback<AccountRecord[]>("/api/accounts", []);
}

export async function getProjects(): Promise<ProjectRecord[]> {
  return fetchWithFallback<ProjectRecord[]>("/api/projects", fallbackProjects);
}

export async function getProject(projectId: string): Promise<ProjectRecord | null> {
  const fallback = fallbackProjects.find((item) => item.id === projectId) ?? null;
  const response = await fetchWithFallback<ApiProjectResponse>(`/api/projects/${projectId}`, { project: fallback });
  return response.project;
}

export async function getRuns(): Promise<RunRecord[]> {
  return fetchWithFallback<RunRecord[]>("/api/runs", fallbackRuns);
}

export async function getRunnerHealth(): Promise<RunnerHealthPayload | null> {
  return fetchWithFallback<RunnerHealthPayload | null>("/api/runner/health", null);
}

export async function getRun(runId: string): Promise<RunRecord | null> {
  const fallback = fallbackRuns.find((item) => item.id === runId) ?? null;
  const response = await fetchWithFallback<ApiRunResponse>(`/api/runs/${runId}`, { run: fallback });
  return response.run;
}

export async function getRunDetail(runId: string): Promise<RunDetailPayload> {
  const fallback = fallbackRuns.find((item) => item.id === runId) ?? null;
  return fetchWithFallback<RunDetailPayload>(`/api/runs/${runId}`, {
    run: fallback,
    logTail: [],
    artifacts: fallbackArtifacts,
    timeline: fallbackTimeline,
    validation: {
      status: "unknown",
      summary: "No validation report is available for this run yet.",
      gaps: [],
    },
    testing: {
      status: "missing",
      records: [],
    },
    deliveryEvidence: [],
  });
}

export async function getApprovals(): Promise<ApprovalRecord[]> {
  return fetchWithFallback<ApprovalRecord[]>("/api/approvals", fallbackApprovals);
}

export async function getApprovalDetail(approvalId: string): Promise<ApprovalDetailPayload | null> {
  return fetchWithFallback<ApprovalDetailPayload | null>(`/api/approvals/${approvalId}`, null);
}

export async function getMemoryCards(): Promise<MemoryRecord[]> {
  return fetchWithFallback<MemoryRecord[]>("/api/memory", fallbackMemoryCards);
}

export async function getVersions(): Promise<VersionRecord[]> {
  return fetchWithFallback<VersionRecord[]>("/api/versions", fallbackVersions);
}

export async function getVersionDetail(projectId: string, version: string): Promise<VersionDetailPayload | null> {
  return fetchWithFallback<VersionDetailPayload | null>(`/api/versions/${projectId}/${version}`, null);
}

export async function getArtifacts(projectId?: string): Promise<ArtifactRecord[]> {
  const path = projectId ? `/api/projects/${projectId}/artifacts` : "/api/artifacts";
  return fetchWithFallback<ArtifactRecord[]>(path, fallbackArtifacts);
}

export async function getProjectDeliveryEvidence(projectId: string): Promise<DeliveryEvidenceRecord[]> {
  return fetchWithFallback<DeliveryEvidenceRecord[]>(`/api/projects/${projectId}/delivery-evidence`, []);
}

export async function getProjectStructure(projectId: string): Promise<ProjectStructurePayload | null> {
  return fetchWithFallback<ProjectStructurePayload | null>(`/api/projects/${projectId}/structure`, null);
}

export async function getProjectContext(projectId: string): Promise<ProjectContextPayload | null> {
  return fetchWithFallback<ProjectContextPayload | null>(`/api/projects/${projectId}/context`, null, 30000);
}

export async function getProjectChangeSummary(projectId: string): Promise<ProjectChangeSummaryPayload | null> {
  return fetchWithFallback<ProjectChangeSummaryPayload | null>(`/api/projects/${projectId}/change-summary`, null, 15000);
}

export async function getProjectFile(projectId: string, path: string): Promise<ProjectFilePayload | null> {
  const params = new URLSearchParams({ path });
  return fetchWithFallback<ProjectFilePayload | null>(`/api/projects/${projectId}/file?${params.toString()}`, null);
}

export async function getArtifactDetail(artifactId: string): Promise<ArtifactDetailPayload | null> {
  return fetchWithFallback<ArtifactDetailPayload | null>(`/api/artifacts/${artifactId}`, null);
}

export async function searchMemory(query: string, limit = 8): Promise<MemorySearchResult[]> {
  const trimmed = query.trim();
  if (!trimmed) {
    return [];
  }
  const params = new URLSearchParams({ q: trimmed, limit: String(limit) });
  return fetchWithFallback<MemorySearchResult[]>(`/api/memory/search?${params.toString()}`, []);
}

export async function getProjectBriefs(projectId: string): Promise<BriefRecord[]> {
  return fetchWithFallback<BriefRecord[]>(`/api/projects/${projectId}/briefs`, []);
}

export async function getProjectBrief(projectId: string, briefName: string): Promise<BriefRecord | null> {
  const response = await fetchWithFallback<ApiBriefResponse>(`/api/projects/${projectId}/briefs/${briefName}`, {
    brief: null,
  });
  return response.brief ?? null;
}

export async function getProjectBriefDiff(projectId: string, fromBrief: string, toBrief: string): Promise<BriefDiffPayload | null> {
  const query = new URLSearchParams({ from_brief: fromBrief, to_brief: toBrief });
  return fetchWithFallback<BriefDiffPayload | null>(`/api/projects/${projectId}/briefs/diff?${query.toString()}`, null);
}

export async function getAudit(projectId?: string): Promise<AuditRecord[]> {
  const query = projectId ? `?project_id=${encodeURIComponent(projectId)}` : "";
  return fetchWithFallback<AuditRecord[]>(`/api/audit${query}`, []);
}

export async function getNotifications(): Promise<NotificationRecord[]> {
  return fetchWithFallback<NotificationRecord[]>("/api/notifications", []);
}

export async function getVersionCompare(projectId: string, fromVersion: string, toVersion: string): Promise<VersionComparePayload | null> {
  const query = new URLSearchParams({ project_id: projectId, from_version: fromVersion, to_version: toVersion });
  return fetchWithFallback<VersionComparePayload | null>(`/api/versions/compare?${query.toString()}`, null);
}

export async function analyzeProjectIntake(
  title: string,
  masterBrief: string,
  intent: string,
): Promise<ProjectIntakeAnalysis | null> {
  const response = await fetch(`${CONTROL_PLANE_BASE_URL}/api/projects/analyze`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title,
      master_brief: masterBrief,
      intent,
    }),
    cache: "no-store",
  });
  const payload = (await response.json()) as { analysis?: ProjectIntakeAnalysis; detail?: string };
  if (!response.ok) {
    throw new Error(payload.detail ?? "Unable to analyze project intake.");
  }
  return payload.analysis ?? null;
}
