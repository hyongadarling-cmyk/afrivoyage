"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Trip = { id: number; departAt: string; origin: string; destination: string; plate: string };
type Pax = { code: string; name: string; seat: string; checked: boolean; branch?: string | null };
type Manifest = { tripId: number; fetchedAt: string; passengers: Pax[]; counter: Array<{ name: string; seat: string }> };
type Queued = { code: string; at: string };
type Result = { ok: boolean; title: string; detail?: string };

const MKEY = "av-manifest-";
const QKEY = "av-queue";
const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage plein ou bloqué */
  }
};
const hhmm = (iso: string) => new Date(new Date(iso).getTime() + 3600000).toISOString().slice(11, 16);

export function BoardingScanner() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripId, setTripId] = useState(0);
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [queue, setQueue] = useState<Queued[]>([]);
  const [online, setOnline] = useState(true);
  const [result, setResult] = useState<Result | null>(null);
  const [manual, setManual] = useState("");
  const [camera, setCamera] = useState(false);
  const [error, setError] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastScan = useRef({ code: "", at: 0 });
  const manifestRef = useRef<Manifest | null>(null);
  manifestRef.current = manifest;

  useEffect(() => {
    setQueue(read<Queued[]>(QKEY, []));
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    fetch("/api/agency?tool=boarding-trips").then((r) => r.json()).then((d) => setTrips(d.trips ?? [])).catch(() => setError("Départs non chargés (hors ligne ?)."));
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => {
    if (tripId) setManifest(read<Manifest | null>(MKEY + tripId, null));
  }, [tripId]);

  const download = async () => {
    setError("");
    const response = await fetch(`/api/agency?tool=manifest&tripId=${tripId}`).catch(() => null);
    if (!response?.ok) return setError("Impossible de télécharger la liste : vérifiez le réseau.");
    const data = (await response.json()) as Manifest;
    write(MKEY + tripId, data);
    setManifest(data);
  };

  const sync = useCallback(async () => {
    const pending = read<Queued[]>(QKEY, []);
    if (!pending.length) return;
    const response = await fetch("/api/agency", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "sync-checkins", items: pending }) }).catch(() => null);
    if (!response?.ok) return;
    /* On retire tout ce que le serveur a traité (accepté, ou déjà validé) ; le reste est conservé */
    write(QKEY, []);
    setQueue([]);
  }, []);

  useEffect(() => {
    if (online) sync();
  }, [online, sync]);

  const check = useCallback(
    (raw: string) => {
      const code = (raw.startsWith("AFRIVOYAGE|") ? raw.split("|")[1] : raw).trim().toUpperCase();
      const now = Date.now();
      if (!code || (lastScan.current.code === code && now - lastScan.current.at < 3000)) return;
      lastScan.current = { code, at: now };
      const m = manifestRef.current;
      if (!m) return setResult({ ok: false, title: "Téléchargez d'abord la liste du départ" });
      const pax = m.passengers.find((p) => p.code.toUpperCase() === code);
      if (!pax) return setResult({ ok: false, title: "Billet inconnu pour ce départ", detail: code });
      if (pax.checked) return setResult({ ok: false, title: "Déjà embarqué", detail: `${pax.name} · siège ${pax.seat}` });
      pax.checked = true;
      write(MKEY + m.tripId, m);
      setManifest({ ...m });
      const next = [...read<Queued[]>(QKEY, []), { code, at: new Date().toISOString() }];
      write(QKEY, next);
      setQueue(next);
      setResult({ ok: true, title: "Embarquement autorisé", detail: `${pax.name} · siège ${pax.seat}${pax.branch ? ` · monté à ${pax.branch}` : ""}` });
      if (navigator.onLine) sync();
    },
    [sync],
  );

  useEffect(() => {
    if (!camera) return;
    let stream: MediaStream | undefined;
    let timer: ReturnType<typeof setInterval> | undefined;
    (async () => {
      const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<Array<{ rawValue: string }>> } }).BarcodeDetector;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        let detect: () => Promise<string | null>;
        if (Detector) {
          const detector = new Detector({ formats: ["qr_code"] });
          detect = async () => {
            if (!videoRef.current) return null;
            const found = await detector.detect(videoRef.current).catch(() => []);
            return found[0]?.rawValue ?? null;
          };
        } else {
          /* iPhone, Firefox, ordinateurs : lecture du QR image par image avec jsQR */
          const jsQR = (await import("jsqr")).default;
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          detect = async () => {
            const v = videoRef.current;
            if (!v || !v.videoWidth || !ctx) return null;
            const width = Math.min(640, v.videoWidth);
            const height = Math.round((v.videoHeight * width) / v.videoWidth);
            canvas.width = width;
            canvas.height = height;
            ctx.drawImage(v, 0, 0, width, height);
            const img = ctx.getImageData(0, 0, width, height);
            return jsQR(img.data, width, height, { inversionAttempts: "dontInvert" })?.data ?? null;
          };
        }
        timer = setInterval(async () => {
          const code = await detect();
          if (code) check(code);
        }, 350);
      } catch {
        setError("Caméra refusée ou indisponible : autorisez la caméra dans le navigateur (cadenas de la barre d'adresse), ou saisissez le code du billet.");
        setCamera(false);
      }
    })();
    return () => {
      if (timer) clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [camera, check]);

  const boarded = manifest?.passengers.filter((p) => p.checked).length ?? 0;
  const total = (manifest?.passengers.length ?? 0) + (manifest?.counter.length ?? 0);

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <h1 className="font-display text-2xl font-extrabold text-ink">Embarquement</h1>
      <p className={`rounded-xl px-3 py-2 text-xs font-bold ${online ? "bg-forest/10 text-forest" : "bg-orange/15 text-ink"}`}>
        {online ? "En ligne" : "Hors ligne : le scan continue, tout sera synchronisé au retour du réseau."} {queue.length > 0 && `· ${queue.length} validation(s) à synchroniser`}
      </p>
      <select value={tripId} onChange={(e) => setTripId(Number(e.target.value))} className="h-12 w-full rounded-xl border border-ink/15 bg-white px-3 text-sm">
        <option value={0}>Choisir le départ…</option>
        {trips.map((t) => <option key={t.id} value={t.id}>{hhmm(t.departAt)} · {t.origin} → {t.destination} · {t.plate}</option>)}
      </select>
      {tripId > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">{manifest ? `Liste chargée à ${hhmm(manifest.fetchedAt)} · ${boarded}/${manifest.passengers.length} embarqués${manifest.counter.length ? ` · ${manifest.counter.length} guichet` : ""}` : "Liste non téléchargée"}</p>
          <button type="button" onClick={download} className="h-10 shrink-0 rounded-full bg-forest px-4 text-xs font-extrabold text-white">{manifest ? "Actualiser" : "Télécharger"}</button>
        </div>
      )}
      {error && <p className="rounded-xl bg-danger/10 p-3 text-sm font-bold text-danger">{error}</p>}
      {manifest && (
        <>
          <button type="button" onClick={() => setCamera((c) => !c)} className="h-12 w-full rounded-full bg-orange text-sm font-extrabold text-white">{camera ? "Arrêter la caméra" : "Scanner un billet"}</button>
          {camera && <video ref={videoRef} muted playsInline className="aspect-square w-full rounded-2xl bg-ink object-cover" />}
          <form onSubmit={(e) => { e.preventDefault(); check(manual); setManual(""); }} className="flex gap-2">
            <input value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Code du billet" className="h-11 min-w-0 flex-1 rounded-xl border border-ink/15 bg-white px-3 text-sm" />
            <button className="h-11 rounded-xl bg-ink px-4 text-sm font-extrabold text-white">OK</button>
          </form>
        </>
      )}
      {result && (
        <div className={`rounded-2xl border p-4 ${result.ok ? "border-forest/40 bg-forest/10" : "border-danger/40 bg-danger/10"}`}>
          <p className={`font-display text-lg font-extrabold ${result.ok ? "text-forest" : "text-danger"}`}>{result.ok ? "✓ " : "✕ "}{result.title}</p>
          {result.detail && <p className="mt-1 text-sm text-ink">{result.detail}</p>}
        </div>
      )}
      {manifest && manifest.counter.length > 0 && (
        <p className="text-xs text-ink-soft">Passagers guichet (sans QR) : {manifest.counter.map((c) => `${c.seat} ${c.name}`).join(" · ")}</p>
      )}
    </div>
  );
}
