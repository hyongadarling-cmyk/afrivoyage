"use client";

import { useEffect, useState } from "react";
import { BusIcon, CheckIcon, ChevronIcon, CloseIcon, PhoneIcon, QrIcon, SparkIcon } from "@/components/Icons";
import { cn } from "@/lib/utils";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export function ServiceWorker() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    const register = () => navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);
  return null;
}

export function useInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);

    const onPrompt = (event: Event) => {
      event.preventDefault();
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!deferred) return false;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setDeferred(null);
    return choice.outcome === "accepted";
  }

  return { canInstall: Boolean(deferred), installed, install };
}

export function InstallButton({ className, label = "Installer l'app" }: { className?: string; label?: string }) {
  const { canInstall, installed, install } = useInstallPrompt();
  const [open, setOpen] = useState(false);

  if (installed) {
    return (
      <span className={cn("inline-flex items-center gap-2 rounded-full bg-forest/12 px-4 py-2 text-xs font-extrabold text-forest", className)}>
        <CheckIcon className="h-4 w-4" /> Application installée
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={async () => {
          const done = await install();
          if (!done) setOpen(true);
        }}
        className={cn(
          "inline-flex items-center gap-2 rounded-full bg-orange px-5 py-2.5 font-display text-sm font-extrabold text-paper shadow-[0_16px_30px_-16px_rgba(255,110,0,.9)] transition hover:bg-ember",
          className,
        )}
      >
        <PhoneIcon className="h-4 w-4" />
        {canInstall ? label : "Installer / Télécharger"}
      </button>

      {open && (
        <div className="fixed inset-0 z-[90] grid place-items-center bg-ink/75 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div
            className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-ink/12 bg-paper p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-orange">
                  <SparkIcon className="h-4 w-4" /> Installation
                </p>
                <h2 className="mt-2 font-display text-2xl font-extrabold leading-tight">
                  AfriVoyage s'installe sur votre téléphone
                </h2>
                <p className="mt-2 text-sm text-ink-soft">
                  Aucune place sur les stores : l'application s'ajoute à votre écran d'accueil en 10 secondes et fonctionne
                  en mode autonome (plein écran, icône, raccourcis).
                </p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="rounded-full border border-ink/12 p-2" aria-label="Fermer">
                <CloseIcon className="h-4 w-4" />
              </button>
            </div>

            <ol className="mt-6 space-y-3">
              {[
                { os: "Android · Chrome", steps: "Menu ⋮ (en haut à droite) → « Installer l'application » ou « Ajouter à l'écran d'accueil » → Installer." },
                { os: "iPhone · Safari", steps: "Bouton Partager ⎋ → « Sur l'écran d'accueil » → Ajouter. L'icône AfriVoyage apparaît comme une app native." },
                { os: "Ordinateur · Chrome / Edge", steps: "Icône d'installation ⊕ à droite dans la barre d'adresse → Installer AfriVoyage." },
              ].map((item, index) => (
                <li key={item.os} className="flex gap-3 rounded-2xl border border-ink/10 bg-sand/50 p-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink font-display text-xs font-extrabold text-paper">
                    {index + 1}
                  </span>
                  <div>
                    <p className="font-display text-sm font-extrabold">{item.os}</p>
                    <p className="mt-1 text-sm leading-relaxed text-ink-soft">{item.steps}</p>
                  </div>
                </li>
              ))}
            </ol>

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href="/installer"
                className="inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 font-display text-xs font-extrabold text-paper transition hover:bg-forest"
              >
                <QrIcon className="h-4 w-4" /> Page de téléchargement & QR code
              </a>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full border border-ink/15 px-5 py-2.5 font-display text-xs font-extrabold text-ink-soft transition hover:border-ink"
              >
                Plus tard
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function InstallBanner() {
  const { canInstall, installed, install } = useInstallPrompt();
  const [hidden, setHidden] = useState(false);
  if (installed || hidden) return null;

  return (
    <div className="border-t border-ink/10 bg-clay/50">
      <div className="mx-auto flex max-w-[1240px] flex-wrap items-center gap-4 px-4 py-4 sm:px-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-orange to-forest text-paper">
          <BusIcon className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-extrabold">
            Installez AfriVoyage sur votre téléphone
          </p>
          <p className="mt-0.5 text-xs text-ink-soft">
            Icône sur l'écran d'accueil, ouverture plein écran, billets QR accessibles même sans réseau.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={install}
            disabled={!canInstall}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2.5 font-display text-xs font-extrabold transition",
              canInstall ? "bg-orange text-paper hover:bg-ember" : "border border-ink/15 bg-paper text-ink-soft",
            )}
          >
            {canInstall ? "Installer maintenant" : "Voir comment installer"}
            <ChevronIcon className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={() => setHidden(true)} className="rounded-full p-2 text-ink-soft transition hover:text-ink" aria-label="Masquer">
            <CloseIcon className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
