import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { AccountPayload, SessionRecord } from "./control-plane";

const CONTROL_PLANE_BASE_URL =
  process.env.CONTROL_PLANE_BASE_URL ??
  process.env.NEXT_PUBLIC_CONTROL_PLANE_URL ??
  "http://127.0.0.1:8081";

const GUEST_SESSION: SessionRecord = {
  userId: "guest-operator",
  name: "Guest Operator",
  role: "Reviewer",
  loggedIn: false,
  lastUpdatedAt: "",
};

async function fetchWithBrowserSession<T>(path: string, fallback: T): Promise<T> {
  try {
    const cookieHeader = cookies().toString();
    if (!cookieHeader) {
      return fallback;
    }

    const response = await fetch(`${CONTROL_PLANE_BASE_URL}${path}`, {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
      headers: {
        Accept: "application/json",
        cookie: cookieHeader,
      },
    });

    if (!response.ok) {
      return fallback;
    }

    return (await response.json()) as T;
  } catch {
    return fallback;
  }
}

export async function getSession(): Promise<SessionRecord> {
  const response = await fetchWithBrowserSession<{ session: SessionRecord }>("/api/session", {
    session: GUEST_SESSION,
  });
  return response.session;
}

export async function getAccount(): Promise<AccountPayload> {
  return fetchWithBrowserSession<AccountPayload>("/api/account", {
    account: GUEST_SESSION,
    operator: {
      id: "guest-operator",
      name: "Guest Operator",
      role: "Reviewer",
      active: false,
      lastLoginAt: "",
    },
    allowedRoles: ["Owner", "Admin", "Reviewer", "Developer"],
    accounts: [],
    ownedProjects: [],
    pendingApprovals: [],
    recentAudit: [],
  });
}

export async function requireSession(): Promise<SessionRecord> {
  const session = await getSession();
  if (!session.loggedIn) {
    redirect("/login");
  }
  return session;
}
