"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import type { SessionRecord } from "../_lib/control-plane";
import { LogoutButton } from "./logout-button";

const fallbackSession: SessionRecord = {
  userId: "db-required",
  name: "Database required",
  role: "Unavailable",
  loggedIn: false,
  lastUpdatedAt: "",
};

export function SessionIndicator() {
  const [session, setSession] = useState<SessionRecord>(fallbackSession);

  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  useEffect(() => {
    let active = true;
    fetch(`${baseUrl}/api/session`, { cache: "no-store", credentials: "include" })
      .then((response) => response.json() as Promise<{ session: SessionRecord }>)
      .then((payload) => {
        if (active && payload.session) {
          setSession(payload.session);
        }
      })
      .catch(() => {
        if (active) {
          setSession(fallbackSession);
        }
      });
    return () => {
      active = false;
    };
  }, [baseUrl]);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <div className="rounded-full border border-[var(--line)] bg-white/92 px-4 py-2 text-sm text-[var(--muted)]">
        Operator: <span className="font-semibold text-[var(--ink)]">{session.name}</span> · {session.role}
      </div>
      {session.loggedIn ? (
        <Link href="/account" className="secondary-button">
          Account
        </Link>
      ) : null}
      {!session.loggedIn ? (
        <Link href="/login" className="secondary-button">
          Login
        </Link>
      ) : null}
      {session.loggedIn ? <LogoutButton /> : null}
    </div>
  );
}
