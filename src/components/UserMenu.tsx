"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AfriMark, CloseIcon, SearchIcon } from "@/components/Icons";
import { ActiveLink } from "@/components/Reveal";
import { cn } from "@/lib/utils";

export type SessionUserLite = {
  id: number;
  name: string;
  role: string;
  email: string;
  agencyId: number | null;
  frequentMember: boolean;
  loyaltyPoints: number;
} | null;

const NAV = [
  { href: "/recherche", label: "Trajets" },
  { href: "/agences", label: "Agences & abonnements" },
  { href: "/hotels", label: "Hôtels partenaires" },
  { href: "/restaurants", label: "Restaurants des arrêts" },
  { href: "/evenements", label: "Événements" },
  { href: "/securite", label: "Sécurité & SOS" },
  { href: "/assistant", label: "AfriVoyage IA" },
  { href: "/installer", label: "Installer l'app" },
];

export function UserMenu({ user }: { user: SessionUserLite }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(event: MouseEvent) {
      if (wrap.current && !wrap.current.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function logout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setOpen(false);
    router.push("/");
    router.refresh();
  }

  const initials = user ? user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase() : "";

  return (
    <div className="relative" ref={wrap}>
      {user ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full border border-ink/12 bg-paper py-1.5 pl-1.5 pr-3 text-sm font-semibold shadow-sm transition hover:border-orange/50"
          aria-expanded={open}
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-forest text-xs font-extrabold text-paper">
            {initials}
          </span>
          <span className="hidden sm:inline">{user.name.split(" ")[0]}</span>
          {user.frequentMember && (
            <span className="hidden rounded-full bg-orange/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ember md:inline">
              Fréquent
            </span>
          )}
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <Link
            href="/connexion"
            className="hidden rounded-full px-4 py-2 text-sm font-semibold text-ink-soft transition hover:text-orange sm:inline-block"
          >
            Se connecter
          </Link>
          <Link
            href="/recherche"
            className="inline-flex items-center gap-2 rounded-full bg-orange px-4 py-2 text-sm font-bold text-paper shadow-[0_10px_24px_-12px_rgba(255,110,0,.9)] transition hover:bg-ember"
          >
            <SearchIcon className="h-4 w-4" />
            Rechercher
          </Link>
        </div>
      )}

      {open && user && (
        <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-ink/10 bg-paper shadow-[0_28px_60px_-30px_rgba(20,32,26,.6)]">
          <div className="border-b border-ink/8 bg-clay/40 px-4 py-3">
            <p className="font-display text-sm font-bold">{user.name}</p>
            <p className="text-xs text-ink-soft">
              {user.role === "agency" ? "Espace agence" : user.role === "admin" ? "Administrateur" : "Voyageur"} · {user.loyaltyPoints} points AfriRewards
            </p>
          </div>
          <nav className="flex flex-col p-2 text-sm font-semibold">
            <Link href="/mes-voyages" className="rounded-xl px-3 py-2 transition hover:bg-sand" onClick={() => setOpen(false)}>
              Mes voyages & billets
            </Link>
            <Link href="/profil" className="rounded-xl px-3 py-2 transition hover:bg-sand" onClick={() => setOpen(false)}>
              Profil & préférences
            </Link>
            <Link href="/assistant" className="rounded-xl px-3 py-2 transition hover:bg-sand" onClick={() => setOpen(false)}>
              AfriVoyage IA
            </Link>
            {user.role === "admin" && (
              <Link href="/admin" className="rounded-xl px-3 py-2 font-bold text-orange transition hover:bg-sand" onClick={() => setOpen(false)}>
                Administration
              </Link>
            )}
            {user.role === "agency" && (
              <Link href="/agence" className="rounded-xl px-3 py-2 text-forest transition hover:bg-sand" onClick={() => setOpen(false)}>
                Console agence
              </Link>
            )}
            {user.role === "traveler" && (
              <Link href="/connexion?mode=agency" className="rounded-xl px-3 py-2 text-ink-soft transition hover:bg-sand" onClick={() => setOpen(false)}>
                Devenir agence partenaire
              </Link>
            )}
            <button
              type="button"
              onClick={logout}
              className="mt-1 rounded-xl px-3 py-2 text-left text-danger transition hover:bg-danger/8"
            >
              Se déconnecter
            </button>
          </nav>
        </div>
      )}
    </div>
  );
}

export function MobileNav({ user }: { user: SessionUserLite }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  async function logout() {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setOpen(false);
    router.push("/");
    router.refresh();
  }
  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="grid h-10 w-10 place-items-center rounded-full border border-ink/12 bg-paper"
        aria-label="Menu"
        aria-expanded={open}
      >
        {open ? (
          <CloseIcon className="h-5 w-5" />
        ) : (
          <span className="flex flex-col gap-1">
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-5 bg-ink" />
            <span className="block h-0.5 w-3 bg-orange" />
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-20 z-50 rounded-3xl border border-ink/10 bg-paper p-4 shadow-2xl">
          <div className="mb-3 flex items-center gap-2 border-b border-ink/8 pb-3">
            <AfriMark className="h-8 w-8" />
            <span className="font-display text-sm font-extrabold">AfriVoyage</span>
          </div>
          <nav className="grid gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-sand hover:text-orange"
              >
                {item.label}
              </Link>
            ))}
            <Link
              href="/mes-voyages"
              onClick={() => setOpen(false)}
              className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-soft transition hover:bg-sand hover:text-orange"
            >
              Mes voyages
            </Link>
            {user?.role === "admin" && (
              <Link
                href="/admin"
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-bold text-orange transition hover:bg-sand"
              >
                Administration
              </Link>
            )}
            {user?.role === "agency" && (
              <Link
                href="/agence"
                onClick={() => setOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-semibold text-forest transition hover:bg-sand"
              >
                Console agence
              </Link>
            )}
          </nav>
          <div className="mt-3 border-t border-ink/8 pt-3">
            {user ? (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 text-sm font-semibold">
                    <span className="block truncate">{user.name}</span>
                    <span className="block truncate text-xs font-normal text-ink-soft">{user.email}</span>
                  </span>
                  <Link
                    href="/profil"
                    onClick={() => setOpen(false)}
                    className={cn("shrink-0 rounded-full bg-forest px-4 py-2 text-xs font-bold text-paper")}
                  >
                    Mon profil
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={logout}
                  className="mt-3 w-full rounded-full border border-danger/40 px-4 py-2.5 text-sm font-extrabold text-danger"
                >
                  Se déconnecter
                </button>
              </div>
            ) : (
              <Link
                href="/connexion"
                onClick={() => setOpen(false)}
                className="block rounded-full bg-orange px-4 py-2.5 text-center text-sm font-bold text-paper"
              >
                Se connecter / S'inscrire
              </Link>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
