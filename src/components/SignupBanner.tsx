"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/* Bandeau en haut de la page visiteur : invite à s'inscrire (fermable pour la session) */
export function SignupBanner() {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    try {
      setShown(sessionStorage.getItem("av-signup-banner") !== "off");
    } catch {
      setShown(true);
    }
  }, []);
  if (!shown) return null;
  return (
    <div className="sticky top-0 z-50 flex items-center gap-3 bg-orange px-4 py-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-ink shadow-md">
      <p className="min-w-0 flex-1 text-xs font-bold leading-snug sm:text-sm">Inscrivez-vous gratuitement pour réserver, garder vos favoris et discuter avec les hôtels et agences.</p>
      <Link href="/connexion?mode=signup" className="shrink-0 rounded-full bg-ink px-4 py-2 text-xs font-extrabold text-orange">S&apos;inscrire</Link>
      <button
        type="button"
        aria-label="Fermer"
        onClick={() => {
          try {
            sessionStorage.setItem("av-signup-banner", "off");
          } catch {
            /* stockage indisponible */
          }
          setShown(false);
        }}
        className="shrink-0 text-lg font-extrabold leading-none"
      >
        ×
      </button>
    </div>
  );
}
