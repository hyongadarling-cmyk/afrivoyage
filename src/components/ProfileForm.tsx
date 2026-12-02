"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { AlertIcon, CameraIcon, CheckIcon, SparkIcon, StarIcon, UsersIcon } from "@/components/Icons";
import { cn, fcfa } from "@/lib/utils";

export type ProfileData = {
  name: string;
  phone: string | null;
  seatPreference: string | null;
  language: string;
  favoriteAgency: string | null;
  trustedContactName: string | null;
  trustedContactPhone: string | null;
  frequentMember: boolean;
  selfieRef: string | null;
  loyaltyPoints: number;
  tripsCount: number;
};

const SEATS = [
  { key: "fenetre", label: "Fenêtre", hint: "Pour regarder la route" },
  { key: "couloir", label: "Couloir", hint: "Pour se lever facilement" },
  { key: "avant", label: "Zone avant", hint: "Descente rapide, premium" },
  { key: "arriere", label: "Zone arrière", hint: "Tarif le plus doux" },
];

export function ProfileForm({ profile, agencies }: { profile: ProfileData; agencies: string[] }) {
  const router = useRouter();
  const [form, setForm] = useState(profile);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function send(payload: Record<string, unknown>, okText: string, key: string) {
    setBusy(key);
    setMessage(null);
    const response = await fetch("/api/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    setBusy(null);
    if (!response.ok) {
      setMessage({ tone: "error", text: data.error ?? "Mise à jour impossible." });
      return;
    }
    setForm(data.user);
    setMessage({ tone: "ok", text: okText });
    router.refresh();
  }

  const nextFree = 10 - (form.tripsCount % 10);

  return (
    <div className="space-y-6">
      {message && (
        <p
          className={cn(
            "flex items-start gap-2 rounded-2xl border p-3.5 text-sm font-semibold",
            message.tone === "ok" ? "border-forest/30 bg-forest/8 text-forest" : "border-danger/30 bg-danger/8 text-danger",
          )}
        >
          {message.tone === "ok" ? <CheckIcon className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertIcon className="mt-0.5 h-4 w-4 shrink-0" />}
          {message.text}
        </p>
      )}

      {/* identité */}
      <section className="rounded-[26px] border border-ink/12 bg-paper p-6">
        <h2 className="font-display text-lg font-extrabold">Identité & contact</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Nom complet</span>
            <input
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Téléphone (reçu SMS)</span>
            <input
              value={form.phone ?? ""}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
              placeholder="+237 6 99 00 11 22"
              className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() => send({ name: form.name, phone: form.phone }, "Profil mis à jour. AfriVoyage IA retient ces préférences.", "identity")}
          disabled={busy === "identity"}
          className="mt-4 rounded-full bg-ink px-5 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-forest disabled:opacity-60"
        >
          Enregistrer
        </button>
      </section>

      {/* préférences IA */}
      <section className="rounded-[26px] border border-ink/12 bg-paper p-6">
        <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">
          <SparkIcon className="h-4 w-4" /> Mémoire d'AfriVoyage IA
        </p>
        <h2 className="mt-2 font-display text-lg font-extrabold">Préférences retenues</h2>
        <p className="mt-1.5 text-sm text-ink-soft">
          L'assistante utilise ces informations pour vous proposer directement le bon siège, la bonne agence et la bonne
          langue, sans redemander à chaque réservation.
        </p>

        <div className="mt-5 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {SEATS.map((seat) => (
            <button
              key={seat.key}
              type="button"
              onClick={() => send({ seatPreference: seat.key }, `Siège préféré enregistré : ${seat.label}.`, `seat-${seat.key}`)}
              className={cn(
                "rounded-2xl border-2 p-4 text-left transition",
                form.seatPreference === seat.key ? "border-orange bg-orange/8" : "border-ink/10 bg-sand/40 hover:border-ink/25",
              )}
            >
              <p className="font-display text-sm font-extrabold">{seat.label}</p>
              <p className="mt-1 text-xs text-ink-soft">{seat.hint}</p>
              {form.seatPreference === seat.key && <p className="mt-2 text-[10px] font-extrabold uppercase tracking-wide text-ember">Actif</p>}
            </button>
          ))}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Agence favorite</span>
            <select
              value={form.favoriteAgency ?? ""}
              onChange={(event) => send({ favoriteAgency: event.target.value }, "Agence favorite mémorisée.", "agency")}
              className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
            >
              <option value="">Aucune préférence</option>
              {agencies.map((agency) => (
                <option key={agency} value={agency}>
                  {agency}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Langue</span>
            <select
              value={form.language}
              onChange={(event) => send({ language: event.target.value }, "Langue mise à jour (traduction V3 préparée).", "lang")}
              className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
            >
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>
      </section>

      {/* contact de confiance */}
      <section className="rounded-[26px] border border-ink/12 bg-paper p-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-extrabold">
          <UsersIcon className="h-5 w-5 text-forest" /> Contact de confiance
        </h2>
        <p className="mt-1.5 text-sm text-ink-soft">
          Il reçoit l'itinéraire partagé, la notification d'arrivée en ville et l'alerte SOS avec votre position GPS.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Nom</span>
            <input
              value={form.trustedContactName ?? ""}
              onChange={(event) => setForm({ ...form, trustedContactName: event.target.value })}
              placeholder="Maman Rosine"
              className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
            />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">Numéro</span>
            <input
              value={form.trustedContactPhone ?? ""}
              onChange={(event) => setForm({ ...form, trustedContactPhone: event.target.value })}
              placeholder="+237 6 77 45 12 09"
              className="h-11 w-full rounded-xl border border-ink/12 bg-sand/50 px-3 text-sm font-semibold outline-none focus:border-orange"
            />
          </label>
        </div>
        <button
          type="button"
          onClick={() =>
            send(
              { trustedContactName: form.trustedContactName, trustedContactPhone: form.trustedContactPhone },
              "Contact de confiance enregistré : il sera prévenu automatiquement à chaque voyage.",
              "contact",
            )
          }
          disabled={busy === "contact"}
          className="mt-4 rounded-full bg-forest px-5 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-moss disabled:opacity-60"
        >
          Enregistrer le contact
        </button>
      </section>

      {/* biométrie + abonnement + fidélité */}
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-[26px] border border-ink/12 bg-paper p-6">
          <p className="flex items-center gap-2 font-display text-sm font-extrabold">
            <CameraIcon className="h-4 w-4 text-orange" /> Selfie de contrôle
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            Pris une seule fois, il s'affiche au chauffeur lors du scan du QR. Personne ne peut voyager avec le billet
            d'un autre.
          </p>
          <p className="mt-3 font-mono text-xs font-bold text-forest">{form.selfieRef ?? "Aucun selfie enregistré"}</p>
          <button
            type="button"
            onClick={() => send({ action: "selfie" }, "Selfie enregistré. Il sera présenté au scan du QR.", "selfie")}
            disabled={busy === "selfie"}
            className="mt-3 rounded-full border border-ink/15 px-4 py-2.5 font-display text-xs font-extrabold transition hover:border-orange hover:text-ember disabled:opacity-60"
          >
            {form.selfieRef ? "Reprendre le selfie" : "Prendre mon selfie"}
          </button>
        </section>

        <section className="rounded-[26px] border border-gold/40 bg-gold/10 p-6">
          <p className="flex items-center gap-2 font-display text-sm font-extrabold">
            <StarIcon className="h-4 w-4 text-[#8a5c11]" /> Voyageur fréquent
          </p>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">
            {form.frequentMember
              ? "Abonnement actif : −10 % automatiques et zones premium 24 h avant tout le monde."
              : "2 500 FCFA/mois : −10 % automatiques, accès prioritaire aux zones avant, partage d'itinéraire permanent."}
          </p>
          <button
            type="button"
            onClick={() =>
              send(
                { action: form.frequentMember ? "unsubscribe" : "subscribe" },
                form.frequentMember ? "Abonnement résilié, vos points sont conservés." : "Bienvenue dans le club Voyageur fréquent ⭐",
                "sub",
              )
            }
            disabled={busy === "sub"}
            className={cn(
              "mt-3 rounded-full px-4 py-2.5 font-display text-xs font-extrabold transition disabled:opacity-60",
              form.frequentMember ? "border border-ink/20 text-ink-soft hover:border-danger hover:text-danger" : "bg-ink text-paper hover:bg-forest",
            )}
          >
            {form.frequentMember ? "Résilier l'abonnement" : `S'abonner · ${fcfa(2500)}/mois`}
          </button>
        </section>

        <section className="rounded-[26px] border border-forest/25 bg-forest/8 p-6">
          <p className="font-display text-sm font-extrabold text-forest">AfriRewards</p>
          <p className="mt-2 font-display text-3xl font-extrabold leading-none">{form.loyaltyPoints} pts</p>
          <p className="mt-1.5 text-sm text-ink-soft">
            {form.tripsCount} voyages validés · encore {nextFree} avant le trajet offert
          </p>
          <div className="mt-4 flex items-center gap-1.5">
            {Array.from({ length: 10 }).map((_, index) => (
              <span
                key={index}
                className={cn("h-6 flex-1 rounded-md", index < form.tripsCount % 10 || (form.tripsCount > 0 && form.tripsCount % 10 === 0 && index < 10) ? "bg-forest" : "border border-ink/15 bg-paper")}
              />
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-[26px] border border-danger/25 bg-paper p-5 sm:p-6">
        <h2 className="font-display text-lg font-extrabold">Session</h2>
        <p className="mt-1 text-sm text-ink-soft">Changez de compte ou protégez votre téléphone en vous déconnectant.</p>
        <button
          type="button"
          onClick={async () => {
            await fetch("/api/auth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "logout" }),
            });
            router.push("/connexion");
            router.refresh();
          }}
          className="mt-4 h-11 w-full rounded-xl border border-danger/40 px-5 font-display text-sm font-extrabold text-danger sm:w-auto"
        >
          Se déconnecter
        </button>
      </section>
    </div>
  );
}
