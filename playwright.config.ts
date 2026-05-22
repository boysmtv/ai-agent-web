import path from "path";

import { defineConfig } from "@playwright/test";

const controlPlanePort = process.env.PLAYWRIGHT_CONTROL_PLANE_PORT ?? "28081";
const webPort = process.env.PLAYWRIGHT_WEB_PORT ?? "13000";
const controlPlaneUrl = `http://127.0.0.1:${controlPlanePort}`;
const webBaseUrl = `http://127.0.0.1:${webPort}`;
const repoRoot = path.resolve(__dirname, "../../../..");
const controlPlaneDataRoot = path.resolve(__dirname, "control-plane/e2e-data");
const workspaceProjectsRoot = path.resolve(controlPlaneDataRoot, "workspace-projects");
const manualStack = process.env.PLAYWRIGHT_MANUAL_STACK === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: webBaseUrl,
    headless: true,
    launchOptions: {
      channel: "chrome",
    },
  },
  webServer: manualStack
    ? undefined
    : [
        {
          command: `python3.14 -m uvicorn app.main:app --host 127.0.0.1 --port ${controlPlanePort}`,
          cwd: "./control-plane",
          env: {
            ...process.env,
            AI_AGENT_REPO_ROOT: repoRoot,
            AI_AGENT_CONTROL_PLANE_DATA: controlPlaneDataRoot,
            AI_AGENT_WORKSPACE_PROJECTS_ROOT: workspaceProjectsRoot,
            AI_AGENT_DATABASE_URL: "test-postgres://playwright-control-plane",
          },
          url: `${controlPlaneUrl}/health`,
          reuseExistingServer: true,
          timeout: 120_000,
        },
        {
          command: `npm run dev -- --port ${webPort}`,
          cwd: ".",
          env: {
            ...process.env,
            CONTROL_PLANE_BASE_URL: controlPlaneUrl,
            NEXT_PUBLIC_CONTROL_PLANE_URL: controlPlaneUrl,
          },
          url: webBaseUrl,
          reuseExistingServer: true,
          timeout: 120_000,
        },
      ],
});
