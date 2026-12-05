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

export type Insight = { text: string; cta: string; href: string };

export function AssistantChat({ memory = [] as string[], firstName, insights = [] }: { memory?: string[]; firstName?: string; insights?: Insight[] }) {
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

  const welcome = messages.length === 1;
  return (
    <div className="fixed inset-0 z-[90] flex flex-col bg-paper">
      <header className="flex items-center gap-3 border-b border-orange/50 bg-paper px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <Link href="/" aria-label="Retour" className="grid h-10 w-10 place-items-center rounded-full text-2xl text-ink">‹</Link>
        <img src="/icons/logo-mark.png?v=2" alt="" className="h-9 w-auto" />
        <p className="min-w-0 flex-1 truncate font-display text-xl font-extrabold text-ink">AfriVoyage IA</p>
        <span className="rounded-full bg-orange/25 px-3 py-1 text-xs font-extrabold text-ink">Voyage</span>
        <button type="button" aria-label="Nouvelle conversation" onClick={() => setMessages((current) => current.slice(0, 1))} className="grid h-10 w-10 place-items-center rounded-full bg-orange/25 text-2xl font-light text-ink">+</button>
      </header>

      <div className="thin-scroll flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-2xl space-y-4">
          {welcome ? (
            <div className="py-2 text-center">
              <img src="/icons/logo-mark.png?v=2" alt="" className="mx-auto h-24 w-auto" />
              <p className="mt-6 font-display text-3xl text-ink-soft">Bonjour{firstName ? `, ${firstName}` : ""}</p>
              <h1 className="mt-4 font-display text-2xl font-extrabold text-forest">Comment puis-je vous aider ?</h1>
              <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-ink-soft">Je suis AfriVoyage IA. Je cherche vos trajets, compare prix et horaires, et je vous accompagne jusqu&apos;à la réservation.</p>
              {insights.length > 0 && (
                <div className="mx-auto mt-6 max-w-md rounded-2xl border border-orange/60 bg-orange/10 p-4 text-left">
                  <p className="font-display text-base font-extrabold text-ink">👀 AfriVoyage IA a remarqué</p>
                  <div className="mt-2 space-y-2.5">
                    {insights.map((item) => (
                      <p key={item.text} className="text-sm leading-relaxed text-ink">
                        {item.text} <Link href={item.href} className="font-extrabold text-forest">{item.cta} →</Link>
                      </p>
                    ))}
                  </div>
                </div>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((prompt) => (
                  <button key={prompt} type="button" onClick={() => send(prompt)} className="rounded-full border border-orange/60 bg-orange/10 px-4 py-2.5 text-sm font-semibold text-ink transition active:scale-95">
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
          {messages.filter((m) => m.id !== 0).map((message) => (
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
            </>
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      <div className="border-t border-ink/10 bg-paper px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto max-w-2xl">
          {!welcome && (
            <div className="thin-scroll mb-2 flex gap-2 overflow-x-auto pb-1">
              {QUICK_PROMPTS.map((prompt) => (
                <button key={prompt} type="button" onClick={() => send(prompt)} className="shrink-0 rounded-full border border-orange/60 bg-orange/10 px-3 py-1.5 text-xs font-semibold text-ink">
                  {prompt}
                </button>
              ))}
            </div>
          )}
          <form
            className="flex items-center gap-2 rounded-3xl border border-orange/60 bg-orange/10 p-2"
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Posez votre question…"
              maxLength={600}
              className="h-12 min-w-0 flex-1 bg-transparent px-3 text-base text-ink outline-none placeholder:text-ink-soft/70"
            />
            <button type="submit" disabled={busy || !input.trim()} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-orange text-ink transition disabled:opacity-40" aria-label="Envoyer">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4z" /></svg>
            </button>
          </form>
          <p className="mt-2 text-center text-xs text-ink-soft">AfriVoyage IA peut faire des erreurs. Pensez à vérifier ses réponses.</p>
        </div>
      </div>
    </div>
  );
}
