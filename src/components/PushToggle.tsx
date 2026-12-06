"use client";

import { useEffect, useState } from "react";

const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;

function toBytes(base64: string) {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/* Active les notifications du téléphone (gratuit, fonctionne même app fermée) */
export function PushToggle() {
  const [state, setState] = useState<"unsupported" | "off" | "on" | "denied">("off");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!KEY || !("serviceWorker" in navigator) || !("PushManager" in window)) return setState("unsupported");
    if (Notification.permission === "denied") return setState("denied");
    navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription()).then((sub) => setState(sub ? "on" : "off")).catch(() => setState("off"));
  }, []);
  if (state === "unsupported") return null;
  return (
    <div className="mt-3 rounded-2xl bg-orange/15 p-4 ring-1 ring-orange/40">
      <p className="text-sm font-extrabold text-ink">🔔 Notifications sur votre téléphone</p>
      <p className="mt-1 text-xs text-ink-soft">{state === "on" ? "Activées : vous êtes prévenu des messages, confirmations et retards, même app fermée." : state === "denied" ? "Bloquées dans les réglages du navigateur : autorisez-les pour ce site." : "Recevez gratuitement les réponses des hôtels et agences, les rappels et les retards. Sur iPhone, installez d'abord l'app sur l'écran d'accueil."}</p>
      {state !== "denied" && (
        <button
          type="button"
          disabled={busy}
          onClick={async () => {
            setBusy(true);
            try {
              const reg = await navigator.serviceWorker.ready;
              if (state === "on") {
                const sub = await reg.pushManager.getSubscription();
                if (sub) {
                  await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "unsubscribe", endpoint: sub.endpoint }) });
                  await sub.unsubscribe();
                }
                setState("off");
              } else {
                const permission = await Notification.requestPermission();
                if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
                const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(KEY!) });
                const r = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subscription: sub.toJSON() }) });
                setState(r.ok ? "on" : "off");
              }
            } finally {
              setBusy(false);
            }
          }}
          className="mt-3 h-10 rounded-full bg-ink px-5 text-xs font-extrabold text-orange disabled:opacity-50"
        >
          {state === "on" ? "Désactiver" : "Activer les notifications"}
        </button>
      )}
    </div>
  );
}
