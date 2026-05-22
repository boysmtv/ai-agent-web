import fs from "fs";
import path from "path";

import { expect, test, type Page } from "@playwright/test";

const dataRoot = path.resolve(__dirname, "../../control-plane/e2e-data");
const approvalsFile = path.join(dataRoot, "approvals.json");
const runsDir = path.join(dataRoot, "runs");
const logsDir = path.join(dataRoot, "logs");
const workspaceProjectsRoot = path.join(dataRoot, "workspace-projects");

function resetE2eData() {
  fs.rmSync(dataRoot, { recursive: true, force: true });
  fs.mkdirSync(runsDir, { recursive: true });
  fs.mkdirSync(logsDir, { recursive: true });
  fs.mkdirSync(workspaceProjectsRoot, { recursive: true });
}

async function loginAsOwner(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Username").fill("owner");
  await page.getByLabel("Password").fill("ai-agent-123");
  await page.getByRole("button", { name: "Start operator session" }).click();
  await page.waitForURL("/");
  await expect(page.getByText("Operator: Platform Owner")).toBeVisible();
}

test.describe.configure({ mode: "serial" });

test.beforeEach(() => {
  resetE2eData();
});

test("approvals can be updated from the UI", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/approvals");

  await expect(page.getByText("Governance and release boundary")).toBeVisible();
  await expect(page.locator("[data-approval-queue-ready='true']")).toBeVisible();

  const releaseCard = page.locator("article").filter({ hasText: "AI-Agent Web v" });
  await expect(releaseCard.getByText("Waiting")).toBeVisible();
  await expect(releaseCard.getByRole("button", { name: "Approve" })).toBeEnabled();
  await releaseCard.getByRole("button", { name: "Approve" }).click();

  await expect(releaseCard.getByText("Approved")).toBeVisible();

  const approvalState = JSON.parse(fs.readFileSync(approvalsFile, "utf-8")) as Array<{ id: string; status: string }>;
  expect(approvalState[0]?.status).toBe("Approved");
});

test("approvals can be rejected from the UI", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/approvals");

  await expect(page.locator("[data-approval-queue-ready='true']")).toBeVisible();
  const releaseCard = page.locator("article").filter({ hasText: "AI-Agent Web v" });
  await expect(releaseCard.getByText("Waiting")).toBeVisible();
  await expect(releaseCard.getByRole("button", { name: "Reject" })).toBeEnabled();
  await releaseCard.getByRole("button", { name: "Reject" }).click();

  await expect(releaseCard.getByText("Rejected")).toBeVisible();

  const approvalState = JSON.parse(fs.readFileSync(approvalsFile, "utf-8")) as Array<{ id: string; status: string }>;
  expect(approvalState[0]?.status).toBe("Rejected");
});

test("launch workflow redirects to run detail page", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/");

  const launchButton = page.getByRole("button", { name: "Launch workflow" });
  await expect(launchButton).toBeVisible();
  await launchButton.click();

  await page.waitForURL(/\/runs\/web-run-/);
  await expect(page.getByText("Live execution summary")).toBeVisible();
  await expect(page.getByText("Live log tail")).toBeVisible();

  const runFiles = fs.readdirSync(runsDir).filter((name) => name.endsWith(".json"));
  expect(runFiles.length).toBeGreaterThan(0);
});

test("project detail supports memory refresh and project-scoped run launch", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/projects/backend-banking-apps");

  await expect(page.getByRole("heading", { name: "Run execution and queue" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Project context and memory sync" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deep analysis dashboard" })).toBeVisible();

  await page.getByRole("button", { name: "Refresh memory" }).click();
  await expect(
    page.getByText(/Project memory refreshed from the latest repository state.|No relevant source drift detected\. Project memory is aligned with the latest code\./),
  ).toBeVisible({ timeout: 15000 });

  await page.getByLabel("Published brief").selectOption("");
  await page.getByRole("button", { name: "Launch project run" }).click();

  await page.waitForURL(/\/runs\/web-run-/);
  await expect(page.getByText("Run controls")).toBeVisible();

  const runFiles = fs.readdirSync(runsDir).filter((name) => name.endsWith(".json"));
  expect(runFiles.length).toBeGreaterThan(0);
});

test("projects and approvals support search and filter interactions", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/projects");

  await page.getByPlaceholder("Search by project, owner, or memory signal").fill("Backend");
  await expect(page.getByRole("heading", { name: "Backend Banking Apps" })).toBeVisible();
  await expect(page.getByText("AI-Agent Web Frontend")).toHaveCount(0);

  await page.goto("/approvals");
  await page.getByPlaceholder("Search by title, reason, requester, or policy").fill("review");
  await expect(page.getByText("AI-Agent Web v")).toBeVisible();
  await page.locator("select").selectOption("Waiting");
  await expect(page.getByText("1 approval record(s) match the current filters.")).toBeVisible();
});

test("run detail reflects live SSE status and log changes", async ({ page }) => {
  await loginAsOwner(page);
  const runId = "web-run-live";
  fs.writeFileSync(
    path.join(runsDir, `${runId}.json`),
    JSON.stringify(
      {
        id: runId,
        name: "Live Update Run",
        workflow: "feature_generation",
        phase: "Execution",
        risk: "Medium",
        status: "Running",
        startedAt: "10:00",
        owner: "Web Operator",
        projectDir: "/workspace/project/web/ai-agent-web",
        problemFile: "/workspace/project/web/ai-agent-web/brief/brief.v3.md",
        configFile: "/workspace/config/system.toml",
        runnerMode: "process",
        createdAt: "2026-05-08T00:00:00+00:00",
      },
      null,
      2,
    ),
  );
  fs.writeFileSync(path.join(logsDir, `${runId}.log`), "booting runtime\n", "utf-8");

  await page.goto(`/runs/${runId}`);
  await expect(page.getByText("Live Update Run")).toBeVisible();
  await expect(page.getByText("booting runtime")).toBeVisible();

  fs.writeFileSync(
    path.join(runsDir, `${runId}.json`),
    JSON.stringify(
      {
        id: runId,
        name: "Live Update Run",
        workflow: "feature_generation",
        phase: "Completed",
        risk: "Low",
        status: "Completed",
        startedAt: "10:00",
        owner: "Web Operator",
        projectDir: "/workspace/project/web/ai-agent-web",
        problemFile: "/workspace/project/web/ai-agent-web/brief/brief.v3.md",
        configFile: "/workspace/config/system.toml",
        runnerMode: "process",
        createdAt: "2026-05-08T00:00:00+00:00",
        completedAt: "2026-05-08T00:03:00+00:00",
      },
      null,
      2,
    ),
  );
  fs.appendFileSync(path.join(logsDir, `${runId}.log`), "pipeline completed\n", "utf-8");

  await expect(page.getByText("Completed")).toBeVisible({ timeout: 10000 });
  await expect(page.getByText("pipeline completed")).toBeVisible({ timeout: 10000 });
});

test("operator can login and create a project workspace from the web", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Start session" })).toBeVisible();
  await page.getByLabel("Username").fill("owner");
  await page.getByLabel("Password").fill("ai-agent-123");
  await page.getByRole("button", { name: "Start operator session" }).click();

  await page.waitForURL("/");
  await expect(page.getByText("Operator: Platform Owner")).toBeVisible();

  await page.goto("/projects/new");
  await expect(page.getByRole("heading", { name: "Master brief intake" })).toBeVisible();
  await page.getByLabel("Optional project title").fill("E2E Brief Project");
  await page.getByLabel("Master brief").fill("Build a CLI-style product draft with clear review and approval flow so Playwright can validate the new brief-first intake.");
  await page.getByRole("button", { name: "Analyze master brief" }).click();
  await expect(page.getByText("AI-Agent recommendation")).toBeVisible({ timeout: 15000 });
  await page.getByRole("button", { name: "Create project draft" }).click();

  await page.waitForURL(/\/projects\/e2e-brief-project/);
  await expect(page.getByRole("heading", { name: "Brief studio" })).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole("heading", { name: "Audit trail" })).toBeVisible({ timeout: 15000 });
  expect(fs.existsSync(path.join(workspaceProjectsRoot, "e2e-brief-project", "brief", "brief.md"))).toBeTruthy();
});

test("workspace can register an existing project and versions can be compared", async ({ page }) => {
  await loginAsOwner(page);
  await page.goto("/workspace");
  await expect(page.getByRole("heading", { name: "Register existing project" })).toBeVisible();
  await page.getByLabel("Existing project path").fill("project/backend/banking-apps");
  await page.getByLabel("Display name").fill("Backend Banking Apps Registered");
  await page.getByRole("button", { name: "Register existing project" }).click();

  await page.waitForURL(/\/projects\/backend-banking-apps/);
  await expect(page.getByRole("heading", { name: "Brief studio" })).toBeVisible({ timeout: 15000 });

  await page.goto("/versions");
  await expect(page.getByRole("heading", { name: "Version compare" })).toBeVisible();
  await page.getByRole("button", { name: "Compare versions" }).click();
  await expect(page.getByText("Compare summary")).toBeVisible({ timeout: 15000 });
});
