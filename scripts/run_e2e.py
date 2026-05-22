from __future__ import annotations

import os
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent
CONTROL_PLANE_ROOT = ROOT / "control-plane"
DATA_ROOT = CONTROL_PLANE_ROOT / "e2e-data"
WORKSPACE_ROOT = DATA_ROOT / "workspace-projects"


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as handle:
        handle.bind(("127.0.0.1", 0))
        return int(handle.getsockname()[1])


def wait_for_http(url: str, timeout_seconds: float = 60.0) -> None:
    deadline = time.time() + timeout_seconds
    last_error: Exception | None = None
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(url, timeout=5):
                return
        except Exception as exc:  # pragma: no cover - retry path
            last_error = exc
            time.sleep(0.5)
    raise RuntimeError(f"Timed out waiting for {url}: {last_error}")


def terminate_process(process: subprocess.Popen[str]) -> None:
    try:
        if process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:  # pragma: no cover - cleanup fallback
                process.kill()
                process.wait(timeout=5)
    finally:
        if process.stdout is not None:
            process.stdout.close()
        if process.stderr is not None:
            process.stderr.close()


def main() -> int:
    DATA_ROOT.mkdir(parents=True, exist_ok=True)
    WORKSPACE_ROOT.mkdir(parents=True, exist_ok=True)
    control_plane_port = find_free_port()
    web_port = find_free_port()
    control_plane_url = f"http://127.0.0.1:{control_plane_port}"
    web_url = f"http://127.0.0.1:{web_port}"

    control_plane_env = os.environ.copy()
    control_plane_env.update(
        {
            "AI_AGENT_REPO_ROOT": str(ROOT.parents[3]),
            "AI_AGENT_CONTROL_PLANE_DATA": str(DATA_ROOT),
            "AI_AGENT_WORKSPACE_PROJECTS_ROOT": str(WORKSPACE_ROOT),
            "AI_AGENT_DATABASE_URL": "test-postgres://playwright-control-plane",
        }
    )
    control_plane = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", str(control_plane_port)],
        cwd=CONTROL_PLANE_ROOT,
        env=control_plane_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    web_env = os.environ.copy()
    web_env.update(
        {
            "PORT": str(web_port),
            "CONTROL_PLANE_BASE_URL": control_plane_url,
            "NEXT_PUBLIC_CONTROL_PLANE_URL": control_plane_url,
        }
    )
    web = subprocess.Popen(
        ["npm", "run", "dev", "--", "--port", str(web_port)],
        cwd=ROOT,
        env=web_env,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
    )

    try:
        wait_for_http(f"{control_plane_url}/health", timeout_seconds=45)
        wait_for_http(web_url, timeout_seconds=60)
        completed = subprocess.run(
            ["npx", "playwright", "test"],
            cwd=ROOT,
            env={
                **os.environ,
                "PLAYWRIGHT_MANUAL_STACK": "1",
                "PLAYWRIGHT_CONTROL_PLANE_PORT": str(control_plane_port),
                "PLAYWRIGHT_WEB_PORT": str(web_port),
            },
            text=True,
            check=False,
        )
        return completed.returncode
    finally:
        terminate_process(web)
        terminate_process(control_plane)


if __name__ == "__main__":
    raise SystemExit(main())
