"use client";

import { useMemo, useState } from "react";

import type { AccountRecord } from "../_lib/control-plane";
import { InlineLoading, InfoPill } from "./ui";

type AccountManagerProps = {
  accounts: AccountRecord[];
  allowedRoles: string[];
};

export function AccountManager({ accounts: initialAccounts, allowedRoles }: AccountManagerProps) {
  const [accounts, setAccounts] = useState(initialAccounts);
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState(allowedRoles[0] ?? "Developer");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("Create role-backed accounts and manage their access from one place.");
  const [busy, setBusy] = useState("");
  const baseUrl = useMemo(() => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "", []);

  async function createAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy("create");
    setMessage("Creating account...");
    try {
      const response = await fetch(`${baseUrl}/api/accounts`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, name, role, password, active: true }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to create account.");
      }
      setAccounts((current) => [...current, payload.account].sort((left, right) => left.username.localeCompare(right.username)));
      setUsername("");
      setName("");
      setPassword("");
      setMessage(`Created account ${payload.account.username}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to create account.");
    } finally {
      setBusy("");
    }
  }

  async function toggleAccount(account: AccountRecord) {
    setBusy(account.username);
    setMessage(`${account.active ? "Disabling" : "Enabling"} ${account.username}...`);
    try {
      const response = await fetch(`${baseUrl}/api/accounts/${account.username}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !account.active }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to update account.");
      }
      setAccounts((current) => current.map((item) => (item.username === account.username ? payload.account : item)));
      setMessage(`${payload.account.username} is now ${payload.account.active ? "active" : "inactive"}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to update account.");
    } finally {
      setBusy("");
    }
  }

  async function resetPassword(account: AccountRecord) {
    const nextPassword = window.prompt(`Set a new password for ${account.username}`);
    if (!nextPassword) {
      return;
    }
    setBusy(`${account.username}:password`);
    setMessage(`Resetting password for ${account.username}...`);
    try {
      const response = await fetch(`${baseUrl}/api/accounts/${account.username}/password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: nextPassword }),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.detail ?? "Unable to reset password.");
      }
      setMessage(`Password reset for ${payload.account.username}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to reset password.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="grid gap-5">
      <form onSubmit={createAccount} className="app-card-sand grid gap-4 p-4">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="grid gap-2 text-sm">
            <span className="font-medium text-[var(--muted)]">Username</span>
            <input value={username} onChange={(event) => setUsername(event.target.value)} className="field-shell" placeholder="reviewer-2" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="font-medium text-[var(--muted)]">Display name</span>
            <input value={name} onChange={(event) => setName(event.target.value)} className="field-shell" placeholder="Second Reviewer" />
          </label>
          <label className="grid gap-2 text-sm">
            <span className="font-medium text-[var(--muted)]">Role</span>
            <select value={role} onChange={(event) => setRole(event.target.value)} className="field-shell">
              {allowedRoles.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-2 text-sm">
            <span className="font-medium text-[var(--muted)]">Password</span>
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="field-shell" placeholder="Type a password" />
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy !== ""} className="action-button disabled:opacity-60">
            {busy === "create" ? <InlineLoading label="Creating..." /> : "Create account"}
          </button>
          <p className="text-sm text-[var(--muted)]">{message}</p>
        </div>
      </form>

      <div className="grid gap-3">
        {accounts.map((account) => (
          <article key={account.username} className="app-card-muted grid gap-3 p-4 xl:grid-cols-[1.4fr_0.8fr_0.8fr_auto] xl:items-center">
            <div>
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--muted)]">{account.username}</p>
              <h4 className="mt-2 text-lg font-semibold">{account.name}</h4>
            </div>
            <div className="flex flex-wrap gap-2">
              <InfoPill tone="sky">{account.role}</InfoPill>
              <InfoPill tone={account.active ? "success" : "warn"}>{account.active ? "Active" : "Inactive"}</InfoPill>
            </div>
            <p className="text-sm text-[var(--muted)]">{account.lastLoginAt ? `Last login: ${account.lastLoginAt}` : "No login yet"}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => toggleAccount(account)} disabled={busy !== ""} className="secondary-button disabled:opacity-60">
                {busy === account.username ? <InlineLoading label="Updating..." /> : account.active ? "Disable" : "Enable"}
              </button>
              <button type="button" onClick={() => resetPassword(account)} disabled={busy !== ""} className="secondary-button disabled:opacity-60">
                {busy === `${account.username}:password` ? <InlineLoading label="Resetting..." /> : "Reset password"}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
