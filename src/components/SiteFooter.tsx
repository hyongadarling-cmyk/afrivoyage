"use client";

import Link from "next/link";
import { useState } from "react";
import { AfriMark, BellIcon, CheckIcon, LockIcon, PhoneIcon, ShieldIcon } from "@/components/Icons";

const COLUMNS = [
  {
    title: "Voyageurs",
    links: [
      { href: "/recherche", label: "Rechercher un trajet" },
      { href: "/mes-voyages", label: "Mes billets & QR" },
      { href: "/hotels", label: "Hôtels à destination" },
      { href: "/restaurants", label: "Repas des arrêts" },
      { href: "/evenements", label: "Événements & billetterie" },
      { href: "/profil", label: "Profil & AfriRewards" },
      { href: "/assistant", label: "AfriVoyage IA" },
      { href: "/installer", label: "Installer / télécharger l'app" },
      { href: "/legal/conditions", label: "Conditions d'utilisation" },
      { href: "/legal/confidentialite", label: "Confidentialité" },
      { href: "/legal/remboursement", label: "Annulation & remboursement" },
    ],
  },
  {
    title: "Agences & partenaires",
    links: [
      { href: "/agence", label: "Console agence" },
      { href: "/partenaire", label: "Espace hôtel / restaurant" },
      { href: "/agences#abonnements", label: "Abonnements & boost" },
      { href: "/connexion?mode=agency", label: "Inscrire mon agence" },
      { href: "/hotels#partenariat", label: "Devenir hôtel partenaire" },
      { href: "/restaurants#partenariat", label: "Devenir restaurant partenaire" },
      { href: "/securite", label: "Alertes vitesse & fatigue" },
      { href: "/securite#fiche", label: "Fiche forces de l'ordre" },
    ],
  },
  {
    title: "Confiance",
    links: [
      { href: "/securite", label: "Score sécurité prédictif" },
      { href: "/securite#sos", label: "Bouton SOS discret" },
      { href: "/securite#arrets", label: "Arrêts pipi & nutrition" },
      { href: "/recherche", label: "Zones du bus en temps réel" },
      { href: "/profil", label: "Remboursement & caution" },
    ],
  },
];

export function SiteFooter() {
  const [phone, setPhone] = useState("");
  const [done, setDone] = useState(false);

  return (
    <footer className="relative mt-24 overflow-hidden bg-ink text-sand">
      <div className="kente h-1.5 w-full opacity-80" />
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 12% 18%, #FF6E00 0, transparent 42%), radial-gradient(circle at 84% 8%, #116530 0, transparent 46%)",
        }}
      />
      <div className="relative mx-auto max-w-[1240px] px-4 py-16 sm:px-6">
        <div className="grid gap-12 lg:grid-cols-[1.2fr_2fr]">
          <div>
            <div className="flex items-center gap-3">
              <AfriMark className="h-11 w-11" />
              <span className="font-display text-2xl font-extrabold tracking-tight">
                Afri<span className="text-orange">Voyage</span>
              </span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-sand/70">
              La plateforme qui digitalise les agences de bus africaines : réservation depuis chez soi, paiement Mobile
              Money, billet QR unique par passager et score de sécurité prédictif par trajet.
            </p>

            <form
              className="mt-7 max-w-sm"
              onSubmit={(event) => {
                event.preventDefault();
                if (phone.trim().length >= 8) setDone(true);
              }}
            >
              <label htmlFor="sms" className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-sand/60">
                <BellIcon className="h-4 w-4 text-orange" />
                Alertes promos & départs par SMS
              </label>
              <div className="mt-2 flex gap-2">
                <div className="relative flex-1">
                  <PhoneIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sand/40" />
                  <input
                    id="sms"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value)}
                    placeholder="+237 6 99 00 11 22"
                    className="w-full rounded-full border border-sand/20 bg-sand/10 py-2.5 pl-10 pr-4 text-sm text-sand placeholder:text-sand/40 outline-none transition focus:border-orange focus:bg-sand/15"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-full bg-orange px-5 py-2.5 text-sm font-bold text-paper transition hover:bg-ember"
                >
                  {done ? "Inscrit ✓" : "Recevoir"}
                </button>
              </div>
              {done && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-gold">
                  <CheckIcon className="h-3.5 w-3.5" />
                  Vous recevrez les bons plans et les places libérées en liste d'attente.
                </p>
              )}
            </form>
          </div>

          <div className="grid gap-8 sm:grid-cols-3">
            {COLUMNS.map((column) => (
              <div key={column.title}>
                <h4 className="font-display text-sm font-bold uppercase tracking-[0.14em] text-orange">{column.title}</h4>
                <ul className="mt-4 space-y-2.5">
                  {column.links.map((link) => (
                    <li key={link.href + link.label}>
                      <Link href={link.href} className="text-sm text-sand/70 transition hover:text-sand">
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-6 border-t border-sand/12 pt-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold uppercase tracking-[0.14em] text-sand/50">
            <span className="flex items-center gap-1.5 rounded-full border border-sand/15 px-3 py-1.5">
              <LockIcon className="h-3.5 w-3.5 text-gold" /> Paiement chiffré CinetPay
            </span>
            <span className="rounded-full border border-sand/15 px-3 py-1.5">MTN MoMo</span>
            <span className="rounded-full border border-sand/15 px-3 py-1.5">Orange Money</span>
            <span className="rounded-full border border-sand/15 px-3 py-1.5">Visa / Mastercard</span>
            <span className="flex items-center gap-1.5 rounded-full border border-sand/15 px-3 py-1.5">
              <ShieldIcon className="h-3.5 w-3.5 text-gold" /> Caution numérique agences
            </span>
          </div>
          <p className="text-xs text-sand/45">
            © {new Date().getFullYear()} AfriVoyage · Douala — Yaoundé — Bafoussam — Kribi · Bientôt Côte d'Ivoire &
            Sénégal.
          </p>
        </div>
      </div>
    </footer>
  );
}
