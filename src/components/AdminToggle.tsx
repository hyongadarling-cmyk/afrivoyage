"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminToggle({ action, id, active }: { action: "agency-status" | "partner-status"; id: number; active: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await fetch("/api/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, id, active: !active }),
        });
        setBusy(false);
        router.refresh();
      }}
      className={`h-9 shrink-0 rounded-full px-4 text-xs font-extrabold disabled:opacity-50 ${active ? "border border-danger/40 text-danger" : "bg-forest text-white"}`}
    >
      {active ? "Suspendre" : "Activer"}
    </button>
  );
}
