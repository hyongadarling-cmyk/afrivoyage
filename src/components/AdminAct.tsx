"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

async function send(body: Record<string, unknown>): Promise<string | null> {
  const response = await fetch("/api/admin", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return response.ok ? null : (data.error ?? "Erreur");
}

const TONES = {
  ok: "bg-forest text-white",
  danger: "border border-danger/40 text-danger",
  plain: "border border-ink/15 text-ink",
};

/* Bouton d'action admin. askNote : demande un motif (obligatoire) avant d'envoyer, ex. refus d'un dossier. */
export function AdminAct({ label, body, tone = "plain", askNote }: { label: string; body: Record<string, unknown>; tone?: keyof typeof TONES; askNote?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          let note: string | undefined;
          if (askNote) {
            const answer = window.prompt(askNote);
            if (!answer?.trim()) return;
            note = answer.trim();
          }
          setBusy(true);
          setError(await send({ ...body, note }));
          setBusy(false);
          router.refresh();
        }}
        className={`h-9 shrink-0 rounded-full px-4 text-xs font-extrabold disabled:opacity-50 ${TONES[tone]}`}
      >
        {label}
      </button>
      {error && <span className="max-w-[220px] text-right text-[11px] font-bold text-danger">{error}</span>}
    </span>
  );
}

export function CityForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [region, setRegion] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="mt-3 flex flex-wrap gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const err = await send({ action: "city-add", name, region });
        setError(err);
        if (!err) {
          setName("");
          setRegion("");
          router.refresh();
        }
      }}
    >
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ville" className="h-10 min-w-0 flex-1 rounded-xl border border-ink/15 bg-paper px-3 text-sm" />
      <input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Région" className="h-10 min-w-0 flex-1 rounded-xl border border-ink/15 bg-paper px-3 text-sm" />
      <button className="h-10 rounded-xl bg-orange px-4 text-sm font-extrabold text-white">Ajouter</button>
      {error && <p className="w-full text-xs font-bold text-danger">{error}</p>}
    </form>
  );
}

export function PayoutForm({ agencyId, available }: { agencyId: number; available: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(available));
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="h-9 rounded-full bg-orange px-4 text-xs font-extrabold text-white">Enregistrer un virement</button>;
  return (
    <form
      className="flex w-full flex-wrap items-center justify-end gap-2"
      onSubmit={async (event) => {
        event.preventDefault();
        const err = await send({ action: "payout-add", id: agencyId, amount: Number(amount), reference });
        setError(err);
        if (!err) {
          setOpen(false);
          router.refresh();
        }
      }}
    >
      <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="h-9 w-28 rounded-xl border border-ink/15 bg-paper px-2 text-xs" aria-label="Montant" />
      <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Réf. transaction" className="h-9 w-40 rounded-xl border border-ink/15 bg-paper px-2 text-xs" />
      <button className="h-9 rounded-full bg-forest px-4 text-xs font-extrabold text-white">Valider</button>
      {error && <p className="w-full text-right text-[11px] font-bold text-danger">{error}</p>}
    </form>
  );
}
