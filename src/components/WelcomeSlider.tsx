"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

const SLIDES = [
  { img: "/images/cascade.webp", alt: "Chute d'eau dans la forêt, au bord de l'océan", lines: ["Explorez.", "Voyagez.", "Découvrez."], text: "Bus, hôtels, restaurants et sorties : réservez votre voyage au Cameroun, simplement." },
  { img: "/images/restaurant.webp", alt: "Terrasse de restaurant face à la mer au coucher du soleil", lines: ["Mangez.", "Dormez.", "Profitez."], text: "Hôtels et restaurants partenaires, à votre arrivée et aux arrêts du bus." },
  { img: "/images/bus.webp", alt: "Autocar interurbain", lines: ["Choisissez.", "Réservez.", "Montez."], text: "Votre siège, votre billet QR, des agences vérifiées. Pas de mauvaise surprise à la gare." },
];

const DELAY = 5000;

/* Page de découverte : les photos défilent toutes les 5 secondes (ou d'un glissement du doigt). */
export function WelcomeSlider() {
  const [i, setI] = useState(0);
  const touch = useRef(0);
  const go = useCallback((n: number) => setI((n + SLIDES.length) % SLIDES.length), []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (!document.hidden) go(i + 1);
      else go(i);
    }, DELAY);
    return () => clearTimeout(timer);
  }, [i, go]);

  return (
    <div
      className="fixed inset-0 z-[100] overflow-y-auto bg-ink text-white"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - touch.current;
        if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1));
      }}
    >
      {SLIDES.map((s, n) => (
        <img key={s.img} src={s.img} alt={s.alt} fetchPriority={n === 0 ? "high" : "low"} decoding="async" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${n === i ? "opacity-100" : "opacity-0"}`} aria-hidden={n !== i} />
      ))}
      <span className="absolute inset-0 bg-gradient-to-b from-ink/45 via-transparent to-ink/90" />

      <div className="relative mx-auto flex min-h-[100svh] max-w-xl flex-col justify-between px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-display text-xl font-extrabold">
            <img src="/icons/logo-96.png?v=2" alt="" width={36} height={36} className="h-9 w-9 rounded-xl" />
            <span>Afri<span className="text-orange">voyage</span></span>
          </span>
          <Link href="/" className="rounded-full bg-ink/40 px-4 py-1.5 text-xs font-extrabold backdrop-blur">Passer</Link>
        </div>

        <div className="pb-2">
          <div className="mb-4 flex items-center gap-1.5">
            {SLIDES.map((s, n) => (
              <button key={s.img} type="button" aria-label={`Image ${n + 1}`} onClick={() => go(n)} className={`h-1.5 rounded-full transition-all ${n === i ? "w-8 bg-orange" : "w-1.5 bg-white/60"}`} />
            ))}
          </div>
          <div key={i} className="animate-[fadeUp_.6s_ease-out]">
            <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.05] tracking-tight">
              {SLIDES[i].lines[0]}
              <br />
              {SLIDES[i].lines[1]}
              <br />
              <span className="text-orange">{SLIDES[i].lines[2]}</span>
            </h1>
            <p className="mt-4 min-h-[3.5rem] max-w-sm text-base leading-relaxed text-white/85">{SLIDES[i].text}</p>
          </div>
          <Link href="/" className="mt-5 flex h-14 items-center justify-between rounded-full bg-orange pl-6 pr-2 font-display text-base font-extrabold text-ink shadow-lg shadow-ink/30 transition active:scale-[0.98]">
            Commencer
            <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-orange">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
          </Link>
          <div className="mt-4 flex items-center justify-center gap-6 text-sm font-extrabold">
            <Link href="/connexion" className="text-white/90 underline-offset-4 hover:underline">Se connecter</Link>
            <Link href="/connexion?mode=signup" className="text-orange underline-offset-4 hover:underline">S&apos;inscrire</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
