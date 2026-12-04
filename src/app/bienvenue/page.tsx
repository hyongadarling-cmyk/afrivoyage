import type { Metadata } from "next";
import Link from "next/link";
import { SeenMarker } from "@/components/SeenMarker";

export const metadata: Metadata = {
  title: "Découvrir AfriVoyage — Explorez. Voyagez. Découvrez.",
  description: "Bus, hôtels, restaurants et sorties : réservez votre voyage au Cameroun, simplement.",
};

/* Page de découverte : un seul écran, photo plein cadre, un bouton pour commencer. */
export default function WelcomePage() {
  return (
    <div className="fixed inset-0 z-[100] overflow-y-auto bg-ink text-white">
      <SeenMarker />
      <img src="/images/cascade.webp" alt="Chute d'eau dans la forêt, au bord de l'océan" fetchPriority="high" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-b from-ink/45 via-transparent to-ink/90" />

      <div className="relative mx-auto flex min-h-[100svh] max-w-xl flex-col justify-between px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))]">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 font-display text-xl font-extrabold">
            <img src="/icons/logo-96.png" alt="" width={36} height={36} className="h-9 w-9 rounded-xl" />
            Afri<span className="text-orange">voyage</span>
          </span>
          <Link href="/" className="rounded-full bg-ink/40 px-4 py-1.5 text-xs font-extrabold backdrop-blur">Passer</Link>
        </div>

        <div className="pb-2">
          <div className="mb-4 flex gap-1.5" aria-hidden>
            <span className="h-1.5 w-8 rounded-full bg-orange" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
            <span className="h-1.5 w-1.5 rounded-full bg-white/60" />
          </div>
          <h1 className="font-display text-[2.6rem] font-extrabold leading-[1.05] tracking-tight">
            Explorez.
            <br />
            Voyagez.
            <br />
            <span className="text-orange">Découvrez.</span>
          </h1>
          <p className="mt-4 max-w-sm text-base leading-relaxed text-white/85">Bus, hôtels, restaurants et sorties : réservez votre voyage au Cameroun, simplement.</p>
          <Link href="/" className="mt-7 flex h-14 items-center justify-between rounded-full bg-orange pl-6 pr-2 font-display text-base font-extrabold text-ink shadow-lg shadow-ink/30 transition active:scale-[0.98]">
            Commencer
            <span className="grid h-10 w-10 place-items-center rounded-full bg-ink text-orange">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
            </span>
          </Link>
          <Link href="/connexion" className="mt-4 block text-center text-sm font-extrabold text-white/90 underline-offset-4 hover:underline">Se connecter</Link>
        </div>
      </div>
    </div>
  );
}
