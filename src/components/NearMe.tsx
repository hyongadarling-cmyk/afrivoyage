"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function NearMe() {
  const router = useRouter();
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  function go() {
    if (!("geolocation" in navigator)) return setMsg("Votre téléphone ne permet pas la localisation.");
    setBusy(true);
    setMsg("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        router.push(`/agences?lat=${pos.coords.latitude.toFixed(4)}&lng=${pos.coords.longitude.toFixed(4)}`);
        setBusy(false);
      },
      () => {
        setBusy(false);
        setMsg("Localisation refusée : choisissez votre ville dans la liste.");
      },
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }
  return (
    <div>
      <button type="button" onClick={go} disabled={busy} className="rounded-full bg-gold px-4 py-2 text-xs font-extrabold text-ink disabled:opacity-60">
        {busy ? "Localisation…" : "📍 Près de moi"}
      </button>
      {msg ? <p className="mt-1 text-xs text-sand/80">{msg}</p> : null}
    </div>
  );
}
