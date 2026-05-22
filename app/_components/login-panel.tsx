"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { InlineLoading } from "./ui";

export function LoginPanel() {
  const router = useRouter();
  const [username, setUsername] = useState("owner");
  const [password, setPassword] = useState("ai-agent-123");
  const [message, setMessage] = useState("Use a real account from the database. Role now follows the stored account, not the login form.");
  const [submitting, setSubmitting] = useState(false);

  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setMessage("Signing into the control plane...");
    try {
      const response = await fetch(`${baseUrl}/api/session/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, password }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to sign in.");
      }
      setMessage(`Signed in as ${payload.session.name}.`);
      router.push("/");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to sign in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <div className="rounded-[1.15rem] border border-sky-200 bg-sky-50 px-4 py-3 text-sm leading-6 text-sky-900">
        Session data comes from the control-plane database. If Postgres is unavailable, sign-in should fail clearly instead of falling back to anonymous state.
      </div>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-[var(--muted)]">Username</span>
        <input
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          className="field-shell"
          placeholder="owner"
        />
      </label>
      <label className="grid gap-2">
        <span className="text-sm font-medium text-[var(--muted)]">Password</span>
        <input
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          className="field-shell"
          placeholder="Type your password"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={submitting} className="action-button disabled:opacity-60">
          {submitting ? <InlineLoading label="Signing in..." /> : "Start operator session"}
        </button>
        <p className="text-sm text-[var(--muted)]">{message}</p>
      </div>
    </form>
  );
}
