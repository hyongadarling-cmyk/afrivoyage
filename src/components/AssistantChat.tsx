"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  BusIcon,
  ChatIcon,
  ChevronIcon,
  ClockIcon,
  PinIcon,
  ShieldIcon,
  SparkIcon,
  StarIcon,
  UsersIcon,
} from "@/components/Icons";
import { cn, durationLabel, fcfa, fmtTime, scoreColor } from "@/lib/utils";

type TripLite = {
  id: number;
  departAt: string;
  arriveAt: string;
  priceFcfa: number;
  safetyScore: number;
  seatsFree: number;
  origin: string;
  destination: string;
  agencyName: string;
  agencyInitials: string;
  agencyColor: string;
  certified: boolean;
  rating: number;
  vehicleLabel: string;
  amenities: string[];
  zones: Record<string, { free: number; total: number; closed: boolean }>;
};

type Message = {
  id: number;
  role: "user" | "ai";
  text: string;
  trips?: TripLite[];
  suggestions?: string[];
  memory?: string[];
};

const QUICK_PROMPTS = [
  "Je veux aller à Yaoundé demain",
  "Je dois être à Douala avant 9h vendredi",
  "Quelle agence est la moins chère pour Bafoussam ?",
  "Trajet Douala → Kribi ce week-end pour 4 personnes",
  "Politique de bagages et remboursement",
  "Quel est le classement des agences ?",
];

function renderRich(text: string) {
  return text.split("\n").map((line, lineIndex) => (
    <span key={lineIndex} className="block">
      {line.split(/(\*\*[^*]+\*\*)/g).map((part, index) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={index} className="font-extrabold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
      {lineIndex < text.split("\n").length - 1 && <br />}
    </span>
  ));
}

export function AssistantChat({ memory = [] as string[] }: { memory?: string[] }) {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: "ai",
      text:
        "Bonjour 👋 Je suis **AfriVoyage IA**, votre conseillère de voyage.\n\nDites-moi où vous allez et quand — par exemple « **Je dois être à Yaoundé avant 9h demain** ». Je compare les agences, les prix, la durée, le confort et le score sécurité, puis je vous accompagne jusqu'à la réservation.\n\nJe connais les 12 villes desservies, les horaires, les tarifs, les règles de bagages, les points d'embarquement et les politiques de remboursement de chaque agence.",
      suggestions: QUICK_PROMPTS.slice(0, 4),
    },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [remembered, setRemembered] = useState<string[]>(memory);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const userMessage: Message = { id: Date.now(), role: "user", text: content };
    setMessages((current) => [...current, userMessage]);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: content }),
      });
      const data = await response.json();
      if (!response.ok) {
        setMessages((current) => [
          ...current,
          { id: Date.now() + 1, role: "ai", text: `Désolée, je n'ai pas pu traiter votre demande (${data.error ?? "erreur"}).` },
        ]);
      } else {
        if (data.memory?.length) setRemembered(data.memory);
        setMessages((current) => [
          ...current,
          {
            id: Date.now() + 1,
            role: "ai",
            text: data.text,
            trips: data.trips,
            suggestions: data.suggestions,
            memory: data.memory,
          },
        ]);
      }
    } catch {
      setMessages((current) => [
        ...current,
        { id: Date.now() + 1, role: "ai", text: "Connexion interrompue. Réessayez dans quelques secondes." },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1.55fr_.45fr] lg:items-start">
      <div className="flex h-[70vh] min-h-[520px] flex-col overflow-hidden rounded-[30px] border border-ink/12 bg-paper shadow-[0_40px_90px_-60px_rgba(20,32,26,.8)]">
        <header className="flex items-center gap-3 border-b border-ink/10 bg-clay/40 px-5 py-4">
          <span className="relative grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-orange to-forest text-paper">
            <SparkIcon className="h-5 w-5" />
            <span className="absolute inset-0 rounded-full" style={{ animation: "var(--animate-pulse-ring)" }} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-display text-base font-extrabold leading-none">AfriVoyage IA</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-forest">
              <span className="h-1.5 w-1.5 rounded-full bg-forest" /> En ligne · comprend le français naturel
            </p>
          </div>
          <span className="hidden rounded-full border border-ink/12 bg-paper px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wide text-ink-soft sm:block">
            V1 · recherche & comparaison
          </span>
        </header>

        <div className="thin-scroll flex-1 space-y-4 overflow-y-auto px-4 py-5 sm:px-6">
          {messages.map((message) => (
            <div key={message.id} className={cn("flex", message.role === "user" ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[92%] sm:max-w-[86%]", message.role === "user" && "text-right")}>
                <div
                  className={cn(
                    "rounded-3xl px-4 py-3 text-sm leading-relaxed",
                    message.role === "user"
                      ? "rounded-br-md bg-forest text-paper"
                      : "rounded-bl-md border border-ink/10 bg-sand/70 text-ink-soft",
                  )}
                >
                  {renderRich(message.text)}
                </div>

                {message.trips && message.trips.length > 0 && (
                  <div className="mt-3 grid gap-2.5">
                    {message.trips.map((trip) => (
                      <Link
                        key={trip.id}
                        href={`/trajet/${trip.id}`}
                        className="card-lift group block rounded-2xl border border-ink/12 bg-paper p-4 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="grid h-8 w-8 place-items-center rounded-lg font-display text-[10px] font-extrabold text-paper"
                            style={{ backgroundColor: trip.agencyColor }}
                          >
                            {trip.agencyInitials}
                          </span>
                          <p className="min-w-0 flex-1 truncate font-display text-sm font-extrabold">{trip.agencyName}</p>
                          {trip.certified && <span className="text-[10px] font-extrabold text-forest">🏅</span>}
                          <span className="flex items-center gap-1 text-xs font-bold text-ink-soft">
                            <StarIcon className="h-3.5 w-3.5 fill-gold text-gold" />
                            {trip.rating.toFixed(1)}
                          </span>
                        </div>
                        <div className="mt-3 flex items-center justify-between gap-3">
                          <div>
                            <p className="font-display text-lg font-extrabold leading-none">
                              {fmtTime(trip.departAt)} <span className="text-orange">→</span> {fmtTime(trip.arriveAt)}
                            </p>
                            <p className="mt-1.5 flex items-center gap-2 text-[11px] font-semibold text-ink-soft">
                              <PinIcon className="h-3 w-3" /> {trip.origin} → {trip.destination}
                              <span className="inline-flex items-center gap-1">
                                <ClockIcon className="h-3 w-3" /> {durationLabel(trip.departAt, trip.arriveAt)}
                              </span>
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-display text-lg font-extrabold leading-none">{fcfa(trip.priceFcfa)}</p>
                            <p className="mt-1.5 text-[11px] font-extrabold" style={{ color: scoreColor(trip.safetyScore) }}>
                              <ShieldIcon className="mr-1 inline h-3 w-3" />
                              {trip.safetyScore}/100
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-ink/8 pt-3 text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-1">
                            <BusIcon className="h-3 w-3" /> {trip.vehicleLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-sand px-2 py-1">
                            <UsersIcon className="h-3 w-3" /> {trip.seatsFree} libres
                          </span>
                          {Object.entries(trip.zones)
                            .filter(([, zone]) => zone.free > 0)
                            .map(([zone, zoneData]) => (
                              <span key={zone} className="rounded-full bg-forest/10 px-2 py-1 text-forest">
                                {zone} {zoneData.free}/{zoneData.total}
                              </span>
                            ))}
                          <span className="ml-auto inline-flex items-center gap-1 text-orange opacity-0 transition group-hover:opacity-100">
                            Réserver <ChevronIcon className="h-3 w-3" />
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}

                {message.memory && message.memory.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {message.memory.map((item) => (
                      <span key={item} className="rounded-full border border-forest/25 bg-forest/8 px-2.5 py-1 text-[10px] font-bold text-forest">
                        mémorisé · {item}
                      </span>
                    ))}
                  </div>
                )}

                {message.suggestions && message.suggestions.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {message.suggestions.map((suggestion) => (
                      <button
                        key={suggestion}
                        type="button"
                        onClick={() => send(suggestion)}
                        className="rounded-full border border-ink/12 bg-paper px-3 py-1.5 text-[11px] font-bold text-ink-soft transition hover:border-orange hover:text-ember"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {busy && (
            <div className="flex items-center gap-2 rounded-3xl border border-ink/10 bg-sand/70 px-4 py-3 text-sm text-ink-soft">
              <ChatIcon className="h-4 w-4 animate-pulse text-orange" />
              AfriVoyage IA interroge les horaires, les prix et la télémétrie…
              <span className="flex gap-1">
                {[0, 1, 2].map((index) => (
                  <span
                    key={index}
                    className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange"
                    style={{ animationDelay: `${index * 130}ms` }}
                  />
                ))}
              </span>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <div className="border-t border-ink/10 bg-clay/30 px-4 py-3 sm:px-6">
          <div className="thin-scroll mb-2 flex gap-2 overflow-x-auto pb-1">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => send(prompt)}
                className="shrink-0 rounded-full border border-ink/12 bg-paper px-3 py-1.5 text-[11px] font-bold text-ink-soft transition hover:border-orange hover:text-ember"
              >
                {prompt}
              </button>
            ))}
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Écrivez votre demande en français naturel…"
              className="h-12 flex-1 rounded-full border border-ink/12 bg-paper px-5 text-sm font-semibold outline-none transition focus:border-orange"
            />
            <button
              type="submit"
              disabled={busy || !input.trim()}
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-orange text-paper transition hover:bg-ember disabled:opacity-40"
              aria-label="Envoyer"
            >
              <ChevronIcon className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>

      <aside className="space-y-5 lg:sticky lg:top-28">
        <div className="rounded-[26px] border border-ink/12 bg-paper p-6">
          <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">
            <SparkIcon className="h-4 w-4" /> Ce que l'IA sait déjà
          </p>
          <ul className="mt-4 grid gap-2 text-sm text-ink-soft">
            {[
              "Les 12 villes et leurs régions",
              "Toutes les agences, notes et badges",
              "Horaires, durées, distances, prix",
              "Règles de bagages par agence",
              "Points d'embarquement et arrêts repas",
              "Moyens de paiement et promotions",
              "Télémétrie et scores de sécurité",
              "Contacts utiles et procédure SOS",
            ].map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-forest" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[26px] border border-forest/25 bg-forest/8 p-6">
          <p className="font-display text-sm font-extrabold text-forest">Mémoire de vos préférences</p>
          {remembered.length > 0 ? (
            <ul className="mt-3 space-y-2">
              {remembered.map((item) => (
                <li key={item} className="rounded-xl bg-paper px-3 py-2 text-xs font-semibold text-ink-soft">
                  {item}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-soft">
              Connectez-vous pour que l'assistante retienne votre siège préféré, votre agence favorite et votre contact de
              confiance.
            </p>
          )}
          <Link href="/profil" className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-forest hover:text-orange">
            Gérer mes préférences <ChevronIcon className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="rounded-[26px] border border-ink/12 bg-ink p-6 text-sand">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-gold">Feuille de route de l'IA</p>
          <ol className="mt-4 space-y-3 text-sm">
            {[
              { v: "V1", label: "Comprendre, chercher, comparer, réserver, répondre aux questions fréquentes", done: true },
              { v: "V2", label: "Conseils intelligents (embouteillages, météo), mémoire, notifications de retard", done: true },
              { v: "V3", label: "Recommandation du meilleur trajet, assistant vocal, traduction FR/EN, assistance aux agences", done: false },
            ].map((item) => (
              <li key={item.v} className="flex gap-3">
                <span
                  className={cn(
                    "mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg text-[10px] font-extrabold",
                    item.done ? "bg-orange text-paper" : "border border-sand/25 text-sand/60",
                  )}
                >
                  {item.v}
                </span>
                <span className={cn("leading-snug", item.done ? "text-sand/85" : "text-sand/55")}>{item.label}</span>
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </div>
  );
}
