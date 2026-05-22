"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { InlineLoading } from "./ui";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const baseUrl = useMemo(
    () => process.env.NEXT_PUBLIC_CONTROL_PLANE_BROWSER_BASE_URL ?? "",
    [],
  );

  async function onLogout() {
    setPending(true);
    try {
      await fetch(`${baseUrl}/api/session/logout`, {
        method: "POST",
        headers: { Accept: "application/json" },
        credentials: "include",
      });
    } finally {
      router.push("/login");
      router.refresh();
      setPending(false);
    }
  }

  return (
    <button type="button" onClick={onLogout} disabled={pending} className="secondary-button disabled:opacity-60">
      {pending ? <InlineLoading label="Logging out..." /> : "Logout"}
    </button>
  );
}
