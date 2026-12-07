"use client";

import { DEMO } from "@/lib/demo";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertIcon, CheckIcon, ChevronIcon, LockIcon, PhoneIcon, ShieldIcon, WalletIcon } from "@/components/Icons";
import { cn, fcfa, fmtDayLong, fmtTime } from "@/lib/utils";

export type PaymentSummary = {
  ref: string;
  totalFcfa: number;
  insuranceFcfa: number;
  commissionFcfa: number;
  seats: string[];
  passengerName: string;
  origin: string;
  destination: string;
  departAt: string;
  arriveAt: string;
  agencyName: string;
  agencyCity?: string;
  bookerName?: string;
  boardingPoint?: string;
  passengerPhone?: string;
  vehicleLabel: string;
  plate: string;
  roundTrip: boolean;
  defaultPhone: string;
};

const METHODS = [
  {
    key: "mtn",
    name: "MTN Mobile Money",
    hint: "USSD *126# ou confirmation push",
    color: "#FFCC00",
    text: "#14201a",
  },
  {
    key: "orange",
    name: "Orange Money",
    hint: "OTP envoyé par SMS",
    color: "#FF6E00",
    text: "#fffdf9",
  },
  {
    key: "card",
    name: "Carte bancaire",
    hint: "Visa / Mastercard via CinetPay",
    color: "#14201a",
    text: "#fffdf9",
  },
] as const;

const STEPS = [
  "Demande de paiement envoyée à CinetPay",
  "Composez votre code secret sur votre téléphone",
  "Confirmation de l'opérateur et émission des billets",
];

export function PaymentFlow({ summary, bookingId }: { summary: PaymentSummary; bookingId: number }) {
  const router = useRouter();
  const [method, setMethod] = useState<string>("mtn");
  const [phone, setPhone] = useState(summary.defaultPhone || "");
  const [stage, setStage] = useState<"form" | "processing" | "success" | "error">("form");
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<string>("");

  async function pay(simulateFailure = false) {
    if (method !== "card" && phone.replace(/\D/g, "").length < 9) {
      setError("Saisissez le numéro Mobile Money qui recevra la demande de paiement.");
      return;
    }
    setError(null);
    setStage("processing");
    setStep(0);
    const timer1 = window.setTimeout(() => setStep(1), 900);
    const timer2 = window.setTimeout(() => setStep(2), 1900);

    const response = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bookingId, method, phone, kind: "pay", simulateFailure }),
    });
    const data = await response.json();
    window.clearTimeout(timer1);
    window.clearTimeout(timer2);
    if (response.ok && data.redirectUrl) {
      window.location.href = data.redirectUrl;
      return;
    }

    if (!response.ok || data.ok === false) {
      setStage("error");
      setError(
        data.error ??
          "Le paiement a été refusé par l'opérateur. Aucun débit n'a été effectué et vos sièges ont été libérés.",
      );
      return;
    }
    setReceipt(data.payment?.smsReceipt ?? "");
    setStage("success");
  }

  if (stage === "success") {
    return (
      <div className="mx-auto max-w-2xl rounded-[30px] border border-forest/30 bg-paper p-8 text-center shadow-[0_40px_90px_-60px_rgba(20,32,26,.8)]">
        <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-forest text-paper">
          <CheckIcon className="h-10 w-10" />
        </span>
        <h2 className="mt-6 font-display text-3xl font-extrabold tracking-tight">Paiement confirmé</h2>
        <p className="mt-2 text-sm text-ink-soft">
          {fcfa(summary.totalFcfa)} via {METHODS.find((m) => m.key === method)?.name} · référence {summary.ref}
        </p>

        <div className="mt-6 rounded-2xl border border-ink/12 bg-ink p-4 text-left font-mono text-[11px] leading-relaxed text-sand">
          <p className="mb-2 flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold">
            <PhoneIcon className="h-3.5 w-3.5" /> Reçu SMS (reçu même sans internet)
          </p>
          {receipt || `AfriVoyage: paiement confirme. Reservation ${summary.ref}.`}
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {summary.seats.map((seat) => (
            <div key={seat} className="rounded-2xl border border-ink/12 bg-sand/60 p-4 text-left">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Siège {seat}</p>
              <p className="mt-1 font-display text-sm font-extrabold">{summary.passengerName}</p>
              <p className="mt-1 text-xs text-ink-soft">
                {summary.origin} → {summary.destination} · {fmtDayLong(summary.departAt)} {fmtTime(summary.departAt)}
              </p>
            </div>
          ))}
        </div>

        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link
            href={`/billet/${summary.ref}`}
            className="inline-flex items-center gap-2 rounded-full bg-orange px-6 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-ember"
          >
            Voir mon billet QR <ChevronIcon className="h-4 w-4" />
          </Link>
          <Link
            href="/mes-voyages"
            className="inline-flex items-center gap-2 rounded-full border border-ink/15 px-6 py-3 font-display text-sm font-extrabold transition hover:border-forest hover:text-forest"
          >
            Mes voyages
          </Link>
        </div>
      </div>
    );
  }

  if (stage === "processing") {
    return (
      <div className="mx-auto max-w-2xl rounded-[30px] border border-ink/12 bg-paper p-8 shadow-[0_40px_90px_-60px_rgba(20,32,26,.8)]">
        <div className="flex items-center gap-4">
          <span className="relative grid h-14 w-14 place-items-center rounded-full bg-orange/15">
            <WalletIcon className="h-7 w-7 text-orange" />
            <span className="absolute inset-0 rounded-full" style={{ animation: "var(--animate-pulse-ring)" }} />
          </span>
          <div>
            <h2 className="font-display text-xl font-extrabold">Paiement en cours…</h2>
            <p className="mt-1 text-sm text-ink-soft">
              Ne fermez pas cette page. {fcfa(summary.totalFcfa)} · {METHODS.find((m) => m.key === method)?.name}
            </p>
          </div>
        </div>
        <ol className="mt-7 space-y-3">
          {STEPS.map((label, index) => (
            <li
              key={label}
              className={cn(
                "flex items-center gap-3 rounded-2xl border p-3.5 text-sm transition-all duration-500",
                index < step
                  ? "border-forest/30 bg-forest/8 text-forest"
                  : index === step
                    ? "border-orange/40 bg-orange/8 text-ember"
                    : "border-ink/10 bg-sand/40 text-ink-soft/60",
              )}
            >
              <span
                className={cn(
                  "grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold",
                  index < step ? "bg-forest text-paper" : index === step ? "bg-orange text-paper" : "bg-clay",
                )}
              >
                {index < step ? <CheckIcon className="h-4 w-4" /> : index + 1}
              </span>
              {label}
            </li>
          ))}
        </ol>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.05fr_.95fr] lg:items-start">
      <div className="rounded-[30px] border border-ink/12 bg-paper p-6 shadow-[0_30px_70px_-52px_rgba(20,32,26,.8)]">
        <h2 className="font-display text-2xl font-extrabold tracking-tight">Paiement sécurisé dans l'app</h2>
        <p className="mt-2 text-sm leading-relaxed text-ink-soft">
          Choisissez votre moyen de paiement. La transaction passe par CinetPay, chiffrée en transit et au repos. Aucun
          paiement hors de l'application n'est accepté : c'est ce qui élimine les faux billets et les litiges.
        </p>

        <div className="mt-6 grid gap-3">
          {METHODS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setMethod(item.key)}
              className={cn(
                "flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition",
                method === item.key ? "border-orange bg-orange/6" : "border-ink/10 bg-sand/40 hover:border-ink/30",
              )}
            >
              <span
                className="grid h-12 w-12 shrink-0 place-items-center rounded-xl font-display text-xs font-extrabold"
                style={{ backgroundColor: item.color, color: item.text }}
              >
                {item.key === "card" ? <WalletIcon className="h-5 w-5" /> : item.name.split(" ")[0]}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-sm font-extrabold">{item.name}</span>
                <span className="mt-0.5 block text-xs text-ink-soft">{item.hint}</span>
              </span>
              <span
                className={cn(
                  "grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition",
                  method === item.key ? "border-orange bg-orange text-paper" : "border-ink/20",
                )}
              >
                {method === item.key && <CheckIcon className="h-3.5 w-3.5" />}
              </span>
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2">
            <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
              {method === "card" ? "Numéro de carte" : "Numéro Mobile Money"}
            </span>
            <input
              value={method === "card" ? "4539 •••• •••• 7412" : phone}
              onChange={(event) => setPhone(event.target.value)}
              readOnly={method === "card"}
              placeholder="+237 6 99 00 11 22"
              className={cn(
                "h-12 w-full rounded-xl border px-4 text-sm font-semibold outline-none transition focus:border-orange focus:bg-paper",
                method === "card" ? "border-ink/10 bg-clay/50 text-ink-soft" : "border-ink/12 bg-sand/50",
              )}
            />
          </label>
        </div>

        {error && (
          <p className="mt-4 flex items-start gap-2 rounded-2xl border border-danger/35 bg-danger/8 p-3.5 text-sm font-semibold text-danger">
            <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => pay(false)}
            className="inline-flex items-center gap-2 rounded-full bg-orange px-7 py-3.5 font-display text-sm font-extrabold text-paper shadow-[0_18px_34px_-18px_rgba(255,110,0,.95)] transition hover:bg-ember active:scale-[.98]"
          >
            <LockIcon className="h-4 w-4" />
            Payer maintenant · {fcfa(summary.totalFcfa)}
          </button>
          {DEMO && (
          <button
            type="button"
            onClick={() => pay(true)}
            className="rounded-full border border-ink/15 px-5 py-3.5 font-display text-sm font-bold text-ink-soft transition hover:border-danger hover:text-danger"
          >
            Simuler un échec opérateur
          </button>
          )}
        </div>

        {stage === "error" && (
          <div className="mt-4 rounded-2xl border border-ink/12 bg-sand/60 p-4 text-sm text-ink-soft">
            <p className="font-display text-sm font-extrabold text-ink">Que s'est-il passé ?</p>
            <p className="mt-1.5 leading-relaxed">
              Le statut de la transaction est passé à <strong>échouée</strong>. Vos sièges ont été libérés immédiatement,
              aucun débit n'a été effectué et la réservation {summary.ref} est fermée. Vous pouvez relancer une recherche
              et réserver à nouveau : l'historique garde la trace de la tentative.
            </p>
            <Link href="/recherche" className="mt-3 inline-flex items-center gap-1.5 font-bold text-forest hover:text-orange">
              Chercher un autre départ <ChevronIcon className="h-4 w-4" />
            </Link>
          </div>
        )}

        <p className="mt-5 flex items-center gap-2 text-[11px] font-semibold text-ink-soft">
          <ShieldIcon className="h-4 w-4 text-forest" />
          Paiement sécurisé par CinetPay · 3-D Secure sur carte · aucune donnée bancaire stockée sur nos serveurs.
        </p>
      </div>

      <div className="rounded-[30px] border border-ink/12 bg-ink p-6 text-sand lg:sticky lg:top-28">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-sand/50">Récapitulatif relu</p>
        <h3 className="mt-3 font-display text-2xl font-extrabold leading-tight text-paper">
          {summary.origin} <span className="text-orange">→</span> {summary.destination}
        </h3>
        <p className="mt-2 text-sm text-sand/65">
          {fmtDayLong(summary.departAt)} · départ {fmtTime(summary.departAt)} · arrivée {fmtTime(summary.arriveAt)}
        </p>

        <dl className="mt-6 space-y-2.5 border-t border-sand/12 pt-5 text-sm">
          <Line label="Agence" value={`${summary.agencyName}${summary.agencyCity ? ` · ${summary.agencyCity}` : ""}`} />
          {summary.boardingPoint && <Line label="Point d'embarquement" value={summary.boardingPoint} />}
          <Line label="Réservé par" value={summary.bookerName ?? "—"} />
          <Line label="Téléphone du passager" value={summary.passengerPhone || "—"} />
          <Line label="Statut" value="En attente de paiement" tone="gold" />
          <Line label="Bus" value={`${summary.vehicleLabel} · ${summary.plate}`} />
          <Line label={`Sièges (${summary.seats.length})`} value={summary.seats.join(", ")} />
          <Line label="Passager" value={summary.passengerName} />
          {summary.insuranceFcfa > 0 && <Line label="Assurance voyage" value={fcfa(summary.insuranceFcfa)} />}
          {summary.roundTrip && <Line label="Aller-retour" value="activé" tone="gold" />}
          <Line label="Commission plateforme (5 %)" value={fcfa(summary.commissionFcfa)} tone="muted" />
        </dl>

        <div className="mt-6 flex items-end justify-between border-t border-sand/15 pt-5">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-sand/50">Total à payer</p>
          <p className="font-display text-3xl font-extrabold leading-none text-gold">{fcfa(summary.totalFcfa)}</p>
        </div>

        <ul className="mt-6 space-y-2 text-[11px] leading-snug text-sand/55">
          <li>· Un billet QR unique par passager est émis dès la confirmation.</li>
          <li>· Reçu SMS instantané, valable sans connexion internet.</li>
          <li>· Annulation gratuite jusqu'à 24 h avant le départ.</li>
        </ul>
      </div>
    </div>
  );
}

function Line({ label, value, tone }: { label: string; value: string; tone?: "gold" | "muted" }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className={cn("text-sand/55", tone === "muted" && "text-sand/40")}>{label}</dt>
      <dd className={cn("text-right font-display font-extrabold text-paper", tone === "gold" && "text-gold")}>{value}</dd>
    </div>
  );
}
