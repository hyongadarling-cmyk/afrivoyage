"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChatIcon, ChevronIcon, SparkIcon } from "@/components/Icons";
import { cn } from "@/lib/utils";

type Turn = { role: "user" | "ai"; text: string };

const SCRIPT: Turn[][] = [
  [
    { role: "user", text: "Je dois être à Yaoundé avant 9h demain." },
    {
      role: "ai",
      text: "Pour arriver avant 9 h, je vous recommande le départ de **05:30** avec **General Express Voyages**. Arrivée estimée **08:45** (3h15 de route, 243 km). Score sécurité **96/100** — chauffeur Samuel Ndongo, 1 420 trajets, zéro incident en 8 mois. Zone avant : 4 places libres. Souhaitez-vous réserver ?",
    },
  ],
  [
    { role: "user", text: "Quelle agence est la moins chère sur Douala → Bafoussam ?" },
    {
      role: "ai",
      text: "**Buca Voyages** à 9 500 FCFA, départ 06:00. Mais son score sécurité est de **78/100** avec 7 alertes vitesse ce mois-ci. **Finex Voyages** est à 11 000 FCFA avec un score de **91/100**, un arrêt nutrition Chez Mama Nguena à Bangangté et le repas prêt si vous commandez avant le départ. Je garde Finex en premier choix.",
    },
  ],
  [
    { role: "user", text: "Nous sommes 5, en famille, samedi." },
    {
      role: "ai",
      text: "Samedi, **Touristique Express** propose un car 50 places avec 18 places libres. En mode **voyage groupé**, −10 % automatiques : 5 billets à 11 700 FCFA au lieu de 13 000 FCFA, places côte à côte garanties en zone milieu. J'ajoute l'assurance voyage à 500 FCFA par billet ?",
    },
  ],
];

function renderRich(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index} className="font-extrabold text-ink">
        {part.slice(2, -2)}
      </strong>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

export function AssistantPreview() {
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(1);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setVisible(2);
      return;
    }
    setVisible(0);
    setTyping(true);
    const first = window.setTimeout(() => {
      setVisible(1);
      setTyping(true);
    }, 900);
    const second = window.setTimeout(() => {
      setVisible(2);
      setTyping(false);
    }, 2600);
    const next = window.setTimeout(() => {
      setStep((s) => (s + 1) % SCRIPT.length);
    }, 9000);
    return () => {
      window.clearTimeout(first);
      window.clearTimeout(second);
      window.clearTimeout(next);
    };
  }, [step]);

  const turns = SCRIPT[step];

  return (
    <div className="relative overflow-hidden rounded-[28px] border border-ink/12 bg-paper p-5 shadow-[0_40px_90px_-60px_rgba(20,32,26,.9)]">
      <div className="flex items-center justify-between gap-3 border-b border-ink/8 pb-3">
        <span className="flex items-center gap-2">
          <span className="relative grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-orange to-forest text-paper">
            <SparkIcon className="h-4.5 w-4.5" />
            <span className="absolute inset-0 rounded-full" style={{ animation: "var(--animate-pulse-ring)" }} />
          </span>
          <span>
            <span className="block font-display text-sm font-extrabold leading-none">AfriVoyage IA</span>
            <span className="mt-1 block text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
              En ligne · Français
            </span>
          </span>
        </span>
        <span className="rounded-full bg-clay/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink-soft">
          Démo V1
        </span>
      </div>

      <div className="mt-4 space-y-3">
        {turns.slice(0, visible).map((turn) => (
          <div
            key={turn.text.slice(0, 18)}
            className={cn(
              "max-w-[92%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
              turn.role === "user"
                ? "ml-auto bg-forest text-paper"
                : "border border-ink/10 bg-sand/70 text-ink-soft",
            )}
          >
            {renderRich(turn.text)}
          </div>
        ))}
        {typing && visible < 2 && (
          <div className="flex w-16 items-center gap-1 rounded-2xl border border-ink/10 bg-sand/70 px-3 py-3">
            {[0, 1, 2].map((index) => (
              <span
                key={index}
                className="h-1.5 w-1.5 animate-bounce rounded-full bg-orange"
                style={{ animationDelay: `${index * 140}ms` }}
              />
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-ink/8 pt-3">
        {["Trajet le moins cher demain", "Score sécurité de Finex", "Politique de bagages", "Arrêts du trajet"].map((chip) => (
          <span
            key={chip}
            className="rounded-full border border-ink/10 bg-paper px-3 py-1.5 text-[11px] font-semibold text-ink-soft"
          >
            {chip}
          </span>
        ))}
      </div>

      <Link
        href="/assistant"
        className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-3 font-display text-sm font-extrabold text-paper transition hover:bg-forest"
      >
        <ChatIcon className="h-4 w-4" />
        Parler à AfriVoyage IA
        <ChevronIcon className="h-4 w-4" />
      </Link>
    </div>
  );
}
